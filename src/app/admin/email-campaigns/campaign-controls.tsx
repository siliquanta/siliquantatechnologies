'use client';
import {createContext,useContext,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {executeCampaignAction} from './actions';
import {parseRecipientCsv} from '../../../lib/campaign-drafts/validation';
import {BRANDED_BODY,BRANDED_SUBJECT,isBrandedBody,renderBrandedHtml} from '../../../lib/campaign-drafts/branded-template';
const PendingContext=createContext(false);
function Submit({children,disabled=false}:{children:React.ReactNode;disabled?:boolean}){const pending=useContext(PendingContext);return <div className="cm-form-footer"><button type="submit" className="cm-primary" disabled={disabled||pending}>{pending?'Working…':children}</button></div>}
export function ModalForm({children,className}:{children:React.ReactNode;className:string}){
  const router=useRouter(),lock=useRef(false),[pending,setPending]=useState(false),[error,setError]=useState('');
  return <PendingContext.Provider value={pending}><form className={className} onSubmit={async e=>{
    e.preventDefault();if(lock.current)return;lock.current=true;setPending(true);setError('');
    const form=e.currentTarget,dialog=form.closest('dialog'),data=new FormData(form,(e.nativeEvent as SubmitEvent).submitter);
    if(dialog)dialog.dataset.saving='true';
    try{
      const result=await executeCampaignAction(data);
      if(result==='failed'){setError('Action could not be completed. Check the required fields, current delivery configuration or quota, then try again.');return;}
      if(dialog){dialog.dispatchEvent(new CustomEvent('sq-form-saved'));dialog.close();}
      router.replace('/admin/email-campaigns?result='+encodeURIComponent(result),{scroll:false});router.refresh();
    }catch{setError('Unable to complete this action. Please try again.');}
    finally{lock.current=false;setPending(false);if(dialog)delete dialog.dataset.saving;}
  }}>{children}{error&&<p className="cm-form-error" role="alert">{error}</p>}</form></PendingContext.Provider>
}
function BrandedTemplateButton({load,disabled=false}:{load:()=>void;disabled?:boolean}){
  return <div className="cm-template"><button type="button" className="cm-secondary" disabled={disabled} onClick={load}>Use SiliQuanta branded template</button><small>Loads the approved logo, placement assistance banner and programme message. Changing the preset message switches back to plain text; the subject may be edited freely.</small></div>
}
function BrandedPreview({test=false}:{test?:boolean}){return <iframe className="cm-branded-preview" title="Branded email preview" sandbox="" srcDoc={renderBrandedHtml(test?{kind:'preview-test'}:{kind:'preview'})} />}
export function CampaignComposer({draft,attachments=false}:{draft?:{id:string;subject:string;body:string;hasAttachment?:boolean};attachments?:boolean}){
  const [subject,setSubject]=useState(draft?.subject||''),[body,setBody]=useState(draft?.body||'');
  const branded=isBrandedBody(body);
  const load=()=>{if(!subject.trim())setSubject(BRANDED_SUBJECT);setBody(BRANDED_BODY)};
  return <ModalForm className="campaign-draft-form cm-compose">
    <input type="hidden" name="action" value="save"/>{draft&&<input type="hidden" name="id" value={draft.id}/>}
    <div><BrandedTemplateButton load={load}/><label>Subject<input name="subject" maxLength={200} required value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Upcoming VLSI demo class"/></label>
    <label>Message<textarea name="body" rows={8} maxLength={60000} required value={body} onChange={e=>setBody(e.target.value)} placeholder="Write the email your recipients will receive."/></label>
    <p className="cm-format" role="status">{branded?'Branded HTML email · 2 inline images with text fallback':'Plain-text email'}</p>
    {attachments&&<label>Brochure PDF (optional, up to 2 MB)<input type="file" name="attachment" accept="application/pdf,.pdf"/></label>}{draft?.hasAttachment&&<label className="cm-check"><input type="checkbox" name="removeAttachment" value="yes"/> Remove existing brochure PDF</label>}
    <Submit>{draft?'Save changes':'Save draft'}</Submit></div>
    <aside className="cm-preview"><span>Email preview</span><div><small>From: SiliQuanta Technologies</small><h3>{subject||'Your subject line'}</h3>{branded?<BrandedPreview/>:<p className="campaign-draft-message">{body||'Your message will appear here.'}</p>}<small>Unsubscribe link is added automatically to campaign emails.</small></div></aside>
  </ModalForm>
}
export function AudienceImport(){
  const [value,setValue]=useState(''),[error,setError]=useState('');
  return <ModalForm className="campaign-draft-form"><input type="hidden" name="action" value="import"/><label>Opt-in email addresses<textarea name="recipients" rows={4} required value={value} onChange={e=>{setValue(e.target.value);setError('')}} placeholder="One email per line or comma separated"/></label><label>Import CSV<input type="file" accept=".csv,text/csv" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>650000){setError('CSV file is too large.');return}try{setValue(parseRecipientCsv(await f.text()).join('\n'));setError('')}catch(error){setError(error instanceof Error?error.message:'Could not read CSV.')}}}/></label>{error&&<p role="alert">{error}</p>}<label>Consent source<input name="source" maxLength={500} required placeholder="e.g. newsletter sign-up (date or reference)"/></label><label className="cm-check"><input type="checkbox" name="consent" value="yes" required/> I confirm that these contacts gave explicit marketing consent.</label><Submit disabled={!!error}>Import contacts</Submit></ModalForm>
}
export function CampaignQueue({id,audience,enabled}:{id:string;audience:{email:string;consent_source:string}[];enabled:boolean}){
  const [selected,setSelected]=useState<string[]>([]),[query,setQuery]=useState('');
  const visible=audience.filter(a=>a.email.includes(query.toLowerCase()));
  return <ModalForm className="campaign-draft-form cm-queue"><input type="hidden" name="action" value="approve"/><input type="hidden" name="id" value={id}/>{selected.map(email=><input key={email} type="hidden" name="email" value={email}/>)}<label>Find recipients<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search email"/></label><div className="cm-inline"><button type="button" className="cm-secondary" onClick={()=>setSelected(Array.from(new Set([...selected,...visible.map(a=>a.email)])))}>Select all matching</button><button type="button" className="cm-secondary" onClick={()=>setSelected([])}>Clear</button><span>{selected.length} selected</span></div><div className="cm-audience-list">{visible.length?visible.map(a=><label className="cm-check" key={a.email}><input type="checkbox" checked={selected.includes(a.email)} onChange={e=>setSelected(old=>e.target.checked?[...old,a.email]:old.filter(x=>x!==a.email))}/><span>{a.email}<small>{a.consent_source}</small></span></label>):<p>No matching opt-in contacts. Use Import audience to add contacts.</p>}</div><label>Schedule (IST, optional)<input name="schedule" type="datetime-local"/></label><p>Leave blank to queue immediately. The saved draft (not unsaved edits above) will be sent. Delivery is rate limited.</p><label className="cm-check"><input type="checkbox" name="confirm" value="yes" required/> I approve sending this email to the selected recipients.</label><Submit disabled={!enabled||!selected.length}>Queue campaign</Submit>{!enabled&&<p>Live delivery is disabled until configuration and scheduler are verified.</p>}</ModalForm>
}
export function TestComposer({enabled}:{enabled:boolean}){
  const [subject,setSubject]=useState('Siliquanta delivery check'),[body,setBody]=useState('This is a test email from SiliQuanta Technologies.');
  const branded=isBrandedBody(body);
  return <ModalForm className="campaign-draft-form"><input type="hidden" name="action" value="test"/>
    <BrandedTemplateButton load={()=>{setSubject(BRANDED_SUBJECT);setBody(BRANDED_BODY)}} disabled={!enabled}/>
    <label>Test email address<input type="email" required name="testEmail" disabled={!enabled} placeholder="you@example.com"/></label>
    <label>Subject<input name="subject" required maxLength={200} value={subject} onChange={e=>setSubject(e.target.value)} disabled={!enabled}/></label>
    <label>Message<textarea name="body" rows={3} required maxLength={60000} value={body} onChange={e=>setBody(e.target.value)} disabled={!enabled}/></label>
    <p className="cm-format" role="status">{branded?'Branded HTML test · 2 inline images':'Plain-text test email'}</p>
    {branded&&<BrandedPreview test/>}
    <label>Brochure PDF (optional, up to 2 MB)<input name="attachment" type="file" accept="application/pdf,.pdf" disabled={!enabled}/></label>
    <label className="cm-check"><input type="checkbox" name="confirmTest" value="yes" required disabled={!enabled}/> I control this inbox or have permission to send a test.</label>
    <Submit disabled={!enabled}>Send test email</Submit>{!enabled&&<p>Test delivery requires a configured SMTP mailbox and campaign database.</p>}
  </ModalForm>
}
