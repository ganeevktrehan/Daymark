import { useEffect, useState } from 'react';
import type { Course, StudySession, Task } from './types';
const API = import.meta.env.VITE_API_URL || 'http://127.0.0.1:8000';

type Subtask={id:number;task_id:number;title:string;completed:boolean};
type Rule={id:number;task_id:number;frequency:string;interval:number;next_due:string;until:string|null};
type Block={id:number;title:string;start_at:string;end_at:string;category:string;course_id:number|null};
type Material={id:number;course_id:number;filename:string;text_content:string};
type Reminder={id:number;title:string;remind_at:string;dismissed:boolean};
type Proposal={title:string;category:string;priority:string;due_date:string|null};
type Day={date:string;tasks:{id:number;title:string;priority:string}[];study_sessions:{id:number;title:string;minutes:number}[];time_blocks:{id:number;title:string}[];study_minutes:number};
type Week={days:Day[];overdue:{id:number;title:string;due_date:string}[];busy_days:string[];message:string};
type Catchup={proposals:{session_id:number;title:string;old_date:string;new_date:string}[];warnings:string[];saved:boolean};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
async function api<T>(path:string,init:RequestInit={}):Promise<T>{
 const r=await fetch(API+path,init);
 if(!r.ok){const x=await r.json().catch(()=>({}));throw new Error(typeof x.detail==='string'?x.detail:`Request failed (${r.status})`);}
 return r.status===204?undefined as T:r.json();
}
const json=(method:string,data:unknown):RequestInit=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});
const input='w-full rounded-lg border border-slate-300 p-2 text-sm';
const button='rounded-lg bg-indigo-600 px-3 py-2 text-sm font-medium text-white disabled:opacity-50';
const card='rounded-xl border border-slate-200 bg-white p-4 space-y-3';

