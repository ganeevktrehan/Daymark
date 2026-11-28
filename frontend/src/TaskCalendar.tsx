import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import interactionPlugin from '@fullcalendar/react/interaction';
import themePlugin from '@fullcalendar/react/themes/monarch';
import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/monarch/theme.css';
import '@fullcalendar/react/themes/monarch/palettes/purple.css';
import type { Course, StudySession, Task } from './types';

const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';
type TimeBlock = {
  id: number;
  title: string;
  start_at: string;
  end_at: string;
  course_id: number | null;
};
type Props = {
  tasks: Task[];
  courses: Course[];
  sessions: StudySession[];
  onRefresh?: () => Promise<void>;
};
const categories: Record<string, string> = {
  University: '#6366f1',
  Internship: '#0d9488',
  Personal: '#d97706',
};

// Time blocks in this app represent local wall-clock time. Do not use
// Date.toISOString(): that converts to UTC and may change the intended hour.
function localDateTime(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}
function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export default function TaskCalendar({ tasks, courses, sessions, onRefresh }: Props) {
  const [blocks, setBlocks] = useState<TimeBlock[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const savingRef = useRef(false);

  const loadBlocks = useCallback(async () => {
    const response = await fetch(`${API}/time-blocks`);
    if (!response.ok) throw new Error(`Could not load calendar blocks (HTTP ${response.status})`);
    const data: TimeBlock[] = await response.json();
    setBlocks(data);
  }, []);

  useEffect(() => {
    void loadBlocks().catch(e => setError(e instanceof Error ? e.message : 'Calendar unavailable'));
    const reload = () => {
      if (!savingRef.current) void loadBlocks().catch(() => {});
    };
    window.addEventListener('focus', reload);
    window.addEventListener('productivity:refresh', reload);
    return () => {
      window.removeEventListener('focus', reload);
      window.removeEventListener('productivity:refresh', reload);
    };
  }, [loadBlocks]);

  const events = useMemo(() => [
    ...tasks.filter(t => t.due_date).map(t => {
      const color = courses.find(c => c.id === t.course_id)?.color || categories[t.category] || '#64748b';
      return {
        id: `task-${t.id}`, title: t.completed ? `✓ ${t.title}` : t.title,
        start: t.due_date!, allDay: true, backgroundColor: color, borderColor: color,
        durationEditable: false,
      };
    }),
    ...sessions.map(s => {
      const color = courses.find(c => c.id === s.course_id)?.color || '#10b981';
      return {
        id: `study-${s.id}`,
        title: s.completed ? `✓ ${s.title}` : `📚 ${s.title} (${s.minutes}m)`,
        start: s.scheduled_date, allDay: true, backgroundColor: color,
        borderColor: color, durationEditable: false,
      };
    }),
    ...blocks.map(b => ({
      id: `block-${b.id}`, title: b.title, start: b.start_at, end: b.end_at,
      allDay: false,
      backgroundColor: courses.find(c => c.id === b.course_id)?.color || '#475569',
      borderColor: courses.find(c => c.id === b.course_id)?.color || '#475569',
      durationEditable: true,
    })),
  ], [tasks, courses, sessions, blocks]);

  const saveMove = async (
    eventId: string,
    start: Date | null,
    end: Date | null,
    isAllDay: boolean,
    revert: () => void,
  ) => {
    setError('');
    setMessage('');
    if (savingRef.current) {
      revert();
      setError('A calendar change is already saving. Try again in a moment.');
      return;
    }
    if (!start) { revert(); setError('The new start date is missing.'); return; }

    const [kind, idText] = eventId.split('-');
    const id = Number(idText);
    if (!Number.isInteger(id) || id <= 0) { revert(); setError('Unknown calendar event.'); return; }

    let path = '';
    let body: Record<string, string> = {};
    if (kind === 'task') {
      if (!isAllDay) {
        revert(); setError('Tasks are date-based. Drop them on an all-day date.'); return;
      }
      path = `/tasks/${id}`;
      body = { due_date: localDate(start) };
    } else if (kind === 'study') {
      if (!isAllDay) {
        revert(); setError('Study sessions are date-based. Drop them on an all-day date.'); return;
      }
      path = `/study-sessions/${id}`;
      body = { scheduled_date: localDate(start) };
    } else if (kind === 'block') {
      if (isAllDay || !end) {
        revert();
        setError('Time blocks need a start and end time. Move them inside Week or Day time slots.');
        return;
      }
      path = `/time-blocks/${id}`;
      body = { start_at: localDateTime(start), end_at: localDateTime(end) };
    } else {
      revert(); setError('Unsupported calendar event type.'); return;
    }

    savingRef.current = true;
    setMessage('Saving calendar change...');
    try {
      const response = await fetch(`${API}${path}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const result: { detail?: unknown } = await response.json().catch(() => ({}));
        const detail = typeof result.detail === 'string' ? result.detail : `HTTP ${response.status}`;
        if (response.status === 401) throw new Error('Your login has expired. Sign in again.');
        throw new Error(`Move not saved: ${detail}`);
      }
      // Use the persisted server response rather than trusting the on-screen drag.
      // For time blocks, update locally immediately, then verify against GET.
      if (kind === 'block') {
        const saved: TimeBlock = await response.json();
        setBlocks(old => old.map(block => block.id === id ? saved : block));
        await loadBlocks();
      } else {
        await onRefresh?.();
      }
      setMessage('Calendar change saved.');
      window.dispatchEvent(new Event('productivity:refresh'));
    } catch (e) {
      revert();
      setMessage('');
      setError(e instanceof Error ? e.message : 'Could not save calendar change.');
      // Re-fetch authoritative state after a failed request.
      void loadBlocks().catch(() => {});
    } finally {
      savingRef.current = false;
    }
  };


  return (
    <section className="rounded-xl bg-white p-6 shadow-sm">
      <h2 className="mb-3 text-xl font-semibold">Interactive Calendar</h2>
      <p className="mb-4 text-sm text-slate-500">
        Move tasks and study sessions between dates. Drag or resize timed blocks within Week or Day view.
        Overlapping blocks and invalid moves will be rejected.
      </p>
      {error && <p role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {message && <p role="status" className="mb-3 text-sm text-slate-600">{message}</p>}
      <FullCalendar
        plugins={[themePlugin, dayGridPlugin, timeGridPlugin, interactionPlugin]}
        initialView="dayGridMonth"
        headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' }}
        editable={true}
        eventStartEditable={true}
        eventDurationEditable={true}
        eventDrop={info => {
          void saveMove(info.event.id, info.event.start, info.event.end, info.event.allDay, info.revert);
        }}
        eventResize={info => {
          void saveMove(info.event.id, info.event.start, info.event.end, info.event.allDay, info.revert);
        }}
        events={events}
        height="auto"
        dayMaxEvents={3}
      />
    </section>
  );
}
