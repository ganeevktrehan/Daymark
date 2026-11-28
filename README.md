# Daymark

Daymark is an AI-assisted productivity and study planning platform designed to help students and working professionals organize tasks, courses, deadlines, study materials, and personalized study schedules in one place.

The application combines traditional productivity tools with AI-assisted planning and adaptive scheduling. Users can manage academic and personal responsibilities, upload study materials, generate structured study plans, and view everything through a unified dashboard and calendar.

## Features

### Productivity Management
- Create, edit, complete, and delete tasks
- Organize tasks by course
- Assign deadlines and priorities
- View overdue, current, and upcoming responsibilities
- Filter tasks and study sessions by course

### Course Management
- Create and manage courses
- Assign course-specific colours
- Store course difficulty and scheduling information
- Use course metadata when generating study plans

### AI-Assisted Study Planning
- Upload course outlines, lecture notes, and other study materials
- Extract important topics and subtopics from academic documents
- Generate structured study plans using AI-assisted content analysis
- Review generated plans before saving them
- Persist approved study sessions to the database

### Adaptive Scheduling
Daymark includes a Python-based scheduling engine that considers factors such as:

- Exam and assessment deadlines
- Course difficulty
- Topic difficulty
- Topic dependencies and prerequisite ordering
- Daily study availability
- Existing calendar commitments
- Incomplete study sessions
- Available time before an assessment

This allows the application to distribute study work across available days instead of simply creating a static checklist.

### Calendar and Daily Planning
- Interactive calendar for tasks and study sessions
- Course-specific event colours
- Daily productivity dashboard
- Study-session completion tracking
- Persistent schedules across page refreshes

### Authentication and Persistence
- User authentication
- Database-backed task, course, and study-session storage
- User-specific application data
- Persistent application state

## Tech Stack

### Frontend
- React
- TypeScript
- Vite
- Tailwind CSS
- FullCalendar

### Backend
- Python
- FastAPI
- SQLModel
- REST APIs

### Database
- PostgreSQL

### AI and Document Processing
- OpenAI API
- PyMuPDF
- python-pptx
- python-docx

### Infrastructure
- Docker
- Docker Compose
- GitHub Actions

## Architecture

```text
                React + TypeScript Frontend
                          |
                          |
                       REST API
                          |
                          v
                    FastAPI Backend
                     /           \
                    /             \
                   v               v
        Scheduling / AI       PostgreSQL
        Document Processing      Database
```

The application separates the frontend, API layer, scheduling logic, AI/document processing, and persistence layer so each component can be developed and tested independently.

## Project Structure

```text
Daymark/
│
├── backend/
│   ├── main.py
│   ├── auth.py
│   ├── study_planner.py
│   ├── adaptive.py
│   ├── advanced.py
│   ├── requirements.txt
│   ├── Dockerfile
│   └── tests/
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── AuthGate.tsx
│   │   ├── TodayDashboard.tsx
│   │   ├── CourseManager.tsx
│   │   ├── TaskList.tsx
│   │   ├── TaskCalendar.tsx
│   │   ├── StudyPlanner.tsx
│   │   ├── AdaptivePlanner.tsx
│   │   ├── AdvancedWorkspace.tsx
│   │   └── types.ts
│   │
│   ├── package.json
│   ├── Dockerfile
│   └── vite.config.ts
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Running the Project Locally

### 1. Clone the repository

```bash
git clone https://github.com/ganeevktrehan/Daymark.git
cd Daymark
```

### 2. Backend Setup

```bash
cd backend

python -m venv .venv
source .venv/bin/activate

pip install -r requirements.txt

uvicorn main:app --reload
```

The backend should run at:

```text
http://127.0.0.1:8000
```

FastAPI documentation is available at:

```text
http://127.0.0.1:8000/docs
```

### 3. Frontend Setup

Open a second terminal:

```bash
cd frontend

npm install
npm run dev
```

The frontend should run at:

```text
http://localhost:5173
```

## Environment Variables

Create a local `.env` file for configuration.

Example:

```env
DATABASE_URL=your_postgresql_connection_string
OPENAI_API_KEY=your_openai_api_key
SECRET_KEY=your_application_secret
```

Do not commit the real `.env` file.

Sensitive environment files, local databases, virtual environments, and dependency folders are excluded through `.gitignore`.

## Running with Docker

If Docker and Docker Compose are installed:

```bash
docker compose up --build
```

This starts the application services using the configuration defined in `docker-compose.yml`.

## Testing

Backend tests are written using `pytest`.

From the backend directory:

```bash
python -m pytest -q
```

The test suite covers areas including:

- Adaptive scheduling logic
- Authentication
- Study-planning behavior
- Advanced scheduling functionality
- API and backend behavior

## CI

The project includes a GitHub Actions workflow located at:

```text
.github/workflows/ci.yml
```

The workflow is intended to automatically validate the application when changes are pushed to the repository.

## Why I Built Daymark

Traditional productivity applications are good at storing tasks, but they usually leave the difficult planning decisions to the user.

Daymark was built to explore a more intelligent approach.

Instead of only recording that an exam or deadline exists, the system uses information such as difficulty, available time, course content, topic dependencies, and existing commitments to help determine what should be worked on and when.

The project also serves as a practical full-stack software engineering project covering frontend development, backend APIs, databases, authentication, AI integration, automated testing, containerization, and scheduling algorithms.

## Future Development

Potential future improvements include:

- Deeper integration with external calendar platforms
- More advanced scheduling optimization
- Real-time progress updates
- Improved analytics and study-performance tracking
- Background job processing for long-running AI and document-processing tasks
- Expanded adaptive rescheduling based on user progress

## Author

**Ganeev Kaur Trehan**

Software Engineering  
Carleton University

GitHub: [ganeevktrehan](https://github.com/ganeevktrehan)
