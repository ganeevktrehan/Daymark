"""Run from backend/ using: pytest -q"""
from datetime import date
from pathlib import Path
import os
import sys
import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session, SQLModel, create_engine
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from advanced import advance, make_advanced_router, TimeBlock, Recurrence, Subtask, Material, Reminder
from study_planner import StudySession
from main import Course, Task
from fastapi import FastAPI

@pytest.fixture
def client(tmp_path):
    engine = create_engine('sqlite:///'+str(tmp_path/'test.db'),connect_args={'check_same_thread':False})
    SQLModel.metadata.create_all(engine)
    app=FastAPI()
    app.include_router(make_advanced_router(engine,Course,Task,StudySession))
    with TestClient(app) as test:
        with Session(engine) as db:
            db.add(Course(code='COMP 3000',name='OS',difficulty=3,color='#6366f1'))
            db.add(Task(title='Review course',category='University',priority='High',due_date=date(2026,12,1),completed=False))
            db.commit()
        yield test

def test_monthly_recurrence_end_of_month():
    assert advance(date(2026,1,31),'monthly',1)==date(2026,2,28)

def test_course_edit_and_validation(client):
    response=client.patch('/courses/1',json={'name':'Systems','start_date':'2026-09-01','end_date':'2026-12-20'})
    assert response.status_code==200
    assert response.json()['name']=='Systems'
    bad=client.patch('/courses/1',json={'end_date':'2026-01-01'})
    assert bad.status_code==422

def test_subtasks_and_repeating_idempotence(client):
    add=client.post('/tasks/1/subtasks',json={'title':'Read chapter'})
    assert add.status_code==201
    item=add.json()
    assert client.patch('/subtasks/'+str(item['id']),json={'completed':True}).json()['completed'] is True
    assert client.put('/tasks/1/recurrence',json={'frequency':'weekly'}).status_code==200
    first=client.post('/recurrences/generate?through=2026-12-15')
    second=client.post('/recurrences/generate?through=2026-12-15')
    assert first.status_code==200 and first.json()['count']==2
    assert second.json()['count']==0

def test_conflict_blocks(client):
    a={'title':'Class','start_at':'2026-12-01T10:00:00','end_at':'2026-12-01T11:00:00'}
    response = client.post('/time-blocks', json=a)
    assert response.status_code == 201, response.text
    assert response.json()['start_at'].startswith('2026-12-01T10:00:00')
    b={**a,'title':'Overlapping','start_at':'2026-12-01T10:30:00'}
    assert client.post('/time-blocks',json=b).status_code==409

def test_weekly_and_catchup_are_previews(client):
    response=client.post('/planning/weekly',json={'start_date':'2026-12-01','days':7})
    assert response.status_code==200
    assert len(response.json()['days'])==7
    response=client.post('/planning/catch-up',json={'start_date':'2026-12-01','days':7})
    assert response.status_code==200
    assert response.json()['saved'] is False


def test_reminder_accepts_local_wall_clock(client):
    reminder = client.post('/reminders', json={
        'title': 'Review assignment',
        'remind_at': '2026-12-01T09:30:00',
    })
    assert reminder.status_code == 201, reminder.text
    assert reminder.json()['remind_at'].startswith('2026-12-01T09:30:00')
    saved = client.get('/reminders')
    assert saved.status_code == 200
    assert saved.json()[0]['remind_at'].startswith('2026-12-01T09:30:00')
