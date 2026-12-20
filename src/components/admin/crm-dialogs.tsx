'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {Mail,Phone,MessageCircle,GraduationCap,UserRound,CalendarClock,NotebookPen,ChevronDown,Archive,Info,CheckCircle2,AlertCircle,LoaderCircle,ArrowLeft} from 'lucide-react';
import '../../app/lead-detail.css';
import Link from 'next/link';
import {BusinessDialog} from './business-dialogs';
import SaveForm from '../lms/save-form';
import {confirmSaved} from '../lms/form-confirmation';
import {createManualLead,saveLeadDetails,saveLeadProfile,saveFollowUp,archiveLead} from '../../app/admin/enquiries/crm-actions';
import {retryNotification} from '../../app/admin/actions';
const sources=['website','brochure','webinar','demo','manual','whatsapp','phone','referral','social_media','other'];
const stages=['new','contacted','counselling','interested','payment_pending','admission_confirmed','enrolled','deferred','not_interested','lost','closed'];
type Course={slug:string;title:string};export type Lead={id:string;name:string;email:string;phone:string;course_slug:string|null;qualification:string|null;source:string;priority:string;pipeline_stage:string;status:string;local_due:string|null;updated_at:string;archived_at:string|null;message:string;campaign:string;notification_state:string|null;notification_id?:string|null};export type Note={body:string;created_at:string};
function humanLabel(value:string){return value.replaceAll('_',' ').replace(/^./,c=>c.toUpperCase())}
function waDigits(phone:string){const d=phone.replace(/[^0-9]/g,'');if(d.length===10)return '91'+d;return d.length>=7&&d.length<=15?d:''}
function RetryLeadAlert({id}:{id:string}){
 const [busy,setBusy]=useState(false),[msg,setMsg]=useState('');
 async function run(){if(busy)return;setBusy(true);setMsg('');const f=new FormData();f.set('id',id);try{await retryNotification(f);setMsg('Email accepted for sending.')}catch{setMsg('Notification not sent. Check email settings.')}finally{setBusy(false)}}
 return <div className="business-actions"><button type="button" className="aw-secondary" disabled={busy} onClick={run}>{busy?'Retrying…':'Retry email alert'}</button>{msg&&<small role="status">{msg}</small>}</div>
}
function ContactFields({lead,courses,grouped=false}:{lead?:Lead;courses:Course[];grouped?:boolean}){
 const name=<label>Full name<input name="name" required maxLength={100} defaultValue={lead?.name}/></label>;
 const email=<label>Email<input name="email" type="email" maxLength={254} defaultValue={lead?.email} readOnly={lead?.status==='enrolled'}/></label>;
 const phone=<label>Phone<input name="phone" type="tel" maxLength={16} defaultValue={lead?.phone}/></label>;
 const course=<label>Course{lead?.status==='enrolled'?<><input readOnly value={courses.find(c=>c.slug===lead.course_slug)?.title||'General enquiry'}/><input type="hidden" name="course" value={lead.course_slug||''}/></>:<select name="course" defaultValue={lead?.course_slug||''}><option value="">General enquiry</option>{courses.map(c=><option key={c.slug} value={c.slug}>{c.title}</option>)}</select>}</label>;
 const qualification=<label>Qualification<input name="qualification" maxLength={200} defaultValue={lead?.qualification||''}/></label>;
 const source=<label>Source<select name="source" defaultValue={lead?.source||'manual'}>{sources.filter(s=>lead||!['website','brochure','webinar','demo'].includes(s)).map(s=><option key={s} value={s}>{humanLabel(s)}</option>)}</select></label>;
 if(!grouped)return <>{name}{email}{phone}{course}{qualification}{source}</>;
 return <>
  <div className="sq-lead-person-fields">{name}{phone}<div className="sq-lead-wide-field">{email}{lead?.email&&lead.email.length>32&&<details className="sq-lead-full-email"><summary>Show full saved email</summary><p>{lead.email}</p></details>}</div></div>
  <div className="sq-lead-course-fields"><div className="sq-lead-section-head"><GraduationCap size={18} aria-hidden="true"/><div><h3>Course details</h3><p>Course interest and enquiry background.</p></div></div><div className="sq-lead-person-fields"><div className="sq-lead-wide-field">{course}</div>{qualification}{source}</div></div>
 </>;
}
function FollowUp({lead}:{lead?:Lead}){return <><label>Priority<select name="priority" defaultValue={lead?.priority||'normal'}>{['low','normal','high'].map(s=><option key={s} value={s}>{humanLabel(s)}</option>)}</select></label><FollowUpDate lead={lead}/><label className="sq-add-lead-note">Private note (optional)<textarea name="note" rows={3} maxLength={2000} placeholder="Record a conversation or next step"/></label></>}
export function AddLeadDialog({courses}:{courses:Course[]}){return <BusinessDialog primary label="Add lead" title="Add lead" className="sq-add-lead" description="Create an offline or referral enquiry. At least one contact method is required."><SaveForm action={createManualLead} label="Create lead" confirmation><div className="business-form-grid"><ContactFields courses={courses}/><FollowUp/></div></SaveForm></BusinessDialog>}

