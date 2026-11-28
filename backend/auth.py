"""Single-owner authentication. This is NOT a multi-tenant data model.

First account requires a one-time setup secret. All API routes (including docs)
are protected after setup, unless listed as public below.
"""
from datetime import datetime, timedelta, timezone
import hmac
import os
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field as PField
from pwdlib import PasswordHash
import jwt
from sqlmodel import SQLModel, Field, Session, select

class Owner(SQLModel, table=True):
    id: int | None = Field(default=None, primary_key=True)
    username: str = Field(index=True, unique=True)
    password_hash: str

class Setup(BaseModel):
    setup_token: str
    username: str = PField(min_length=3,max_length=80)
    password: str = PField(min_length=12,max_length=256)

class Credentials(BaseModel):
    username: str
    password: str

_pwd = PasswordHash.recommended()
_PUBLIC = {'/auth/setup', '/auth/login', '/health'}

def make_auth_router(engine):
    r = APIRouter(prefix='/auth', tags=['Authentication'])
    @r.post('/setup', status_code=201)
    def setup(body: Setup):
        expected = os.getenv('ADMIN_SETUP_TOKEN', '')
        if len(expected) < 24 or not hmac.compare_digest(body.setup_token, expected):
            raise HTTPException(403, 'Invalid setup token')
        with Session(engine) as db:
            if db.exec(select(Owner)).first():
                raise HTTPException(409, 'Owner account already exists')
            owner = Owner(username=body.username.strip().lower(), password_hash=_pwd.hash(body.password))
            db.add(owner); db.commit()
        return {'created':True}

    @r.post('/login')
    def login(body: Credentials):
        with Session(engine) as db:
            owner=db.exec(select(Owner).where(Owner.username==body.username.strip().lower())).first()
        if not owner or not _pwd.verify(body.password,owner.password_hash):
            raise HTTPException(401, 'Incorrect username or password')
        secret=os.getenv('JWT_SECRET','')
        if len(secret)<32:raise HTTPException(503,'JWT_SECRET must be set to a strong secret')
        now=datetime.now(timezone.utc)
        token=jwt.encode({'sub':str(owner.id),'iat':now,'exp':now+timedelta(hours=8)},secret,algorithm='HS256')
        return {'access_token':token,'token_type':'bearer'}

    @r.get('/me')
    def me(request:Request):
        return {'username':request.state.owner_username}
    return r

async def auth_middleware(request:Request,call_next):
    if request.method == 'OPTIONS' or request.url.path in _PUBLIC:
        return await call_next(request)
    secret=os.getenv('JWT_SECRET','')
    if len(secret)<32:
        return JSONResponse({'detail':'JWT_SECRET is not configured'},status_code=503)
    header=request.headers.get('authorization','')
    if not header.startswith('Bearer '):
        return JSONResponse({'detail':'Authentication required'},status_code=401)
    try:
        claims=jwt.decode(header[7:],secret,algorithms=['HS256'],options={'require':['sub','exp']})
        owner_id=int(claims['sub'])
        from main import engine
        with Session(engine) as db:
            owner=db.get(Owner,owner_id)
        if not owner:
            raise ValueError('Unknown account')
        request.state.owner_username=owner.username
    except (jwt.PyJWTError, ValueError, TypeError):
        return JSONResponse({'detail':'Invalid or expired authentication'},status_code=401)
    return await call_next(request)
