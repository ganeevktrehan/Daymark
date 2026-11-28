from datetime import date, timedelta
import pytest
from adaptive import StudyTopic, make_adaptive_schedule, sorted_topics

def test_cycle_detected():
    a=StudyTopic(id=1,course_id=1,name='A',prerequisite_ids='2')
    b=StudyTopic(id=2,course_id=1,name='B',prerequisite_ids='1')
    with pytest.raises(ValueError,match='cycle'):
        sorted_topics([a,b])

def test_low_mastery_gets_more_review_than_high_mastery():
    start=date(2027,1,1);exam=start+timedelta(days=30)
    weak=StudyTopic(id=1,course_id=1,name='Weak',mastery=1)
    strong=StudyTopic(id=2,course_id=1,name='Strong',mastery=5)
    data=make_adaptive_schedule([weak,strong],start,exam,240)
    assert sum(s['topic']=='Weak' for s in data['sessions']) > sum(s['topic']=='Strong' for s in data['sessions'])
    assert all(start.isoformat()<=s['scheduled_date']<exam.isoformat() for s in data['sessions'])

def test_conflicts_limit_daily_capacity():
    start=date(2027,1,1);exam=start+timedelta(days=10)
    topics=[StudyTopic(id=i,course_id=1,name=f'T{i}',difficulty=5,mastery=1) for i in range(1,4)]
    data=make_adaptive_schedule(topics,start,exam,60,{start:60})
    assert all(s['scheduled_date']!=start.isoformat() for s in data['sessions'])
    assert data['saved'] is False
