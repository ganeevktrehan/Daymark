import { useEffect, useState } from "react";
import type { Course, StudySession } from "./types";

const API = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");

type Draft = Pick<StudySession, "scheduled_date" | "topic" | "title" | "minutes">;
type Props = {
  courses: Course[];
  sessions: StudySession[];
  refreshSessions: () => Promise<void>;
};

function localDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function StudyPlanner({ courses, sessions, refreshSessions }: Props) {
  const [courseId, setCourseId] = useState("");
  const [examDate, setExamDate] = useState(() => {
    const d = new Date(); d.setDate(d.getDate() + 14);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  });
  const [startDate, setStartDate] = useState(localDateString());
  const [dailyMinutes, setDailyMinutes] = useState(120);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");
  const [outline, setOutline] = useState("");
  const [useAi, setUseAi] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [warning, setWarning] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const course = courses.find(c => c.id === Number(courseId));

  async function request(path: string, options: RequestInit = {}) {
    const response = await fetch(`${API}${path}`, options);
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      throw new Error(typeof data.detail === "string" ? data.detail : `Request failed (${response.status})`);
    }
    if (response.status === 204) return null;
    return response.json();
  }


  async function uploadStudyMaterial(file: File) {
    setUploading(true);
    setUploadStatus("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch(
        `${API}/study-materials/extract`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "File upload failed."
        );
      }

      // Add extracted text to the existing material
      setOutline((previous) => {
        const additionalText =
          `\n\n--- ${data.filename} ---\n` +
          data.text;

        return (
          previous + additionalText
        ).trim();
      });

      setUploadStatus(
        data.truncated
          ? `${file.name} uploaded. Text was shortened to fit the limit.`
          : `${file.name} uploaded and text extracted successfully.`
      );

    } catch (error) {
      setUploadStatus(
        error instanceof Error
          ? error.message
          : "Could not upload file."
      );
    } finally {
      setUploading(false);
    }
  }


  async function preview() {
    if (!courseId) { setStatus("Choose a course first."); return; }
    setBusy(true); setStatus(""); setDrafts([]);
    try {
      const data = await request("/study-plans/preview", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course_id: Number(courseId), exam_date: examDate, start_date: startDate,
          daily_minutes: dailyMinutes, outline, use_ai: useAi
        })
      });
      setDrafts(data.sessions);
      setWarning(data.warning || "");
      setStatus(data.ai_used ? "AI-assisted topics organized into a draft study plan." : "Draft study plan generated using the scheduling engine.");
    } catch (e) { setStatus(e instanceof Error ? e.message : "Unable to generate plan."); }
    finally { setBusy(false); }
  }

  function editDraft(index: number, changes: Partial<Draft>) {
    setDrafts(prev => prev.map((row, i) => i === index ? { ...row, ...changes } : row));
  }

  async function save() {
    if (!courseId || drafts.length === 0) return;
    setBusy(true); setStatus("");
    try {
      await request("/study-plans/save", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: Number(courseId), exam_date: examDate, sessions: drafts })
      });
      setDrafts([]);
      await refreshSessions();
      setStatus("Study plan saved. Your checklists and calendar are updated.");
    } catch (e) { setStatus(e instanceof Error ? e.message : "Unable to save plan."); }
    finally { setBusy(false); }
  }

  async function updateSaved(id: number, changes: Partial<StudySession>) {
    try {
      await request(`/study-sessions/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(changes)
      });
      await refreshSessions();
      setStatus("");
    } catch (e) { setStatus(e instanceof Error ? e.message : "Unable to update study session."); }
  }

  async function removeSaved(id: number) {
    try {
      await request(`/study-sessions/${id}`, { method: "DELETE" });
      await refreshSessions();
    } catch (e) { setStatus(e instanceof Error ? e.message : "Unable to delete session."); }
  }

  const visibleSessions = courseId
    ? sessions.filter(s => s.course_id === Number(courseId))
    : sessions;
  const byDay = visibleSessions.reduce<Record<string, StudySession[]>>((groups, s) => {
    (groups[s.scheduled_date] ??= []).push(s);
    return groups;
  }, {});

  return (
    <section className="rounded-xl bg-white p-6 shadow-sm space-y-5">
      <header>
        <h2 className="text-xl font-semibold">AI-Assisted Study Planner</h2>
        <p className="text-sm text-slate-500">Plan ahead, edit your daily tasks, and check them off as you study.</p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Course
          <select className="mt-1 w-full rounded-lg border p-2" value={courseId} onChange={e => setCourseId(e.target.value)}>
            <option value="">Select a course / Show all saved plans</option>
            {courses.map(c => <option key={c.id} value={c.id}>{c.code} — {c.name} ({c.difficulty}/5)</option>)}
          </select>
        </label>
        <label className="text-sm">Exam date
          <input type="date" className="mt-1 w-full rounded-lg border p-2" value={examDate} onChange={e => setExamDate(e.target.value)} />
        </label>
        <label className="text-sm">Start studying
          <input type="date" className="mt-1 w-full rounded-lg border p-2" value={startDate} onChange={e => setStartDate(e.target.value)} />
        </label>
        <label className="text-sm">Available minutes per day
          <input type="number" min={15} max={480} step={15} className="mt-1 w-full rounded-lg border p-2" value={dailyMinutes} onChange={e => setDailyMinutes(Number(e.target.value))} />
        </label>
      </div>
      <p className="text-sm text-slate-500">Selected course difficulty: {course?.difficulty ?? "—"}/5</p>

      <div className="space-y-4">

        <h3 className="text-lg font-semibold">
          Study Material
        </h3>

        <p className="text-sm text-slate-500">
          Upload your lecture slides, exam outline,
          or notes. You can also paste your
          study material directly below.
        </p>

        {/* File upload */}
        <div className="rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50 p-6">

          <label className="block cursor-pointer text-center">

            <span className="block font-medium text-indigo-700">
              Upload course material
            </span>

            <span className="mt-2 block text-sm text-slate-500">
              PDF, PowerPoint, Word, or TXT
              (maximum 10 MB per file)
            </span>

            <input
              type="file"
              accept=".pdf,.pptx,.docx,.txt"
              className="mt-4 block w-full text-sm"
              disabled={uploading}
              onChange={async (e) => {
                const file = e.target.files?.[0];

                if (file) {
                  await uploadStudyMaterial(file);
                }

                e.target.value = "";
              }}
            />
          </label>
        </div>

        {uploadStatus && (
          <p className="text-sm text-indigo-700">
            {uploadStatus}
          </p>
        )}

        {/* Text input */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Paste or edit your study material
          </label>

          <textarea
            className="w-full rounded-lg border p-3"
            rows={10}
            value={outline}
            maxLength={40000}
            onChange={(e) => setOutline(e.target.value)}
            placeholder={
              "Paste your full midterm outline, " +
              "lecture notes, study guide, or " +
              "exam description here..."
            }
          />

          <p className="mt-1 text-xs text-slate-400">
            {outline.length.toLocaleString()} / 40,000 characters
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setOutline("");
            setUploadStatus("");
          }}
          className="text-sm text-red-600 hover:underline"
        >
          Clear study material
        </button>

      </div>

      <label className="flex gap-2 items-center text-sm">
        <input type="checkbox" checked={useAi} onChange={e => setUseAi(e.target.checked)} />
        Use AI to analyze uploaded material and generate study topics
      </label>
      <button type="button" disabled={busy || !courseId} onClick={preview}
        className="rounded-lg bg-indigo-600 px-4 py-2 text-white disabled:opacity-40">
        {busy ? "Working..." : "Generate draft plan"}
      </button>
      {status && <p role="status" className="text-sm text-indigo-700">{status}</p>}
      {warning && <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">{warning}</p>}

      {drafts.length > 0 && <div className="space-y-3">
        <h3 className="font-semibold">Review draft — edit before saving</h3>
        {drafts.map((draft, i) => <div key={i} className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[145px_1fr_85px_36px]">
          <input aria-label="Study date" type="date" className="rounded border p-2 text-sm" value={draft.scheduled_date}
            onChange={e => editDraft(i, { scheduled_date: e.target.value })} />
          <input aria-label="Study task" className="rounded border p-2 text-sm" value={draft.title}
            onChange={e => editDraft(i, { title: e.target.value })} />
          <input aria-label="Minutes" type="number" min={15} max={240} step={15} className="rounded border p-2 text-sm" value={draft.minutes}
            onChange={e => editDraft(i, { minutes: Number(e.target.value) })} />
          <button aria-label="Remove draft session" type="button" className="text-red-600" onClick={() => setDrafts(old => old.filter((_, j) => i !== j))}>✕</button>
        </div>)}
        <button disabled={busy} type="button" onClick={save} className="rounded-lg bg-emerald-700 px-4 py-2 text-white disabled:opacity-40">Save study plan</button>
      </div>}

      <div className="space-y-4">
        <h3 className="font-semibold">Saved daily checklists</h3>
        {visibleSessions.length === 0 && <p className="text-sm text-slate-500">No saved sessions yet.</p>}
        {Object.entries(byDay).sort(([a], [b]) => a.localeCompare(b)).map(([day, daySessions]) =>
          <div key={day} className="rounded-lg border p-4 space-y-3">
            <h4 className="font-medium">{day}</h4>
            {daySessions.map(s => <SavedSessionRow key={s.id} session={s} updateSaved={updateSaved} removeSaved={removeSaved} />)}
          </div>
        )}
      </div>
    </section>
  );
}

function SavedSessionRow({ session, updateSaved, removeSaved }: {
  session: StudySession;
  updateSaved: (id: number, changes: Partial<StudySession>) => Promise<void>;
  removeSaved: (id: number) => Promise<void>;
}) {
  const [title, setTitle] = useState(session.title);
  const [minutes, setMinutes] = useState(session.minutes);
  useEffect(() => { setTitle(session.title); setMinutes(session.minutes); }, [session.title, session.minutes]);
  return <div className="flex flex-wrap items-center gap-2 border-t pt-2">
    <input aria-label={`Complete ${session.title}`} type="checkbox" checked={session.completed}
      onChange={e => updateSaved(session.id, { completed: e.target.checked })} />
    <input aria-label="Session title" className={`min-w-48 flex-1 rounded border p-2 text-sm ${session.completed ? "line-through text-slate-400" : ""}`}
      value={title} onChange={e => setTitle(e.target.value)}
      onBlur={() => { if (title.trim() && title !== session.title) updateSaved(session.id, { title: title.trim() }); }} />
    <input aria-label="Session date" type="date" className="rounded border p-2 text-sm" value={session.scheduled_date}
      onChange={e => updateSaved(session.id, { scheduled_date: e.target.value })} />
    <input aria-label="Session minutes" type="number" min={15} max={240} step={15} className="w-20 rounded border p-2 text-sm"
      value={minutes} onChange={e => setMinutes(Number(e.target.value))}
      onBlur={() => { if (minutes >= 15 && minutes <= 240 && minutes !== session.minutes) updateSaved(session.id, { minutes }); }} />
    <button type="button" onClick={() => removeSaved(session.id)} className="text-sm text-red-600">Delete</button>
  </div>;
}
