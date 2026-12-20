'use client';
import PortalDialog from '../lms/portal-dialog';
import TrainerCombobox from './trainer-combobox';
import {useId,useState,type KeyboardEvent} from 'react';
import SaveForm from '../lms/save-form';
import {EnrollmentForm,EnrollmentStatusForm} from './enrollment-form';
import {assignBusinessTrainer,createBusinessBatch,revokeBusinessTrainer,updateBatchLifecycle} from '../../app/admin/learning/business-actions';
export type TrainerOption={id:string;email:string;display_name:string;assigned?:boolean;linked?:boolean};
const stages=['draft','upcoming','admissions_open','ongoing','on_hold','completed','cancelled','archived'];
export const BusinessDialog=PortalDialog;
const Scope=({course,batch}:{course:string;batch:string})=><><input type="hidden" name="course" value={course}/><input type="hidden" name="batch" value={batch}/></>;
export function NewBatchDialog({course,title}:{course:string;title:string}){return <BusinessDialog primary label="New batch" title="Create new batch" description={'Create a private training batch for '+title+'. Publish website visibility separately.'}><SaveForm action={createBusinessBatch} label="Create batch"><input type="hidden" name="course" value={course}/><label>Course<input readOnly value={title}/></label><label>Batch name<input name="title" required minLength={3} maxLength={150}/></label><div className="business-form-grid"><label>Start date<input type="date" name="starts" required/></label><label>End date (optional)<input type="date" name="ends"/></label><label>Capacity (optional)<input type="number" name="capacity" min={1} max={10000}/></label><label>Operational status<select name="lifecycle">{stages.map(v=><option key={v} value={v}>{v.replaceAll('_',' ')}</option>)}</select></label></div><label>Schedule (IST)<input name="schedule" maxLength={300} placeholder="Monday–Friday, 7 PM–9 PM"/></label><label>Description<textarea name="description" maxLength={2000} rows={3}/></label></SaveForm></BusinessDialog>}
export function LifecycleDialog({course,batch,status}:{course:string;batch:string;status:string}){return <BusinessDialog icon="settings" label="Batch status" title="Update batch lifecycle" description="Operational status is separate from website visibility. Changing status does not automatically revoke course access."><SaveForm action={updateBatchLifecycle} label="Save status"><Scope course={course} batch={batch}/><input type="hidden" name="expected" value={status}/><label>Operational status<select name="lifecycle" defaultValue={status}>{stages.map(v=><option key={v} value={v}>{v.replaceAll('_',' ')}</option>)}</select></label></SaveForm></BusinessDialog>}
function ExistingTrainerForm({course,batch,trainers}:{course:string;batch:string;trainers:TrainerOption[]}){
 const [email,setEmail]=useState('');
 const eligible=!!email&&trainers.some(t=>t.email===email);
 return <SaveForm action={assignBusinessTrainer} label="Assign trainer" disabled={!eligible}>
  <Scope course={course} batch={batch}/><input type="hidden" name="mode" value="existing"/>
  <TrainerCombobox trainers={trainers} email={eligible?email:''} onSelect={setEmail}/>
  <p className="trainer-dialog-note">Only active, verified trainer accounts previously linked to the portal are listed. Invite a new trainer if needed.</p>
 </SaveForm>;
}
const trainerModes=['existing','invite'] as const;
type TrainerMode=(typeof trainerModes)[number];

function TrainerPicker({course,batch,trainers,assigned}:{course:string;batch:string;trainers:TrainerOption[];assigned:TrainerOption[]}){
 const [mode,setMode]=useState<TrainerMode>('existing');
 const id=useId();
 const tabId=(item:TrainerMode)=>id+'-'+item+'-tab';
 const panelId=(item:TrainerMode)=>id+'-'+item+'-panel';
 function handleTabKey(event:KeyboardEvent<HTMLButtonElement>,item:TrainerMode){
  let next:TrainerMode;
  switch(event.key){
   case 'Home': next='existing'; break;
   case 'End': next='invite'; break;
   case 'ArrowLeft':
   case 'ArrowRight': next=item==='existing'?'invite':'existing'; break;
   default: return;
  }
  event.preventDefault();
  setMode(next);
  event.currentTarget.ownerDocument.getElementById(tabId(next))?.focus();
 }
 return <>
  {assigned.length>0?<><h3>Assigned trainers</h3>{assigned.map(t=><div className="business-assigned" key={t.id}><div><strong>{t.display_name||t.email}</strong><small>{t.email} · {t.linked?'Account linked':'Awaiting verification'}</small></div><SaveForm action={revokeBusinessTrainer} label="Remove access"><Scope course={course} batch={batch}/><input type="hidden" name="trainer" value={t.id}/><label className="check"><input type="checkbox" required/> Confirm removal</label></SaveForm></div>)}</>:<p className="trainer-dialog-note">No trainers assigned to this batch yet.</p>}
  <div className="trainer-mode-tabs" role="tablist" aria-label="Trainer assignment method">
   {trainerModes.map(item=><button key={item} type="button" role="tab" id={tabId(item)}
    aria-controls={panelId(item)} aria-selected={mode===item} tabIndex={mode===item?0:-1}
    onClick={()=>setMode(item)} onKeyDown={event=>handleTabKey(event,item)}>
    {item==='existing'?'Existing trainer':'Invite new trainer'}
   </button>)}
  </div>
  <div role="tabpanel" id={panelId('existing')} aria-labelledby={tabId('existing')} hidden={mode!=='existing'}>
   {mode==='existing'&&<ExistingTrainerForm course={course} batch={batch} trainers={trainers}/>}
  </div>
  <div role="tabpanel" id={panelId('invite')} aria-labelledby={tabId('invite')} hidden={mode!=='invite'}>
   {mode==='invite'&&<SaveForm action={assignBusinessTrainer} label="Assign & send invitation"><Scope course={course} batch={batch}/><input type="hidden" name="mode" value="invite"/><div className="business-form-grid trainer-invite-fields"><label>Trainer name<input name="name" maxLength={150}/></label><label>Trainer email<input type="email" name="email" required maxLength={254}/></label></div><p className="trainer-dialog-note">The invitation includes batch details and a registration link. Access requires verification of the assigned email; email delivery is tracked separately.</p></SaveForm>}
  </div>
 </>;
}
export function AssignTrainerDialog({course,batch,title,trainers,assigned}:{course:string;batch:string;title:string;trainers:TrainerOption[];assigned:TrainerOption[]}){return <BusinessDialog icon="settings" label={assigned.length?'Manage trainers':'Assign trainer'} title="Assign trainer" className="trainer-assignment-dialog" description={title}><TrainerPicker course={course} batch={batch} trainers={trainers} assigned={assigned}/></BusinessDialog>}
export function EnrolDialog({course,batch,title,lead}:{course:string;batch:string;title:string;lead?:{id:string;email:string;name:string}}){return <BusinessDialog primary label="Enrol student" title="Enrol a student" description={'Grant access to '+title+' after confirming offline admission.'}><EnrollmentForm course={course} batch={batch} lead={lead}/></BusinessDialog>}
export function AccessDialog({id,course,batch,status,name}:{id:string;course:string;batch:string;status:string;name:string}){return <BusinessDialog icon="settings" label="Manage access" title={'Course access — '+name} description="Suspend, revoke or restore this enrolment. Academic and payment history are retained."><EnrollmentStatusForm id={id} course={course} batch={batch} status={status}/></BusinessDialog>}
