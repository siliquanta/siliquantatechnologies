'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {markAttendance} from '../../app/admin/learning/communication/actions';
import {useAcademicMode} from '../lms/academic-mode';
import {Status} from '../admin/ui';
type StudentRow={id:string;display_name:string;email:string;status:string|null};
const choices=[{value:'present',label:'Present'},{value:'absent',label:'Absent'},{value:'excused',label:'Excused'}] as const;
export default function QuickAttendance({batch,course,classId,roster}:{batch:string;course:string;classId:string;roster:StudentRow[]}){
 const mode=useAcademicMode(),router=useRouter(),lock=useRef(false);
 const [statuses,setStatuses]=useState<Record<string,string>>(()=>Object.fromEntries(roster.map(r=>[r.id,r.status||''])));
 const [busyId,setBusyId]=useState(''),[reason,setReason]=useState(''),[feedback,setFeedback]=useState<{ok:boolean;text:string}|null>(null);
 async function mark(enrollmentId:string,nextStatus:string){
  if(lock.current||mode==='readonly')return;
  if(mode==='override'&&reason.trim().length<10){setFeedback({ok:false,text:'Enter an emergency intervention reason (at least 10 characters) before marking attendance.'});return}
  lock.current=true;setBusyId(enrollmentId);setFeedback(null);
  const f=new FormData();f.set('batch',batch);f.set('course',course);f.set('classId',classId);f.set('enrollment',enrollmentId);f.set('status',nextStatus);
  if(mode==='override')f.set('overrideReason',reason.trim());
  try{
   const r=await markAttendance(f);
   if(r.ok){setStatuses(prev=>({...prev,[enrollmentId]:nextStatus}));setFeedback({ok:true,text:r.message});router.refresh()}
   else setFeedback({ok:false,text:r.message});
  }catch{setFeedback({ok:false,text:'Unable to save attendance. Please retry.'})}
  finally{lock.current=false;setBusyId('')}
 }
 return <div>
  {mode==='override'&&<label style={{display:'grid',gap:6,marginBottom:12,fontSize:13,fontWeight:600}}>Emergency intervention reason<textarea value={reason} onChange={e=>setReason(e.target.value)} minLength={10} maxLength={500} rows={2} placeholder="Required for admin attendance override"/></label>}
  {feedback&&<p className={feedback.ok?'lms-success':'lms-error'} role={feedback.ok?'status':'alert'} style={{margin:'0 0 10px'}}>{feedback.text}</p>}
  <div>{roster.map(r=>{const current=statuses[r.id]||'';return <div className="sq-att-row" key={r.id}><div><strong>{r.display_name||r.email}</strong><small style={{display:'block'}}>{r.email}</small></div><div className="sq-att-buttons">{mode==='readonly'?<Status value={current||'unmarked'}/>:choices.map(c=><button key={c.value} type="button" className="sq-att-btn" data-tone={c.value} aria-pressed={current===c.value} disabled={!!busyId} onClick={()=>mark(r.id,c.value)}>{busyId===r.id&&current!==c.value?'…':c.label}</button>)}</div></div>})}</div>
 </div>
}