function FollowUpDate({lead}:{lead?:Lead}){
 const original=lead?.local_due||'',initial=original.slice(0,10),[date,setDate]=useState(initial);
 return <label>Next follow-up date <span className="sq-lead-optional">Optional · IST</span><input aria-label="Next follow-up date" type="date" value={date} onChange={e=>setDate(e.target.value)}/><input type="hidden" name="due" value={date?(date===initial&&original?original:date+'T23:59'):''}/></label>
}
function LeadNotes({notes}:{notes:Note[]}){
 return <details className="sq-lead-disclosure" open><summary><span><NotebookPen size={16}/> Follow-up history <small>{notes.length?notes.length+' recent':'None'}</small></span><ChevronDown size={16}/></summary><div className="sq-lead-note-history">{notes.length?[...notes].sort((a,b)=>Date.parse(b.created_at)-Date.parse(a.created_at)).map((n,i)=><article key={i}><time dateTime={n.created_at}>{new Date(n.created_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})} IST</time><p>{n.body}</p></article>):<p className="sq-lead-muted">No follow-up notes yet. Add a note above to record your next conversation.</p>}</div></details>
}
function LeadExtras({lead,notes,busy=false,showHistory=true}:{lead:Lead;notes:Note[];busy?:boolean;showHistory?:boolean}){
 return <div className="sq-lead-extras">{showHistory&&<LeadNotes notes={notes}/>}<details className="sq-lead-disclosure"><summary><span><Info size={16}/> Enquiry information</span><ChevronDown size={16}/></summary><div className="sq-lead-extra-body"><dl><dt>Enquiry message</dt><dd>{lead.message||'No enquiry message'}</dd><dt>Campaign</dt><dd>{lead.campaign||'Not recorded'}</dd><dt>Email notification</dt><dd>{lead.notification_state?humanLabel(lead.notification_state):'Not recorded'}</dd></dl>{!lead.archived_at&&lead.notification_id&&['pending','failed','sending'].includes(lead.notification_state||'')&&<RetryLeadAlert id={lead.notification_id}/>}</div></details><details className="sq-lead-disclosure sq-lead-archive"><summary><span><Archive size={16}/>{lead.archived_at?'Restore lead':'Archive lead'}</span><ChevronDown size={16}/></summary><div className="sq-lead-extra-body"><p>{lead.archived_at?'Return this lead to the active list.':'Move this lead out of the active list. Its history will be retained.'}</p><SaveForm disabled={busy} action={archiveLead} label={lead.archived_at?'Restore lead':'Archive lead'}><input type="hidden" name="id" value={lead.id}/><input type="hidden" name="operation" value={lead.archived_at?'restore':'archive'}/><label className="check"><input type="checkbox" required name="confirmed" value="yes"/> I confirm {lead.archived_at?'restoration':'archiving'} of this lead.</label></SaveForm></div></details></div>
}
function LeadFollowUpDialog({lead,onSaved}:{lead:Lead;onSaved:()=>void}){
 return <BusinessDialog primary closeOnSave onSaved={onSaved} label="Record follow-up" title="Record follow-up" description={"Set the next contact date (IST), priority or a private note for "+lead.name+"."} className="sq-lead-followup-dialog">
  <LeadFollowUpFields lead={lead}/>
 </BusinessDialog>;
}
function LeadFollowUpFields({lead}:{lead:Lead}){
 const [expected]=useState(lead.updated_at);
 return <SaveForm action={saveFollowUp} label="Save follow-up" confirmation={false} refreshOnSave={false}>
  <input type="hidden" name="id" value={lead.id}/>
  <input type="hidden" name="expected" value={expected}/>
  <FollowUp lead={lead}/>
 </SaveForm>;
}
export function LeadEditor({lead,courses,notes,save,backHref,latestHistoryHref}:{lead:Lead;courses:Course[];notes:Note[];save?:typeof saveLeadDetails;backHref?:string;latestHistoryHref?:string}){
 const wa=lead.phone?waDigits(lead.phone):'',formId=useId(),root=useRef<HTMLDivElement>(null),lock=useRef(false),router=useRouter();
 const hasUnsavedChanges=()=>root.current?.querySelector('form.sq-lead-form')?.getAttribute('data-changed')==='true';
 function beforeNavigation(e:React.MouseEvent<HTMLAnchorElement>){if(lock.current||(hasUnsavedChanges()&&!window.confirm('Leave without saving your changes?')))e.preventDefault()}
 useEffect(()=>{if(!backHref)return;const warn=(e:BeforeUnloadEvent)=>{if(lock.current||root.current?.querySelector('form.sq-lead-form')?.getAttribute('data-changed')==='true'){e.preventDefault();e.returnValue=true}};window.addEventListener('beforeunload',warn);return ()=>window.removeEventListener('beforeunload',warn)},[backHref]);
 const [followUpMessage,setFollowUpMessage]=useState('');
 function followUpSaved(){setFollowUpMessage('Follow-up saved.');if(latestHistoryHref)router.replace(latestHistoryHref,{scroll:false});else router.refresh()}
 const [busy,setBusy]=useState(false),[result,setResult]=useState<{ok:boolean;message:string}|null>(null);
 async function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();if(lock.current)return;const form=e.currentTarget,data=new FormData(form);if(!String(data.get('email')||'').trim()&&!String(data.get('phone')||'').trim()){setResult({ok:false,message:'Enter an email address or phone number.'});form.querySelector<HTMLInputElement>('[name=email]')?.focus();return}
 lock.current=true;setBusy(true);setResult(null);const dialog=root.current?.closest('dialog');if(dialog)dialog.dataset.saving='true';try{const r=await (save??(backHref?saveLeadProfile:saveLeadDetails))(data);setResult(r);if(r.ok){form.dataset.changed='false';const note=form.elements.namedItem('note');if(note instanceof HTMLTextAreaElement)note.value='';confirmSaved(form,r.message);router.refresh()}}catch{setResult({ok:false,message:'Unable to save your changes. Please try again.'})}finally{lock.current=false;setBusy(false);if(dialog)delete dialog.dataset.saving}}
 const canEnroll=lead.email&&['new','contacted'].includes(lead.status)&&!lead.archived_at;
 return <div ref={root} className={backHref?'sq-lead-editor sq-lead-detail':'sq-lead-editor'}>
 {backHref&&<header className="aw-heading sq-lead-page-heading"><div><h1>{lead.name}</h1><p className="sq-lead-admission-status"><span>Admission status</span><strong>{humanLabel(lead.pipeline_stage||lead.status)}</strong></p></div><div className="sq-lead-header-actions"><Link className="aw-secondary sq-lead-back" href={backHref} onClick={beforeNavigation}><ArrowLeft size={16}/> Back to Lead CRM</Link>{!lead.archived_at&&<LeadFollowUpDialog lead={lead} onSaved={followUpSaved}/>}</div></header>}
 {backHref&&<p className="sq-lead-followup-message" role="status">{followUpMessage}</p>}
 <div className="sq-lead-scroll">
 <div className={backHref?'sq-lead-page-actions':'sq-lead-summary'}>{!backHref&&<div className="sq-lead-identity"><span className="sq-lead-avatar" aria-hidden="true"><UserRound size={21}/></span><div><strong>{lead.email||lead.phone||'No contact details'}</strong><p>{lead.email&&lead.phone?lead.phone:courses.find(c=>c.slug===lead.course_slug)?.title||'General enquiry'}</p></div></div>}<div className="sq-lead-contact-actions">{lead.email&&<a className="aw-secondary" href={'mailto:'+lead.email}><Mail size={16}/> Email</a>}{lead.phone&&<a className="aw-secondary" href={'tel:'+lead.phone}><Phone size={16}/> Call</a>}{wa&&<a className="aw-secondary" href={'https://wa.me/'+wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={16}/> WhatsApp</a>}{canEnroll&&<Link className="aw-secondary" href={'/admin/learning?lead='+lead.id} onClick={beforeNavigation}><GraduationCap size={17}/> Enrol student</Link>}</div></div>
 {lead.archived_at?<><p className="sq-lead-archived"><Archive size={17}/> This lead is archived. Restore it to edit its details.</p>{backHref&&<dl className="sq-lead-archived-details"><div><dt>Email</dt><dd>{lead.email||'Not recorded'}</dd></div><div><dt>Phone</dt><dd>{lead.phone||'Not recorded'}</dd></div><div><dt>Course</dt><dd>{courses.find(c=>c.slug===lead.course_slug)?.title||'General enquiry'}</dd></div></dl>}</>:<form id={formId} className="form lms-form sq-lead-form" onSubmit={submit} onInput={e=>{e.currentTarget.dataset.changed='true';setResult(null)}} onChange={e=>{e.currentTarget.dataset.changed='true';setResult(null)}}>
 <input type="hidden" name="id" value={lead.id}/><input type="hidden" name="expected" value={lead.updated_at}/>
 <fieldset disabled={busy} className="sq-lead-fields"><div className="sq-lead-grid"><section className="sq-lead-section"><div className="sq-lead-section-head"><UserRound size={18}/><div><h3>Contact details</h3><p>Keep the lead's information up to date.</p></div></div><div className={backHref?'sq-lead-grouped-fields':'sq-lead-contact-grid'}><ContactFields lead={lead} courses={courses} grouped={!!backHref}/></div><p className="sq-lead-muted">At least one contact method is required.{lead.status==='enrolled'?' Email and course are locked after enrolment.':''}</p></section>
 <section className="sq-lead-section sq-lead-followup"><div className="sq-lead-section-head"><CalendarClock size={18}/><div><h3>{backHref?'Admission':'Admission & follow-up'}</h3><p>{backHref?'Update admission progress.':'Track progress and plan the next contact.'}</p></div></div><div className="sq-lead-follow-grid"><label>Admissions stage<select name="stage" defaultValue={lead.pipeline_stage}>{stages.filter(v=>lead.status==='enrolled'?v==='enrolled':v!=='enrolled').map(v=><option key={v} value={v}>{humanLabel(v)}</option>)}</select></label>{!backHref&&<label>Priority<select name="priority" defaultValue={lead.priority||'normal'}>{['low','normal','high'].map(v=><option value={v} key={v}>{humanLabel(v)}</option>)}</select></label>}</div>{backHref?<dl className="sq-lead-followup-summary"><div><dt>Priority</dt><dd>{humanLabel(lead.priority||'normal')}</dd></div><div><dt>Next follow-up (IST)</dt><dd>{lead.local_due?lead.local_due.replace('T',' '):'Not scheduled'}</dd></div></dl>:<><FollowUpDate lead={lead}/><label>Private note <span className="sq-lead-optional">Optional</span><textarea name="note" rows={3} maxLength={2000} placeholder="Add a note about your conversation…"/></label></>}<p className="sq-lead-muted">{canEnroll?'Use Enrol student to confirm admission.':backHref?'Use Record follow-up to update the next contact.':'Notes are visible to administrators only.'}</p></section></div></fieldset></form>}
 <LeadExtras lead={lead} notes={notes} busy={busy} showHistory={!backHref}/></div>
 {!lead.archived_at&&<div className="sq-lead-footer"><div className="sq-lead-feedback">{result?<p role={result.ok?'status':'alert'} className={result.ok?'sq-lead-success':'sq-lead-error'}>{result.ok?<CheckCircle2 size={17}/>:<AlertCircle size={17}/>}<span>{result.message}</span></p>:<p>Review your details before saving.</p>}</div><button type="submit" form={formId} className="button small" disabled={busy||!!result?.ok}>{busy&&<LoaderCircle size={16} className="sq-lead-spinner"/>}{busy?'Saving…':'Save changes'}</button></div>}</div>
}
export function LeadDialog({lead,courses,notes,label,save}:{lead:Lead;courses:Course[];notes:Note[];label?:string;save?:typeof saveLeadDetails}){
 return <BusinessDialog icon="none" label={label||lead.name} title={lead.name} description="Manage contact details, admission progress and follow-up." className="sq-lead-dialog"><LeadEditor lead={lead} courses={courses} notes={notes} save={save}/></BusinessDialog>
}