export default function AdvancedWorkspace({tasks,courses,sessions,onRefresh}:{tasks:Task[];courses:Course[];sessions:StudySession[];onRefresh:()=>Promise<void>}){
 const [tab,setTab]=useState('tasks');
 const [error,setError]=useState(''); const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);
 const [subtasks,setSubtasks]=useState<Subtask[]>([]);const [rules,setRules]=useState<Rule[]>([]);
 const [blocks,setBlocks]=useState<Block[]>([]);const [materials,setMaterials]=useState<Material[]>([]);const [reminders,setReminders]=useState<Reminder[]>([]);
 const [taskId,setTaskId]=useState('');const [subTitle,setSubTitle]=useState(''); const [frequency,setFrequency]=useState('weekly');
 const [blockTitle,setBlockTitle]=useState('');const [blockStart,setBlockStart]=useState('');const [blockEnd,setBlockEnd]=useState('');
 const [materialCourse,setMaterialCourse]=useState('');const [reminderTitle,setReminderTitle]=useState('');const [reminderWhen,setReminderWhen]=useState('');
 const [prompt,setPrompt]=useState('');const [aiTasks,setAiTasks]=useState<Proposal[]>([]);
 const [week,setWeek]=useState<Week|null>(null);const [catchup,setCatchup]=useState<Catchup|null>(null);
 const [start,setStart]=useState(today());
 async function load(){
  const results=await Promise.all([
    api<Subtask[]>('/subtasks'),api<Rule[]>('/recurrences'),api<Block[]>('/time-blocks'),
    api<Material[]>('/materials'),api<Reminder[]>('/reminders')]);
  setSubtasks(results[0]);setRules(results[1]);setBlocks(results[2]);setMaterials(results[3]);setReminders(results[4]);
 }
 useEffect(()=>{void load().catch(e=>setError(String(e)));},[]);
 async function run(work:()=>Promise<void>){setBusy(true);setError('');setMessage('');try{await work();window.dispatchEvent(new Event('productivity:refresh'));}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 function sectionTabs(){return <div className="flex flex-wrap gap-2">{[
  ['tasks','Subtasks & repeats'],['schedule','Time blocks'],['materials','Study library'],
  ['reminders','Reminders'],['ai','AI task entry'],['review','Weekly planning']].map(([id,label])=><button key={id} type="button" onClick={()=>setTab(id)} className={`rounded-lg border px-3 py-2 text-sm ${tab===id?'bg-indigo-600 text-white':'bg-white'}`}>{label}</button>)}</div>}
 const selectedTask=tasks.find(t=>String(t.id)===taskId);
 return <section className="space-y-4 rounded-xl bg-slate-50 p-4 shadow-sm" aria-label="Advanced productivity tools">
  <div><h2 className="text-xl font-semibold">Productivity Workspace</h2><p className="text-sm text-slate-500">Manage projects, calendar commitments, documents, reminders and planning in one place.</p></div>
  {sectionTabs()}
  {error&&<p className="rounded-lg bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}
  {message&&<p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">{message}</p>}
  {tab==='tasks'&&<div className={card}>
    <h3 className="font-semibold">Subtasks and recurring tasks</h3>
    <select className={input} value={taskId} onChange={e=>setTaskId(e.target.value)}><option value="">Choose a task</option>{tasks.map(t=><option key={t.id} value={t.id}>{t.title} {t.due_date?`(${t.due_date})`:''}</option>)}</select>
    {selectedTask&&<>
     <div className="flex gap-2"><input className={input} placeholder="Add a smaller step..." value={subTitle} onChange={e=>setSubTitle(e.target.value)}/><button className={button} disabled={busy||!subTitle.trim()} onClick={()=>void run(async()=>{await api(`/tasks/${taskId}/subtasks`,json('POST',{title:subTitle}));setSubTitle('');await load();})}>Add</button></div>
     <div className="space-y-2">{subtasks.filter(s=>String(s.task_id)===taskId).map(s=><div key={s.id} className="flex items-center gap-2"><input type="checkbox" checked={s.completed} onChange={()=>void run(async()=>{await api(`/subtasks/${s.id}`,json('PATCH',{completed:!s.completed}));await load();})}/><span className={`flex-1 text-sm ${s.completed?'line-through text-slate-400':''}`}>{s.title}</span><button className="text-sm text-red-600" onClick={()=>void run(async()=>{await api(`/subtasks/${s.id}`,{method:'DELETE'});await load();})}>Delete</button></div>)}</div>
     <div className="border-t pt-3 space-y-2"><p className="text-sm font-medium">Repeat this task</p><p className="text-xs text-slate-500">Task must have a due date. Generate future occurrences when needed.</p><div className="flex flex-wrap gap-2"><select value={frequency} onChange={e=>setFrequency(e.target.value)} className={input}><option value="daily">Daily</option><option value="weekly">Weekly</option><option value="monthly">Monthly</option></select><button className={button} disabled={busy||!selectedTask.due_date} onClick={()=>void run(async()=>{await api(`/tasks/${taskId}/recurrence`,json('PUT',{frequency,interval:1}));await load();})}>Save recurrence</button>{rules.some(r=>String(r.task_id)===taskId)&&<button className="rounded-lg border px-3" onClick={()=>void run(async()=>{await api(`/tasks/${taskId}/recurrence`,{method:'DELETE'});await load();})}>Stop repeating</button>}</div>{rules.filter(r=>String(r.task_id)===taskId).map(r=><p key={r.id} className="text-xs">Repeats {r.frequency}; next occurrence {r.next_due}</p>)}</div>
    </>}
    <button className={button} disabled={busy} onClick={()=>void run(async()=>{const result=await api<{count:number}>('/recurrences/generate',{method:'POST'});await onRefresh();await load();setMessage(`${result.count} future task occurrences created.`);})}>Generate next 30 days of repeating tasks</button>
   </div>}
   {tab==='schedule'&&<div className={card}>
     <h3 className="font-semibold">Scheduled time blocks</h3><p className="text-xs text-slate-500">Set precise start and end times. Existing time blocks cannot overlap.</p>
     <input className={input} placeholder="Class, appointment, or work block" value={blockTitle} onChange={e=>setBlockTitle(e.target.value)}/>
     <div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">Start<input className={input} type="datetime-local" value={blockStart} onChange={e=>setBlockStart(e.target.value)}/></label><label className="text-sm">End<input className={input} type="datetime-local" value={blockEnd} onChange={e=>setBlockEnd(e.target.value)}/></label></div>
     <button className={button} disabled={busy||!blockTitle||!blockStart||!blockEnd} onClick={()=>void run(async()=>{await api('/time-blocks',json('POST',{title:blockTitle,start_at:blockStart,end_at:blockEnd,category:'Personal'}));setBlockTitle('');await load();})}>Add time block</button>
     <div className="space-y-2">{blocks.slice().sort((a,b)=>a.start_at.localeCompare(b.start_at)).map(b=><div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-2"><div><p className="text-sm font-medium">{b.title}</p><p className="text-xs text-slate-500">{b.start_at.replace('T',' ').slice(0,16)} — {b.end_at.replace('T',' ').slice(0,16)}</p></div><div className="flex gap-2"><button className="text-sm text-indigo-700" onClick={()=>{const newStart=window.prompt('New start (YYYY-MM-DDTHH:MM)',b.start_at.slice(0,16));if(!newStart)return;const newEnd=window.prompt('New end (YYYY-MM-DDTHH:MM)',b.end_at.slice(0,16));if(!newEnd)return;void run(async()=>{await api(`/time-blocks/${b.id}`,json('PATCH',{start_at:newStart,end_at:newEnd}));await load();});}}>Move</button><button className="text-sm text-red-600" onClick={()=>void run(async()=>{await api(`/time-blocks/${b.id}`,{method:'DELETE'});await load();})}>Delete</button></div></div>)}</div>
   </div>}
   {tab==='materials'&&<div className={card}>
    <h3 className="font-semibold">Reusable study material library</h3><p className="text-xs text-slate-500">Stores extracted text locally in SQLite (not original file bytes). Do not upload confidential material. Image-only slides need OCR.</p>
    <select className={input} value={materialCourse} onChange={e=>setMaterialCourse(e.target.value)}><option value="">Select a course</option>{courses.map(c=><option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}</select>
    <input className={input} type="file" accept=".pdf,.pptx,.docx,.txt" disabled={!materialCourse||busy} onChange={e=>{const f=e.target.files?.[0];if(!f)return;const data=new FormData();data.append('file',f);void run(async()=>{await api(`/materials?course_id=${materialCourse}`,{method:'POST',body:data});await load();setMessage(`${f.name} added to library`);});e.target.value='';}}/>
    {materials.map(m=><details key={m.id} className="rounded-lg border p-2"><summary className="cursor-pointer text-sm font-medium">{m.filename} · {courses.find(c=>c.id===m.course_id)?.code||'Course'}</summary><pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap text-xs">{m.text_content.slice(0,6000)}</pre><button className="text-sm text-red-600" onClick={()=>void run(async()=>{await api(`/materials/${m.id}`,{method:'DELETE'});await load();})}>Delete document</button></details>)}
   </div>}
   {tab==='reminders'&&<div className={card}>
    <h3 className="font-semibold">In-app reminders</h3><p className="text-xs text-slate-500">Reminders appear while the app is open; they do not send background push or email notifications.</p>
    <input className={input} placeholder="Reminder title" value={reminderTitle} onChange={e=>setReminderTitle(e.target.value)}/><input className={input} type="datetime-local" value={reminderWhen} onChange={e=>setReminderWhen(e.target.value)}/>
    <button className={button} disabled={busy||!reminderTitle||!reminderWhen} onClick={()=>void run(async()=>{await api('/reminders',json('POST',{title:reminderTitle,remind_at:reminderWhen}));setReminderTitle('');await load();})}>Create reminder</button>
    {reminders.filter(r=>!r.dismissed).map(r=><div key={r.id} className="flex items-center justify-between rounded-lg border p-2"><div><p className="text-sm">{r.title}</p><p className="text-xs text-slate-500">{r.remind_at.replace('T',' ').slice(0,16)} {new Date(r.remind_at).getTime()<=Date.now()?'· Due':''}</p></div><button className="text-sm text-indigo-700" onClick={()=>void run(async()=>{await api(`/reminders/${r.id}`,{method:'PATCH'});await load();})}>Dismiss</button></div>)}
   </div>}
   {tab==='ai'&&<div className={card}>
    <h3 className="font-semibold">Natural-language task creation</h3><p className="text-xs text-slate-500">Needs OPENAI_API_KEY on the backend. AI only previews tasks until you approve saving.</p>
    <textarea className={input} rows={4} placeholder="I need to finish my design report by Friday and review COMP 3000 notes..." value={prompt} onChange={e=>setPrompt(e.target.value)}/>
    <button className={button} disabled={busy||prompt.trim().length<3} onClick={()=>void run(async()=>{const result=await api<{tasks:Proposal[]}>('/ai/tasks/preview',json('POST',{prompt}));setAiTasks(result.tasks);})}>Generate task suggestions</button>
    {aiTasks.map((t,i)=><div key={i} className="grid gap-2 rounded-lg border p-2 sm:grid-cols-4"><input className={`${input} sm:col-span-2`} value={t.title} onChange={e=>setAiTasks(x=>x.map((p,j)=>j===i?{...p,title:e.target.value}:p))}/><input type="date" className={input} value={t.due_date||''} onChange={e=>setAiTasks(x=>x.map((p,j)=>j===i?{...p,due_date:e.target.value||null}:p))}/><button className="text-sm text-red-600" onClick={()=>setAiTasks(x=>x.filter((_,j)=>j!==i))}>Remove</button></div>)}
    {aiTasks.length>0&&<button className={button} disabled={busy} onClick={()=>void run(async()=>{for(const t of aiTasks)await api('/tasks',json('POST',{...t,completed:false,course_id:null}));setAiTasks([]);await onRefresh();setMessage('Approved tasks saved.');})}>Approve and save {aiTasks.length} tasks</button>}
   </div>}
   {tab==='review'&&<div className={card}>
    <h3 className="font-semibold">Weekly planning, workload and catch-up</h3><p className="text-xs text-slate-500">Preview-only until you explicitly apply a catch-up proposal.</p>
    <label className="text-sm">Start date<input type="date" value={start} onChange={e=>setStart(e.target.value)} className={input}/></label>
    <div className="flex flex-wrap gap-2"><button className={button} disabled={busy} onClick={()=>void run(async()=>setWeek(await api<Week>('/planning/weekly',json('POST',{start_date:start,days:7}))))}>Review next 7 days</button><button className={button} disabled={busy} onClick={()=>void run(async()=>setCatchup(await api<Catchup>('/planning/catch-up',json('POST',{start_date:start,days:14}))))}>Suggest catch-up dates</button></div>
    {week&&<div className="space-y-2"><p className="text-sm">Overdue tasks: {week.overdue.length} · Busy days: {week.busy_days.length}</p>{week.days.map(d=><div key={d.date} className="rounded-lg border p-2"><p className="text-sm font-medium">{d.date} {week.busy_days.includes(d.date)?'· High workload':''}</p><p className="text-xs text-slate-600">{d.tasks.length} deadlines · {d.study_sessions.length} sessions ({d.study_minutes} min) · {d.time_blocks.length} time blocks</p></div>)}</div>}
    {catchup&&<div className="space-y-2"><h4 className="font-medium">Catch-up suggestions</h4>{catchup.proposals.length===0&&<p className="text-sm text-slate-500">No movable missed sessions found.</p>}{catchup.proposals.map(p=><p key={p.session_id} className="text-sm">{p.title}: {p.old_date} → {p.new_date}</p>)}{catchup.warnings.map(w=><p key={w} className="text-xs text-amber-700">{w}</p>)}{catchup.proposals.length>0&&<button className={button} disabled={busy} onClick={()=>void run(async()=>{await api('/planning/catch-up/apply',json('POST',catchup.proposals.map(p=>({session_id:p.session_id,scheduled_date:p.new_date}))));await onRefresh();setCatchup(null);setMessage('Catch-up dates applied.');})}>Approve all proposed moves</button>}</div>}
   </div>}
   <p className="text-xs text-slate-500">Connected: {tasks.length} tasks · {courses.length} courses · {sessions.length} study sessions.</p>
 </section>;
}
