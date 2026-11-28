
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import CourseManager from "./CourseManager";
import TaskCalendar from "./TaskCalendar";
import StudyPlanner from "./StudyPlanner";
import TodayDashboard from "./TodayDashboard";
import TaskList from "./TaskList";
import AdvancedWorkspace from "./AdvancedWorkspace";
import AdaptivePlanner from "./AdaptivePlanner";

import type { Course, Task, StudySession } from "./types";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

type Page = "overview" | "tasks" | "calendar" | "courses" | "study" | "adaptive" | "workspace";
const navigation: {id:Page;label:string;icon:string;group:string;description:string}[] = [
  {id:"overview",label:"Overview",icon:"◫",group:"Workspace",description:"Your day, at a glance"},
  {id:"tasks",label:"My tasks",icon:"☑",group:"Workspace",description:"Organize and prioritize your work"},
  {id:"calendar",label:"Calendar",icon:"▦",group:"Workspace",description:"Plan your time visually"},
  {id:"courses",label:"Courses",icon:"▤",group:"Academics",description:"Manage your semester"},
  {id:"study",label:"Study planner",icon:"✦",group:"Academics",description:"Turn study material into plans"},
  {id:"adaptive",label:"Adaptive planner",icon:"◎",group:"Academics",description:"Plan practice and review"},
  {id:"workspace",label:"More tools",icon:"⚙",group:"Tools",description:"Reminders, materials and weekly planning"},
];
function App() {
  // ----------------------------------
  // STATE
  // ----------------------------------

  // Tasks
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Personal");
  const [priority, setPriority] = useState("Medium");
  const [dueDate, setDueDate] = useState("");

  // Courses
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");

  // Study sessions
  const [studySessions, setStudySessions] =
    useState<StudySession[]>([]);

  const [page, setPage] = useState<Page>("overview");
  const [mobileMenu, setMobileMenu] = useState(false);

  // General error
  const [error, setError] = useState("");

  // Form loading
  const [addingTask, setAddingTask] = useState(false);

  // ----------------------------------
  // FETCH DATA
  // ----------------------------------

  // Get all tasks
  async function fetchTasks(): Promise<void> {
    try {
      const response = await fetch(`${API}/tasks`);

      if (!response.ok) {
        throw new Error("Failed to load tasks");
      }

      const data: Task[] = await response.json();
      setTasks(data);
    } catch {
      setError("Could not load tasks from the backend.");
    }
  }

  // Get all courses
  async function fetchCourses(): Promise<void> {
    try {
      const response = await fetch(`${API}/courses`);

      if (!response.ok) {
        throw new Error("Failed to load courses");
      }

      const data: Course[] = await response.json();
      setCourses(data);
    } catch {
      setError("Could not load courses.");
    }
  }

  // Get all saved study sessions
  async function fetchStudySessions(): Promise<void> {
    try {
      const response = await fetch(`${API}/study-sessions`);

      if (!response.ok) {
        throw new Error("Failed to load study sessions");
      }

      const data: StudySession[] = await response.json();
      setStudySessions(data);
    } catch {
      setError("Could not load study sessions.");
    }
  }

  // Load data when dashboard opens
  useEffect(() => {
    void fetchTasks();
    void fetchCourses();
    void fetchStudySessions();
  }, []);

  // ----------------------------------
  // TASK MANAGEMENT
  // ----------------------------------

  // Create a task
  async function addTask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!title.trim()) {
      setError("Please enter a task title.");
      return;
    }

    setAddingTask(true);
    setError("");

    try {
      const response = await fetch(`${API}/tasks`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          category: selectedCourseId
            ? "University"
            : category,
          priority,
          due_date: dueDate || null,
          completed: false,
          course_id: selectedCourseId
            ? Number(selectedCourseId)
            : null,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create task");
      }

      // Reset form
      setTitle("");
      setDueDate("");
      setSelectedCourseId("");
      setPriority("Medium");

      // Reload saved tasks
      await fetchTasks();
    } catch {
      setError("Could not create task.");
    } finally {
      setAddingTask(false);
    }
  }

  // Update completion of a regular task
  async function toggleTask(task: Task): Promise<void> {
    try {
      const response = await fetch(
        `${API}/tasks/${task.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            completed: !task.completed,
          }),
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update task");
      }

      setError("");
      await fetchTasks();
    } catch {
      setError("Could not update task.");
    }
  }

  // ----------------------------------
  // STUDY SESSION MANAGEMENT
  // ----------------------------------

  // Mark a study session complete/incomplete
  async function toggleStudySession(
    session: StudySession
  ): Promise<void> {
    try {
      const response = await fetch(
        `${API}/study-sessions/${session.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            completed: !session.completed,
          }),
        }
      );

      if (!response.ok) {
        throw new Error(
          "Failed to update study session"
        );
      }

      setError("");
      await fetchStudySessions();
    } catch {
      setError("Could not update study session.");
    }
  }

  // ----------------------------------
  // FILTERING
  // ----------------------------------

  // Filter tasks by selected course
  const filteredTasks = tasks.filter((task) => {
    if (courseFilter === "all") {
      return true;
    }

    if (courseFilter === "none") {
      return task.course_id == null;
    }

    return task.course_id === Number(courseFilter);
  });

  // Filter study sessions by selected course
  const filteredStudySessions = studySessions.filter(
    (session) => {
      if (courseFilter === "all") {
        return true;
      }

      if (courseFilter === "none") {
        return false;
      }

      return session.course_id === Number(courseFilter);
    }
  );

  // ----------------------------------
  // DASHBOARD STATISTICS
  // ----------------------------------

  const total = filteredTasks.length;

  const completed = filteredTasks.filter(
    (task) => task.completed
  ).length;

  const percentage = total
    ? Math.round((completed / total) * 100)
    : 0;

  const todayString = new Date().toLocaleDateString(undefined,{weekday:"long",month:"long",day:"numeric"});
  const d = new Date();
  const todayKey = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const upcoming = tasks.filter(t=>!t.completed && t.due_date && t.due_date >= todayKey).length;
  const pageInfo=navigation.find(item=>item.id===page)!;
  const navigate=(destination:Page)=>{setPage(destination);setMobileMenu(false);window.scrollTo({top:0,behavior:"smooth"});};

  return <div className="studio">
    <aside className={`studio-sidebar ${mobileMenu ? "is-open" : ""}`} aria-label="Main navigation">
      <div className="studio-brand"><span className="studio-brand-icon">✳</span><div><strong>daymark<span className="studio-brand-dot">.</span></strong><small>YOUR PRODUCTIVITY SPACE</small></div></div>
      <div className="studio-sidebar-scroll">
        {["Workspace","Academics","Tools"].map(group=><div key={group} className="studio-nav-group"><p className="studio-nav-heading">{group}</p>
          {navigation.filter(item=>item.group===group).map(item=><button key={item.id} type="button" className={`studio-nav-item ${page===item.id?'active':''}`} onClick={()=>navigate(item.id)} aria-current={page===item.id?'page':undefined}>
            <span className="studio-nav-icon">{item.icon}</span><span>{item.label}</span>{item.id==='tasks'&&<span className="studio-nav-count">{tasks.filter(t=>!t.completed).length}</span>}
          </button>)}
        </div>)}
        <div className="studio-sidebar-note"><span>✧</span><strong>Make room for progress.</strong><p>Little steps lead to big milestones. You've got this.</p></div>
      </div>
      <div className="studio-sidebar-footer"><span className="studio-avatar">P</span><div><strong>My workspace</strong><small>Personal planner</small></div><span className="studio-online" /></div>
    </aside>
    {mobileMenu&&<button className="studio-backdrop" type="button" aria-label="Close navigation" onClick={()=>setMobileMenu(false)}/>}
    <div className="studio-main">
      <header className="studio-topbar">
        <div className="studio-top-left"><button type="button" className="studio-menu-toggle" onClick={()=>setMobileMenu(v=>!v)} aria-label="Open navigation">☰</button><span className="studio-breadcrumb">Workspace</span><span className="studio-breadcrumb-sep">/</span><span className="studio-breadcrumb-current">{pageInfo.label}</span></div>
        <div className="studio-top-right"><span className="studio-date">◷ &nbsp;{todayString}</span><button className="studio-top-action" type="button" onClick={()=>navigate("tasks")}>＋ <span>New task</span></button></div>
      </header>
      <main className="studio-content">
        <div className="studio-page-heading"><div><p className="studio-eyebrow">YOUR PERSONAL WORKSPACE</p><h1>{page==='overview'?'A clearer way to plan your day.':pageInfo.label}</h1><p>{page==='overview'?"Stay focused on what matters, one thing at a time.":pageInfo.description}</p></div>{page==='overview'&&<button type="button" className="studio-button-secondary" onClick={()=>navigate('calendar')}>▦ &nbsp; View calendar</button>}</div>
        {error&&<div role="alert" className="studio-error">⚠ &nbsp;{error}<button type="button" onClick={()=>setError('')}>Dismiss</button></div>}

        {page==='overview'&&<div className="studio-page-stack">
          <div className="studio-hero"><div><div className="studio-hero-kicker">✦ &nbsp; YOUR DAILY FOCUS</div><h2>Make today count.</h2><p>A little structure for your big ideas. Your priorities are all in one place.</p><button type="button" onClick={()=>navigate('tasks')}>Plan your tasks <span>→</span></button></div><div className="studio-hero-art" aria-hidden="true"><div className="studio-hero-orbit"><span>✓</span></div><span className="studio-hero-sparkle one">✦</span><span className="studio-hero-sparkle two">✧</span><span className="studio-hero-sparkle three">✳</span></div></div>
          <div className="studio-stats">
            <div className="studio-stat"><div className="studio-stat-top"><span className="studio-stat-symbol purple">☑</span><span className="studio-stat-label">TOTAL TASKS</span></div><strong>{tasks.length}</strong><small>All your to-dos in one place</small></div>
            <div className="studio-stat"><div className="studio-stat-top"><span className="studio-stat-symbol green">✓</span><span className="studio-stat-label">COMPLETED</span></div><strong>{tasks.filter(t=>t.completed).length}</strong><small>Every checked box counts</small></div>
            <div className="studio-stat"><div className="studio-stat-top"><span className="studio-stat-symbol blue">◷</span><span className="studio-stat-label">UPCOMING</span></div><strong>{upcoming}</strong><small>Open tasks with upcoming dates</small></div>
            <div className="studio-stat"><div className="studio-stat-top"><span className="studio-stat-symbol orange">▤</span><span className="studio-stat-label">MY COURSES</span></div><strong>{courses.length}</strong><small>Learning is a journey</small></div>
          </div>
          <TodayDashboard tasks={tasks} courses={courses} sessions={studySessions} onToggleTask={toggleTask} onToggleSession={toggleStudySession}/>
          <div className="studio-quick-actions"><button onClick={()=>navigate('study')}><span className="studio-quick-icon purple">✦</span><span><strong>Plan a study session</strong><small>Turn your notes into a plan</small></span><b>↗</b></button><button onClick={()=>navigate('workspace')}><span className="studio-quick-icon teal">▥</span><span><strong>Open your workspace</strong><small>Materials, reminders, weekly review</small></span><b>↗</b></button></div>
        </div>}
        {page==='tasks'&&<div className="studio-page-stack">
          <div className="studio-section-intro"><div><h2>Stay on top of everything</h2><p>Create, edit, and complete your tasks here.</p></div><span className="studio-count-pill">{completed} of {total} done</span></div>
          <div className="studio-progress-track"><div style={{width:`${percentage}%`}}/></div>
        {/* ADD TASK */}
        <section className="rounded-xl bg-white p-6 shadow-sm">
          <h2 className="mb-5 text-xl font-semibold">
            Add Task
          </h2>

          <form
            onSubmit={addTask}
            className="space-y-4"
          >
            {/* Task title */}
            <div>
              <label
                htmlFor="task-title"
                className="mb-2 block text-sm font-medium"
              >
                Task Title
              </label>

              <input
                id="task-title"
                className="w-full rounded-lg border p-3"
                placeholder="What do you need to do?"
                value={title}
                onChange={(e) =>
                  setTitle(e.target.value)
                }
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">

              {/* Category */}
              <div>
                <label
                  htmlFor="task-category"
                  className="mb-2 block text-sm font-medium"
                >
                  Category
                </label>

                <select
                  id="task-category"
                  className="w-full rounded-lg border p-3"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);

                    if (e.target.value !== "University") {
                      setSelectedCourseId("");
                    }
                  }}
                >
                  <option value="University">
                    University
                  </option>

                  <option value="Internship">
                    Internship
                  </option>

                  <option value="Personal">
                    Personal
                  </option>
                </select>
              </div>

              {/* Course */}
              <div>
                <label
                  htmlFor="task-course"
                  className="mb-2 block text-sm font-medium"
                >
                  Course
                </label>

                <select
                  id="task-course"
                  className="w-full rounded-lg border p-3"
                  value={selectedCourseId}
                  onChange={(e) => {
                    const value = e.target.value;

                    setSelectedCourseId(value);

                    if (value) {
                      setCategory("University");
                    }
                  }}
                >
                  <option value="">
                    No Course
                  </option>

                  {courses.map((course) => (
                    <option
                      key={course.id}
                      value={course.id}
                    >
                      {course.code} - {course.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Priority */}
              <div>
                <label
                  htmlFor="task-priority"
                  className="mb-2 block text-sm font-medium"
                >
                  Priority
                </label>

                <select
                  id="task-priority"
                  className="w-full rounded-lg border p-3"
                  value={priority}
                  onChange={(e) =>
                    setPriority(e.target.value)
                  }
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>

              {/* Due Date */}
              <div>
                <label
                  htmlFor="task-due-date"
                  className="mb-2 block text-sm font-medium"
                >
                  Due Date
                </label>

                <input
                  id="task-due-date"
                  type="date"
                  className="w-full rounded-lg border p-3"
                  value={dueDate}
                  onChange={(e) =>
                    setDueDate(e.target.value)
                  }
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={addingTask}
              className="rounded-lg bg-indigo-600 px-5 py-3 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {addingTask
                ? "Adding Task..."
                : "Add Task"}
            </button>
          </form>
        </section>

        {/* MY TASKS */}
        <section className="rounded-xl bg-white p-6 shadow-sm">

          <h2 className="mb-4 text-xl font-semibold">
            My Tasks
          </h2>

          {/* Course Filter */}
          <div className="mb-5">
            <label
              htmlFor="course-filter"
              className="mb-2 block text-sm font-medium"
            >
              Filter Tasks by Course
            </label>

            <select
              id="course-filter"
              className="w-full rounded-lg border p-3 md:w-80"
              value={courseFilter}
              onChange={(e) =>
                setCourseFilter(e.target.value)
              }
            >
              <option value="all">
                All Courses and Tasks
              </option>

              <option value="none">
                Tasks Without a Course
              </option>

              {courses.map((course) => (
                <option
                  key={course.id}
                  value={course.id}
                >
                  {course.code} - {course.name}
                </option>
              ))}
            </select>
          </div>

          {/* EDITABLE TASK LIST */}
          <TaskList
            tasks={filteredTasks}
            courses={courses}
            onRefresh={fetchTasks}
            onError={setError}
          />

        </section>

        </div>}
        {page==='courses'&&<div className="studio-page-stack"><CourseManager courses={courses} onCourseAdded={fetchCourses}/></div>}
        {page==='study'&&<div className="studio-page-stack"><StudyPlanner courses={courses} sessions={studySessions} refreshSessions={fetchStudySessions}/></div>}
        {page==='adaptive'&&<div className="studio-page-stack"><AdaptivePlanner courses={courses} onSaved={fetchStudySessions}/></div>}
        {page==='calendar'&&<div className="studio-page-stack"><div className="studio-calendar-intro"><span className="studio-calendar-dot"/>Drag events to reschedule. Switch to week view to resize time blocks.</div><TaskCalendar tasks={filteredTasks} courses={courses} sessions={filteredStudySessions} onRefresh={async()=>{await fetchTasks();await fetchStudySessions();}}/></div>}
        {page==='workspace'&&<div className="studio-page-stack"><AdvancedWorkspace tasks={tasks} courses={courses} sessions={studySessions} onRefresh={async()=>{await fetchTasks();await fetchStudySessions();}}/></div>}
        <footer className="studio-footer"><span>✳ daymark</span><span>Built for steady progress · Your data stays yours</span></footer>
      </main>
    </div>
  </div>;
}

export default App;
