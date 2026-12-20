'use client';

import {useEffect,useRef,useState} from 'react';
import {ChevronDown} from 'lucide-react';
import {ActionForm} from './action-form';
import type {Course} from '../../lib/catalog';
import {saveCourse} from '../../app/admin/catalog/actions';

export default function CourseEditor({course}:{course?:Course}){
 const initial=course||{slug:'',title:'',summary:'',duration:null,eligibility:null,modules:[['','']]};
 const [title,setTitle]=useState(initial.title);
 const [slug,setSlug]=useState(initial.slug);
 const [custom,setCustom]=useState(!!course);
 const [modules,setModules]=useState(()=>initial.modules.map(([title,detail],id)=>({id,title,detail})));
 const next=useRef(initial.modules.length);
 const body=useRef<HTMLDivElement>(null);
 const [focusId,setFocusId]=useState<number|null>(null);
 const markDirty=()=>body.current?.closest('dialog')?.dispatchEvent(new Event('sq-form-draft-changed'));
 useEffect(()=>{
  if(focusId===null)return;
  const row=body.current?.querySelector<HTMLDetailsElement>('[data-module-id="'+focusId+'"]');
  if(row){row.open=true;row.querySelector<HTMLInputElement>('input[name="moduleTitle"]')?.focus()}
  setFocusId(null);
 },[focusId]);
 function updateModule(id:number,field:'title'|'detail',value:string){
  setModules(old=>old.map(item=>item.id===id?{...item,[field]:value}:item));
 }

 return <ActionForm action={saveCourse} label={course?'Save course':'Create course'} disableAfterSave={!course} showCancel className="form aw-form sq-course-editor-form">
  <div className="sq-course-editor-body" ref={body} onInvalidCapture={event=>{
   // Keep native validation and focus working when a required field is in a closed module.
   const row=(event.target as HTMLElement).closest('details');
   if(row)row.open=true;
  }}>
   <input type="hidden" name="operation" value={course?'edit':'create'}/>
   <fieldset className="sq-course-editor-section">
    <legend>Course information</legend>
    <div className="sq-course-editor-fields">
     <label>Course title<input name="title" required minLength={3} value={title} onChange={e=>{
      setTitle(e.target.value);
      if(!custom)setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,100).replace(/-$/,''));
     }} maxLength={150}/></label>
     <label>Duration<input name="duration" defaultValue={initial.duration||''} maxLength={100}/></label>
    </div>
    {course?<input type="hidden" name="slug" value={initial.slug}/>:<label>Website URL name<input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" maxLength={100} value={slug} onChange={e=>{setCustom(true);setSlug(e.target.value)}}/><small>/courses/{slug||'course-name'}</small></label>}
    <label>Overview<textarea name="summary" rows={3} required minLength={10} defaultValue={initial.summary} maxLength={3000}/></label>
   </fieldset>
   <fieldset className="sq-course-editor-section">
    <legend>Eligibility</legend>
    <label>Eligibility<textarea name="eligibility" rows={3} defaultValue={initial.eligibility||''} maxLength={3000}/></label>
   </fieldset>
   <fieldset className="sq-course-editor-section">
    <legend>Curriculum</legend>
    <p className="sq-course-editor-help">{modules.length} of 40 modules. Open a module to edit its title and topics.</p>
    {modules.map((m,i)=><details className="sq-course-editor-module" key={m.id} data-module-id={m.id}>
     <summary><span>Module {i+1}: {m.title.trim()||'Untitled'}</span><ChevronDown size={16} aria-hidden="true"/></summary>
     <fieldset className="sq-course-editor-module-fields">
      <legend className="sq-course-editor-visually-hidden">Module {i+1}</legend>
      <label>Title<input name="moduleTitle" required maxLength={200} value={m.title} onChange={e=>updateModule(m.id,'title',e.target.value)}/></label>
      <label>Topics<textarea name="moduleDetail" rows={4} required maxLength={12000} value={m.detail} onChange={e=>updateModule(m.id,'detail',e.target.value)}/></label>
      <div className="sq-course-editor-module-actions">
       <button type="button" className="aw-secondary" disabled={i===0} onClick={()=>{markDirty();setModules(old=>{const copy=[...old];[copy[i-1],copy[i]]=[copy[i],copy[i-1]];return copy})}}>Move up</button>
       <button type="button" className="aw-secondary" disabled={modules.length<=1} onClick={()=>{markDirty();setModules(old=>old.filter(x=>x.id!==m.id))}}>Remove module</button>
      </div>
     </fieldset>
    </details>)}
    <button type="button" className="aw-secondary sq-course-editor-add-module" disabled={modules.length>=40} onClick={()=>{
     const id=next.current++;markDirty();setModules(old=>[...old,{id,title:'',detail:''}]);setFocusId(id);
    }}>+ Add module</button>
   </fieldset>
  </div>
 </ActionForm>;
}
