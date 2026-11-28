
import type { Task, Course, StudySession } from "./types";

type Props = {
  tasks: Task[];
  courses: Course[];
  sessions: StudySession[];
  onToggleTask: (task: Task) => Promise<void>;
  onToggleSession: (session: StudySession) => Promise<void>;
};

// Format today's date using the user's local timezone
function getLocalDate() {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function TodayDashboard({
  tasks,
  courses,
  sessions,
  onToggleTask,
  onToggleSession,
}: Props) {
  const today = getLocalDate();

  // Tasks due today
  const todayTasks = tasks.filter(
    (task) => task.due_date === today
  );

  // Unfinished tasks past their deadline
  const overdueTasks = tasks.filter(
    (task) =>
      task.due_date !== null &&
      task.due_date < today &&
      !task.completed
  );

  // Study sessions scheduled for today
  const todaySessions = sessions.filter(
    (session) => session.scheduled_date === today
  );

  // Upcoming tasks within the next 7 days
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);

  const futureYear = nextWeek.getFullYear();
  const futureMonth = String(
    nextWeek.getMonth() + 1
  ).padStart(2, "0");
  const futureDay = String(
    nextWeek.getDate()
  ).padStart(2, "0");

  const weekEnd =
    `${futureYear}-${futureMonth}-${futureDay}`;

  const upcomingTasks = tasks
    .filter(
      (task) =>
        task.due_date !== null &&
        task.due_date > today &&
        task.due_date <= weekEnd &&
        !task.completed
    )
    .sort((a, b) =>
      (a.due_date || "").localeCompare(
        b.due_date || ""
      )
    );

  // Find a task's course
  function findCourse(courseId: number | null) {
    return courses.find(
      (course) => course.id === courseId
    );
  }

  return (
    <section className="space-y-6">

      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900">
          Today
        </h2>

        <p className="mt-1 text-slate-500">
          {new Date().toLocaleDateString("en-CA", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      </div>

      {/* Daily overview cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          ["Tasks Due Today", todayTasks.length],
          ["Study Sessions", todaySessions.length],
          ["Overdue Tasks", overdueTasks.length],
        ].map(([label, count]) => (
          <div
            key={label}
            className="rounded-xl bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">
              {label}
            </p>

            <p className="mt-2 text-3xl font-bold">
              {count}
            </p>
          </div>
        ))}
      </div>

      {/* Today's tasks */}
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-semibold">
          Today's Tasks
        </h3>

        {todayTasks.length === 0 && (
          <p className="text-sm text-slate-500">
            No tasks due today.
          </p>
        )}

        <div className="space-y-3">
          {todayTasks.map((task) => {
            const course = findCourse(task.course_id);

            return (
              <label
                key={task.id}
                className="flex items-center gap-3 rounded-lg border p-3"
              >
                <input
                  type="checkbox"
                  checked={task.completed}
                  onChange={() => onToggleTask(task)}
                  className="h-5 w-5"
                />

                <div>
                  <p
                    className={
                      task.completed
                        ? "text-slate-400 line-through"
                        : "font-medium"
                    }
                  >
                    {task.title}
                  </p>

                  <p className="text-xs text-slate-500">
                    {course?.code || task.category}
                    {" · "}
                    {task.priority} priority
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Today's study sessions */}
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-semibold">
          Today's Study Checklist
        </h3>

        {todaySessions.length === 0 && (
          <p className="text-sm text-slate-500">
            No study sessions scheduled for today.
          </p>
        )}

        <div className="space-y-3">
          {todaySessions.map((session) => {
            const course = findCourse(session.course_id);

            return (
              <label
                key={session.id}
                className="flex items-center gap-3 rounded-lg border p-3"
              >
                <input
                  type="checkbox"
                  checked={session.completed}
                  onChange={() => onToggleSession(session)}
                  className="h-5 w-5"
                />

                <div>
                  <p
                    className={
                      session.completed
                        ? "text-slate-400 line-through"
                        : "font-medium"
                    }
                  >
                    {session.title}
                  </p>

                  <p className="text-xs text-slate-500">
                    {course?.code || "Study session"}
                    {" · "}
                    {session.minutes} minutes
                  </p>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {/* Overdue tasks */}
      {overdueTasks.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <h3 className="mb-4 text-lg font-semibold text-red-700">
            Overdue Tasks
          </h3>

          <div className="space-y-3">
            {overdueTasks.map((task) => (
              <div key={task.id} className="text-sm">
                <p className="font-medium">{task.title}</p>
                <p className="text-red-600">
                  Due: {task.due_date}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upcoming deadlines */}
      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h3 className="mb-4 text-lg font-semibold">
          Upcoming Deadlines
        </h3>

        {upcomingTasks.length === 0 && (
          <p className="text-sm text-slate-500">
            No deadlines in the next 7 days.
          </p>
        )}

        <div className="space-y-3">
          {upcomingTasks.map((task) => (
            <div
              key={task.id}
              className="flex justify-between gap-3 border-b pb-3"
            >
              <p className="text-sm font-medium">
                {task.title}
              </p>

              <p className="shrink-0 text-xs text-slate-500">
                {task.due_date}
              </p>
            </div>
          ))}
        </div>
      </div>

    </section>
  );
}
