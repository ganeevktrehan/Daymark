from dotenv import load_dotenv
load_dotenv()
from study_planner import StudySession, make_study_router
from advanced import (Subtask, Recurrence, TimeBlock, Material, Reminder, make_advanced_router)
from auth import Owner, make_auth_router, auth_middleware
from adaptive import StudyTopic, make_adaptive_router
import os
from contextlib import asynccontextmanager
from datetime import date, datetime, timezone
from typing import Optional

from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlmodel import SQLModel, Field, Session, create_engine, select

class CourseBase(SQLModel):
    code: str
    name: str
    difficulty: int = Field(default=3, ge=1, le=5)
    color: str = "#6366f1"
    start_date: date | None = None
    end_date: date | None = None


class Course(CourseBase, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)


class CourseCreate(CourseBase):
    pass

# Database model
class TaskBase(SQLModel):
    title: str
    category: str = "Personal"
    priority: str = "Medium"
    due_date: date | None = None
    completed: bool = False
    course_id: Optional[int] = Field(
    default=None, foreign_key="course.id"
    )


class Task(TaskBase, table=True):
    id: int | None = Field(default=None, primary_key=True)
    created_at: datetime = Field(
        default_factory=lambda: datetime.now(timezone.utc)
    )


class TaskCreate(TaskBase):
    pass


class TaskUpdate(SQLModel):
    title: str | None = None
    category: str | None = None
    priority: str | None = None
    due_date: date | None = None
    completed: bool | None = None
    course_id: Optional[int] = None

# Database connection
engine = create_engine(
    os.getenv("DATABASE_URL", "sqlite:///productivity.db"),
    connect_args={"check_same_thread": False} if os.getenv("DATABASE_URL", "sqlite:///productivity.db").startswith("sqlite") else {}
)


def get_session():
    with Session(engine) as session:
        yield session



@asynccontextmanager
async def lifespan(app: FastAPI):
    SQLModel.metadata.create_all(engine)

    # One-time migration for the existing SQLite Task table
    if engine.dialect.name == "sqlite":
      with engine.begin() as connection:
          columns = connection.execute(
              text("PRAGMA table_info(task)")
          ).fetchall()

          existing_columns = {col[1] for col in columns}

          if "course_id" not in existing_columns:
              connection.execute(
                  text(
                      "ALTER TABLE task "
                      "ADD COLUMN course_id INTEGER "
                      "REFERENCES course(id)"
                  )
              )
          course_columns = {col[1] for col in connection.execute(text("PRAGMA table_info(course)")).fetchall()}
          if "start_date" not in course_columns:
              connection.execute(text("ALTER TABLE course ADD COLUMN start_date DATE"))
          if "end_date" not in course_columns:
              connection.execute(text("ALTER TABLE course ADD COLUMN end_date DATE"))

    yield


app = FastAPI(
    title="Productivity Dashboard API",
    lifespan=lifespan
)

app.middleware("http")(auth_middleware)
app.include_router(make_auth_router(engine))

# Allow local React frontend to communicate with FastAPI
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(","),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/")
def home():
    return {"message": "Productivity API is running"}


@app.get("/tasks", response_model=list[Task])
def get_tasks(session: Session = Depends(get_session)):
    return session.exec(select(Task)).all()


@app.post("/tasks", response_model=Task, status_code=201)
def create_task(
    task_data: TaskCreate,
    session: Session = Depends(get_session)
):
    task = Task.model_validate(task_data)
    session.add(task)
    session.commit()
    session.refresh(task)
    return task


@app.patch("/tasks/{task_id}", response_model=Task)
def update_task(
    task_id: int,
    updates: TaskUpdate,
    session: Session = Depends(get_session)
):
    task = session.get(Task, task_id)

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    changes = updates.model_dump(exclude_unset=True)
    task.sqlmodel_update(changes)

    session.add(task)
    session.commit()
    session.refresh(task)
    return task


@app.delete("/tasks/{task_id}")
def delete_task(
    task_id: int,
    session: Session = Depends(get_session)
):
    task = session.get(Task, task_id)

    if not task:
        raise HTTPException(status_code=404, detail="Task not found")

    from advanced import Subtask, Recurrence
    for child in session.exec(select(Subtask).where(Subtask.task_id == task_id)).all():
        session.delete(child)
    for rule in session.exec(select(Recurrence).where(Recurrence.task_id == task_id)).all():
        session.delete(rule)
    session.delete(task)
    session.commit()

    return {"message": "Task deleted"}


@app.get("/courses", response_model=list[Course])
def get_courses(session: Session = Depends(get_session)):
    return session.exec(select(Course)).all()


@app.post("/courses", response_model=Course, status_code=201)
def create_course(
    course_data: CourseCreate,
    session: Session = Depends(get_session)
):
    if course_data.start_date and course_data.end_date and course_data.start_date > course_data.end_date:
        raise HTTPException(422, "Course end date must be on or after start date")
    course = Course.model_validate(course_data)

    session.add(course)
    session.commit()
    session.refresh(course)

    return course

app.include_router(make_study_router(engine, Course))

app.include_router(make_advanced_router(engine, Course, Task, StudySession))

app.include_router(make_adaptive_router(engine, Course))
