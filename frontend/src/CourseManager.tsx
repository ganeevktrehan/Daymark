import { useState } from "react";
import type { Course } from "./types";
const API=(import.meta.env.VITE_API_URL || "http://127.0.0.1:8000");
type Props={courses:Course[];onCourseAdded:()=>Promise<void>};
type Fields={code:string;name:string;difficulty:number;color:string;start_date:string;end_date:string};
const empty:Fields={code:"",name:"",difficulty:3,color:"#6366f1",start_date:"",end_date:""};
const input="w-full rounded-lg border p-2 text-sm";
export default function CourseManager({courses,onCourseAdded}:Props){
 const [form,setForm]=useState<Fields>(empty);const [editing,setEditing]=useState<number|null>(null);
 const [error,setError]=useState("");const [busy,setBusy]=useState(false);
 function update<K extends keyof Fields>(key:K,value:Fields[K]){setForm(p=>({...p,[key]:value}));}
 function start(course:Course){setEditing(course.id);setForm({code:course.code,name:course.name,difficulty:course.difficulty,color:course.color,start_date:course.start_date||"",end_date:course.end_date||""});setError("");}
 function reset(){setEditing(null);setForm(empty);setError("");}
 async function save(e:React.FormEvent){e.preventDefault();if(form.start_date&&form.end_date&&form.end_date<form.start_date){setError("End date must be on or after start date.");return;}
 setBusy(true);setError("");try{
  const r=await fetch(editing===null?`${API}/courses`:`${API}/courses/${editing}`,{method:editing===null?"POST":"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({...form,start_date:form.start_date||null,end_date:form.end_date||null})});
  if(!r.ok){const d=await r.json().catch(()=>({}));throw Error(typeof d.detail==='string'?d.detail:'Could not save course');}
  await onCourseAdded();reset();
 }catch(err){setError(err instanceof Error?err.message:'Failed to save course');}finally{setBusy(false);}}
 return <section className="rounded-xl bg-white p-6 shadow-sm space-y-4"><h2 className="text-xl font-semibold">My Courses</h2>{error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
 <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
  <label className="text-sm">Course code<input required className={input} value={form.code} onChange={e=>update('code',e.target.value)}/></label>
  <label className="text-sm">Course name<input required className={input} value={form.name} onChange={e=>update('name',e.target.value)}/></label>
  <label className="text-sm">Start date<input type="date" className={input} value={form.start_date} onChange={e=>update('start_date',e.target.value)}/></label>
  <label className="text-sm">End date<input type="date" className={input} value={form.end_date} onChange={e=>update('end_date',e.target.value)}/></label>
  <label className="text-sm">Difficulty<select className={input} value={form.difficulty} onChange={e=>update('difficulty',Number(e.target.value))}>{[1,2,3,4,5].map(n=><option key={n} value={n}>{n}/5</option>)}</select></label>
  <label className="text-sm">Calendar colour<input type="color" className="block h-9 w-20" value={form.color} onChange={e=>update('color',e.target.value)}/></label>
  <div className="flex gap-3 sm:col-span-2"><button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm text-white disabled:opacity-50" disabled={busy}>{busy?'Saving...':editing===null?'Add Course':'Save Course'}</button>{editing!==null&&<button type="button" onClick={reset} className="rounded-lg border px-4 py-2 text-sm">Cancel</button>}</div>
 </form>
 <div className="grid gap-3 sm:grid-cols-2">{courses.map(c=><div key={c.id} className="rounded-lg border p-4" style={{borderLeft:`5px solid ${c.color}`}}><div className="flex justify-between gap-2"><div><p className="font-semibold">{c.code}</p><p className="text-sm text-slate-600">{c.name}</p></div><button type="button" onClick={()=>start(c)} className="text-sm text-indigo-600">Edit</button></div><p className="mt-2 text-xs text-slate-500">Difficulty {c.difficulty}/5 · {c.start_date||'No start'} → {c.end_date||'No end'}</p></div>)}</div>
 </section>;
}
