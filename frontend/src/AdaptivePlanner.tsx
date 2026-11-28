import { useEffect, useState } from 'react';
import type { Course } from './types';
const API=import.meta.env.VITE_API_URL||'http://127.0.0.1:8000';
type Topic={id:number;course_id:number;name:string;difficulty:number;mastery:number;exam_weight:number;prerequisite_ids:string;last_reviewed:string|null};
type Proposed={scheduled_date:string;topic:string;title:string;minutes:number;activity:string;topic_id:number};
type Preview={sessions:Proposed[];warnings:string[];note:string};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
export default function AdaptivePlanner({courses,onSaved}:{courses:Course[];onSaved:()=>Promise<void>}) {
  const [courseId,setCourseId]=useState('');
  const [topics,setTopics]=useState<Topic[]>([]);
  const [name,setName]=useState('');
  const [difficulty,setDifficulty]=useState(3);
  const [mastery,setMastery]=useState(1);
  const [weight,setWeight]=useState(3);
  const [prereqs,setPrereqs]=useState<number[]>([]);
  const [start,setStart]=useState(today());
  const [exam,setExam]=useState('');
  const [minutes,setMinutes]=useState(120);
  const [preview,setPreview]=useState<Preview|null>(null);
  const [sourceText,setSourceText]=useState('');
  const [suggestions,setSuggestions]=useState<{name:string;difficulty:number;exam_weight:number;prerequisites:string[]}[]>([]);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  async function api(path:string,init?:RequestInit) {
    const r=await fetch(`${API}${path}`,init);
    if(!r.ok){const x=await r.json().catch(()=>({detail:'Request failed'}));throw Error(typeof x.detail==='string'?x.detail:'Request failed');}
    return r.json();
  }
  useEffect(()=>{if(!courseId){setTopics([]);return;}
    void api(`/adaptive/topics?course_id=${courseId}`).then((t:Topic[])=>setTopics(t)).catch(e=>setError(String(e)));
  },[courseId]);
  async function addTopic(e:React.FormEvent) {
    e.preventDefault();setBusy(true);setError('');
    try{
      const topic=await api('/adaptive/topics',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({course_id:Number(courseId),name,difficulty,mastery,exam_weight:weight,prerequisite_ids:prereqs})}) as Topic;
      setTopics(old=>[...old,topic]);setName('');setPrereqs([]);setPreview(null);
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function updateTopic(topic:Topic,field:'mastery'|'difficulty'|'exam_weight',value:number) {
    try{const updated=await api(`/adaptive/topics/${topic.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({[field]:value,...(field==='mastery'?{last_reviewed:today()}:{})})}) as Topic;
      setTopics(items=>items.map(t=>t.id===topic.id?updated:t));setPreview(null);
    }catch(e){setError(String(e));}
  }
  async function analyzeMaterials(){setBusy(true);setError('');
    try {const result=await api('/adaptive/topics/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({outline:sourceText})}) as {topics:typeof suggestions};
      setSuggestions(result.topics);
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function importSuggestions(){setBusy(true);setError('');
    try {const created=await api('/adaptive/topics/import',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({course_id:Number(courseId),topics:suggestions})}) as Topic[];
      setTopics(old=>[...old,...created]);setSuggestions([]);setPreview(null);
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function generate(){setBusy(true);setError('');
    try{setPreview(await api('/adaptive/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({course_id:Number(courseId),start_date:start,exam_date:exam,daily_minutes:minutes})}) as Preview);}
    catch(e){setError(String(e));}finally{setBusy(false);}
  }
  async function save(){if(!preview?.sessions.length)return;setBusy(true);setError('');
    try{
      await api('/adaptive/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({course_id:Number(courseId),start_date:start,exam_date:exam,daily_minutes:minutes,sessions:preview.sessions})});
      setPreview(null);await onSaved();
      window.dispatchEvent(new Event('productivity:refresh'));
    }catch(e){setError(String(e));}finally{setBusy(false);}
  }
  return <section className="space-y-5 rounded-xl bg-white p-6 shadow-sm">
    <h2 className="text-xl font-semibold">Adaptive Study Planner</h2>
    <p className="text-sm text-slate-600">Create topics, set mastery (1 = unfamiliar, 5 = confident), exam importance, and prerequisites. The Python scheduler orders prerequisites first and proposes spaced recall. Review the preview before saving.</p>
    {error&&<p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <label className="block text-sm">Course<select className="mt-1 w-full rounded border p-2" value={courseId} onChange={e=>{setCourseId(e.target.value);setPreview(null);}}><option value="">Select course</option>{courses.map(c=><option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}</select></label>
    {courseId&&<>
      <div className="space-y-3 rounded-lg border border-indigo-200 p-3">
        <h3 className="font-medium">AI topic and prerequisite extraction</h3>
        <p className="text-xs text-slate-500">Paste an exam outline or extracted course notes. AI suggestions are reviewed before importing. Avoid personal or confidential material.</p>
        <textarea className="w-full rounded border p-2" rows={5} maxLength={40000} placeholder="Paste full exam outline or lecture notes..." value={sourceText} onChange={e=>setSourceText(e.target.value)}/>
        <button type="button" disabled={busy||sourceText.length<30} onClick={()=>void analyzeMaterials()} className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">Analyze topics using AI</button>
        {suggestions.length>0&&<div className="space-y-2">
          <p className="text-sm font-medium">AI suggestions (not yet saved)</p>
          {suggestions.map((s,i)=><p className="text-xs" key={i}>{s.name} · difficulty {s.difficulty}/5 · exam weight {s.exam_weight}/5 · prerequisites: {s.prerequisites.join(', ')||'none'}</p>)}
          <button type="button" disabled={busy} onClick={()=>void importSuggestions()} className="rounded bg-emerald-700 px-4 py-2 text-white">Approve and import these topics</button>
          <button type="button" onClick={()=>setSuggestions([])} className="ml-3 text-sm underline">Discard</button>
        </div>}
      </div>
      <form onSubmit={addTopic} className="space-y-3 rounded-lg border p-3">
        <h3 className="font-medium">Add a study topic</h3>
        <input className="w-full rounded border p-2" required placeholder="e.g. CPU scheduling algorithms" value={name} onChange={e=>setName(e.target.value)}/>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-sm">Difficulty (1–5)<select className="block w-full rounded border p-2" value={difficulty} onChange={e=>setDifficulty(Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
          <label className="text-sm">Current mastery (1–5)<select className="block w-full rounded border p-2" value={mastery} onChange={e=>setMastery(Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
          <label className="text-sm">Exam importance (1–5)<select className="block w-full rounded border p-2" value={weight} onChange={e=>setWeight(Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
        </div>
        <label className="block text-sm">Prerequisite topics (select any)
          <select multiple className="mt-1 w-full rounded border p-2" value={prereqs.map(String)} onChange={e=>setPrereqs(Array.from(e.currentTarget.selectedOptions).map(o=>Number(o.value)))}>
            {topics.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </label>
        <button disabled={busy} className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">Add topic</button>
      </form>
      <div className="space-y-2">
        {topics.map(t=><div key={t.id} className="flex flex-wrap items-center gap-3 rounded border p-3 text-sm">
          <span className="min-w-44 flex-1 font-medium">{t.name}</span>
          <label>Mastery <select value={t.mastery} onChange={e=>void updateTopic(t,'mastery',Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
          <label>Difficulty <select value={t.difficulty} onChange={e=>void updateTopic(t,'difficulty',Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
          <label>Exam weight <select value={t.exam_weight} onChange={e=>void updateTopic(t,'exam_weight',Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}</select></label>
          <span className="text-xs text-slate-500">Prerequisites: {t.prerequisite_ids||'none'}</span>
        </div>)}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">Study start<input type="date" className="block w-full rounded border p-2" value={start} onChange={e=>setStart(e.target.value)}/></label>
        <label className="text-sm">Exam date<input type="date" className="block w-full rounded border p-2" value={exam} onChange={e=>setExam(e.target.value)}/></label>
        <label className="text-sm">Minutes available / day<input type="number" min={30} max={480} className="block w-full rounded border p-2" value={minutes} onChange={e=>setMinutes(Number(e.target.value))}/></label>
      </div>
      <button type="button" disabled={busy||topics.length===0||!exam} onClick={()=>void generate()} className="rounded bg-indigo-600 px-4 py-2 text-white disabled:opacity-50">Generate adaptive preview</button>
      {preview&&<div className="space-y-3 rounded border p-3">
        <h3 className="font-semibold">Preview ({preview.sessions.length} sessions)</h3>
        <p className="text-xs text-slate-600">{preview.note}</p>
        {preview.warnings.map((w,i)=><p key={i} className="text-sm text-amber-700">{w}</p>)}
        <div className="max-h-80 space-y-2 overflow-auto">{preview.sessions.map((s,i)=><div key={i} className="text-sm">{s.scheduled_date} · {s.title} · {s.minutes} min</div>)}</div>
        <button type="button" disabled={busy||preview.sessions.length===0} onClick={()=>void save()} className="rounded bg-emerald-700 px-4 py-2 text-white disabled:opacity-50">Approve and save sessions</button>
      </div>}
    </>}
  </section>;
}
