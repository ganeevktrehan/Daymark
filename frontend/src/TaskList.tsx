
import { useState } from "react";
import type { Course, Task } from "./types";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

type Props = {
  tasks: Task[];
  courses: Course[];
  onRefresh: () => Promise<void>;
  onError: (message: string) => void;
};

export default function TaskList({
  tasks,
  courses,
  onRefresh,
  onError,
}: Props) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  // Fields used for editing a task
  const [editTitle, setEditTitle] = useState("");
  const [editCategory, setEditCategory] = useState("Personal");
  const [editPriority, setEditPriority] = useState("Medium");
  const [editDueDate, setEditDueDate] = useState("");
  const [editCourseId, setEditCourseId] = useState("");

  // Populate the editing form
  function startEditing(task: Task) {
    setEditingId(task.id);
    setEditTitle(task.title);
    setEditCategory(task.category);
    setEditPriority(task.priority);
    setEditDueDate(task.due_date || "");
    setEditCourseId(
      task.course_id !== null ? String(task.course_id) : ""
    );
  }

  // Save changes to FastAPI
  async function saveTask(taskId: number) {
    if (!editTitle.trim()) {
      onError("Task title cannot be empty.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(`${API}/tasks/${taskId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: editTitle.trim(),
          category: editCourseId ? "University" : editCategory,
          priority: editPriority,
          due_date: editDueDate || null,
          course_id: editCourseId
            ? Number(editCourseId)
            : null,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to update task.");
      }

      await onRefresh();
      setEditingId(null);
      onError("");
    } catch {
      onError("Could not save task changes.");
    } finally {
      setSaving(false);
    }
  }

  // Toggle completion
  async function toggleTask(task: Task) {
    try {
      const response = await fetch(`${API}/tasks/${task.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          completed: !task.completed,
        }),
      });

      if (!response.ok) throw new Error();

      await onRefresh();
      onError("");
    } catch {
      onError("Could not update task.");
    }
  }

  // Delete task
  async function deleteTask(taskId: number) {
    if (!window.confirm("Delete this task?")) return;

    try {
      const response = await fetch(`${API}/tasks/${taskId}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error();

      await onRefresh();
      onError("");
    } catch {
      onError("Could not delete task.");
    }
  }

  return (
    <div className="space-y-3">
      {tasks.length === 0 && (
        <p className="text-slate-500">
          No tasks found for this selection.
        </p>
      )}

      {tasks.map((task) => {
        const course = courses.find(
          (c) => c.id === task.course_id
        );

        return (
          <div
            key={task.id}
            className="rounded-xl border bg-white p-4"
            style={{
              borderLeft: course
                ? `5px solid ${course.color}`
                : undefined,
            }}
          >
            {editingId === task.id ? (
              // Editing form
              <div className="space-y-4">
                <h3 className="font-semibold">Edit Task</h3>

                <div>
                  <label className="mb-1 block text-sm">
                    Task Title
                  </label>
                  <input
                    className="w-full rounded-lg border p-3"
                    value={editTitle}
                    onChange={(e) =>
                      setEditTitle(e.target.value)
                    }
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-sm">
                      Category
                    </label>
                    <select
                      className="w-full rounded-lg border p-3"
                      value={editCategory}
                      onChange={(e) =>
                        setEditCategory(e.target.value)
                      }
                    >
                      <option>University</option>
                      <option>Internship</option>
                      <option>Personal</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-sm">
                      Course
                    </label>
                    <select
                      className="w-full rounded-lg border p-3"
                      value={editCourseId}
                      onChange={(e) => {
                        setEditCourseId(e.target.value);
                        if (e.target.value) {
                          setEditCategory("University");
                        }
                      }}
                    >
                      <option value="">No Course</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} - {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-sm">
                      Priority
                    </label>
                    <select
                      className="w-full rounded-lg border p-3"
                      value={editPriority}
                      onChange={(e) =>
                        setEditPriority(e.target.value)
                      }
                    >
                      <option>Low</option>
                      <option>Medium</option>
                      <option>High</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-sm">
                      Due Date
                    </label>
                    <input
                      type="date"
                      className="w-full rounded-lg border p-3"
                      value={editDueDate}
                      onChange={(e) =>
                        setEditDueDate(e.target.value)
                      }
                    />
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => saveTask(task.id)}
                    className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50"
                  >
                    {saving ? "Saving..." : "Save Changes"}
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingId(null)}
                    className="rounded-lg border px-4 py-2 text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              // Normal task display
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => toggleTask(task)}
                    className="mt-1 h-5 w-5"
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

                    <p className="mt-1 text-xs text-slate-500">
                      {task.category} · {task.priority} Priority
                    </p>

                    {task.due_date && (
                      <p className="mt-1 text-xs text-slate-500">
                        Due: {task.due_date}
                      </p>
                    )}

                    {course && (
                      <p
                        className="mt-1 text-xs font-medium"
                        style={{ color: course.color }}
                      >
                        {course.code} - {course.name}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 gap-3">
                  <button
                    type="button"
                    onClick={() => startEditing(task)}
                    className="text-sm font-medium text-indigo-600 hover:underline"
                  >
                    Edit
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    className="text-sm text-red-600 hover:underline"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
