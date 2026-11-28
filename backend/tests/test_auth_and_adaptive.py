"""End-to-end tests using an isolated SQLite database configured BEFORE importing main.
Run: python -m pytest -q
"""
import os
import sys
from pathlib import Path
from datetime import date, timedelta
import pytest

@pytest.fixture
def client(tmp_path,monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient
    from sqlmodel import SQLModel, Session, create_engine
    import main
    from advanced import make_advanced_router
    from adaptive import make_adaptive_router
    from auth import make_auth_router, auth_middleware
    from study_planner import make_study_router
    # Isolated engine, without re-importing SQLModel table classes.
    engine=create_engine(f'sqlite:///{tmp_path / "test.db"}',connect_args={'check_same_thread':False})
    SQLModel.metadata.create_all(engine)
    monkeypatch.setattr(main,'engine',engine)
    monkeypatch.setenv('JWT_SECRET','for-tests-only-secret-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')
    monkeypatch.setenv('ADMIN_SETUP_TOKEN','setup-tests-only-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')
    app=FastAPI()
    app.middleware('http')(auth_middleware)
    app.include_router(make_auth_router(engine))
    app.include_router(make_advanced_router(engine,main.Course,main.Task,main.StudySession))
    app.include_router(make_adaptive_router(engine,main.Course))
    app.include_router(make_study_router(engine,main.Course))
    with TestClient(app) as test:
        test.test_engine=engine
        yield test
    engine.dispose()


def add_course(client):
    import main
    from sqlmodel import Session
    with Session(client.test_engine) as db:
        course=main.Course(code='COMP123',name='Testing',difficulty=4)
        db.add(course);db.commit();db.refresh(course)
        return course.id


def login(client):
    setup=client.post('/auth/setup',json={'username':'tester','password':'strong-password-for-tests',
                 'setup_token':'setup-tests-only-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'})
    assert setup.status_code==201, setup.text
    res=client.post('/auth/login',json={'username':'tester','password':'strong-password-for-tests'})
    assert res.status_code==200,res.text
    return {'Authorization':f"Bearer {res.json()['access_token']}"}


def test_login_protects_existing_routes(client):
    assert client.get('/adaptive/topics').status_code==401
    assert client.get('/adaptive/topics').status_code==401
    headers=login(client)
    assert client.get('/adaptive/topics',headers=headers).status_code==200
    assert client.get('/auth/me',headers=headers).json()['username']=='tester'
    assert client.post('/auth/setup',json={'username':'second','password':'strong-password-for-tests',
        'setup_token':'setup-tests-only-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx'}).status_code==409
    assert client.post('/auth/login',json={'username':'tester','password':'wrong'}).status_code==401


def test_adaptive_topic_dependency_and_saving(client):
    h=login(client)
    cid=add_course(client)
    def new_topic(name,prereqs=[]):
        r=client.post('/adaptive/topics',headers=h,json={'course_id':cid,'name':name,'difficulty':5,
            'mastery':1,'exam_weight':5,'prerequisite_ids':prereqs})
        assert r.status_code==201,r.text
        return r.json()
    basics=new_topic('Basics')
    advanced=new_topic('Advanced',[basics['id']])
    result=client.patch(f"/adaptive/topics/{basics['id']}",headers=h,
        json={'prerequisite_ids':[advanced['id']]})
    assert result.status_code==422
    start=date.today()+timedelta(days=1)
    exam=start+timedelta(days=21)
    preview=client.post('/adaptive/preview',headers=h,json={'course_id':cid,'start_date':start.isoformat(),
        'exam_date':exam.isoformat(),'daily_minutes':120})
    assert preview.status_code==200,preview.text
    data=preview.json()
    assert data['sessions']
    first_basics=min(s['scheduled_date'] for s in data['sessions'] if s['topic']=='Basics')
    first_advanced=min(s['scheduled_date'] for s in data['sessions'] if s['topic']=='Advanced')
    assert first_basics<first_advanced
    saved=client.post('/adaptive/save',headers=h,json={'course_id':cid,'start_date':start.isoformat(),
        'exam_date':exam.isoformat(),'daily_minutes':120,'sessions':data['sessions']})
    assert saved.status_code==201,saved.text
    assert len(saved.json())==len(data['sessions'])


def test_time_block_conflict_and_invalid_resize(client):
    h=login(client)
    start='2027-03-01T12:00:00';end='2027-03-01T13:00:00'
    b=client.post('/time-blocks',headers=h,json={'title':'Studying','start_at':start,'end_at':end})
    assert b.status_code==201,b.text
    assert b.json()['start_at'].startswith('2027-03-01T12:00:00')
    overlapping=client.post('/time-blocks',headers=h,json={'title':'Another','start_at':'2027-03-01T12:30:00','end_at':'2027-03-01T13:30:00'})
    assert overlapping.status_code==409
    bad=client.patch(f"/time-blocks/{b.json()['id']}",headers=h,
        json={'start_at':'2027-03-01T14:00:00','end_at':'2027-03-01T13:00:00'})
    assert bad.status_code==422
    good=client.patch(f"/time-blocks/{b.json()['id']}",headers=h,
        json={'start_at':'2027-03-01T14:00:00','end_at':'2027-03-01T15:30:00'})
    assert good.status_code==200

def test_stale_adaptive_preview_rejected(client):
    h=login(client)
    cid=add_course(client)
    topic=client.post('/adaptive/topics',headers=h,json={
        'course_id':cid,'name':'Algorithms','difficulty':5,'mastery':1,'exam_weight':4
    })
    assert topic.status_code==201
    start='2027-04-05';exam='2027-04-20'
    proposal=client.post('/adaptive/preview',headers=h,json={
        'course_id':cid,'start_date':start,'exam_date':exam,'daily_minutes':120
    })
    assert proposal.status_code==200
    # A newly scheduled commitment invalidates the previously approved capacity.
    block=client.post('/time-blocks',headers=h,json={
        'title':'Class','start_at':'2027-04-05T09:00:00','end_at':'2027-04-05T11:00:00'
    })
    assert block.status_code==201
    stale=client.post('/adaptive/save',headers=h,json={
        'course_id':cid,'start_date':start,'exam_date':exam,'daily_minutes':120,
        'sessions':proposal.json()['sessions']
    })
    assert stale.status_code==409
