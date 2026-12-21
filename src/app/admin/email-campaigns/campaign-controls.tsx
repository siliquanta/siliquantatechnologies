'use client';
import {createContext,useContext,useRef,useState,useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {executeCampaignAction,getDraftBrandingAction} from './actions';
import {parseRecipientCsv} from '../../../lib/campaign-drafts/validation';
import {BRANDED_BODY,BRANDED_SUBJECT,DEFAULT_HEADER_BRANDING,EMPTY_BRANDING,MAX_IMAGE_BYTES,renderBrandedHtml,type Branding,type InlineImage} from '../../../lib/campaign-drafts/branded-template';
const PendingContext=createContext(false);
function Submit({children,disabled=false}:{children:React.ReactNode;disabled?:boolean}){const pending=useContext(PendingContext);return <div className="cm-form-footer"><button type="submit" className="cm-primary" disabled={disabled||pending}>{pending?'Working…':children}</button></div>}
export function ModalForm({children,className,demoOnly=false}:{children:React.ReactNode;className:string;demoOnly?:boolean}){
  const router=useRouter(),lock=useRef(false),[pending,setPending]=useState(false),[error,setError]=useState(''),[demoSaved,setDemoSaved]=useState(false);
  return <PendingContext.Provider value={pending}><form className={className} onSubmit={async e=>{
    e.preventDefault();if(lock.current)return;lock.current=true;setPending(true);setError('');
    const form=e.currentTarget,dialog=form.closest('dialog'),data=new FormData(form,(e.nativeEvent as SubmitEvent).submitter);
    if(data.get('brandingPending')==='yes'){lock.current=false;setPending(false);return;}
    if(demoOnly){setDemoSaved(true);lock.current=false;setPending(false);return;}
    if(dialog)dialog.dataset.saving='true';
    try{
      const result=await executeCampaignAction(data);
      if(result==='failed'){setError('Action could not be completed. Check the required fields, current delivery configuration or quota, then try again.');return;}
      if(dialog){dialog.dispatchEvent(new CustomEvent('sq-form-saved'));dialog.close();}
      router.replace('/admin/email-campaigns?result='+encodeURIComponent(result),{scroll:false});router.refresh();
    }catch{setError('Unable to complete this action. Please try again.');}
    finally{lock.current=false;setPending(false);if(dialog)delete dialog.dataset.saving;}
  }}>{children}{demoSaved&&<p role="status" className="cm-feedback">Demo draft checked locally. No data saved to the website and no email sent.</p>}{error&&<p className="cm-form-error" role="alert">{error}</p>}</form></PendingContext.Provider>
}
async function optimizeImage(file:File):Promise<string>{
  if(file.size>8*1024*1024||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('Choose a PNG, JPG or WebP image up to 8 MB.');
  const bitmap=await createImageBitmap(file);
  try{
    if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>20_000_000)throw Error('Image dimensions are too large.');
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Image processing is unavailable.');
    let scale=Math.min(1,1400/Math.max(bitmap.width,bitmap.height));
    for(let i=0;i<9;i++){
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const png=canvas.toDataURL('image/png').split(',')[1];
      if(png.length*3/4<=MAX_IMAGE_BYTES*0.9)return png;
      scale*=0.75;
    }
    throw Error('Unable to optimize this image. Choose a simpler or smaller file.');
  }finally{bitmap.close()}
}
function BrandingEditor({value,onChange,load,enabled,busy,onBusy}:{value:Branding|null;onChange:(v:Branding|null)=>void;load:()=>void;enabled:boolean;busy:boolean;onBusy:(b:boolean)=>void}){
  const [error,setError]=useState('');
  if(!enabled)return <p className="cm-format">HTML templates require the campaign database.</p>;
  const header=value?.banner??value?.logo??null;
  function setHeader(image:InlineImage|null){if(value)onChange({version:1,logo:null,banner:image});}
  return <div className="cm-template">
    <label>Message format<select value={value?'html':'text'} disabled={busy} onChange={e=>{setError('');onChange(e.target.value==='html'?EMPTY_BRANDING:null)}}><option value="text">Plain text</option><option value="html">HTML + optional image</option></select></label>
    <button type="button" className="cm-secondary" onClick={load} disabled={busy}>Load SiliQuanta template</button>
    <small>Edit your message freely. Upload one optional header image, including any logo or banner design you choose.</small>
    {value&&<div className="cm-image-field">
      <strong>Header image (optional)</strong>
      {header&&<img src={'data:image/png;base64,'+header.png} alt={header.alt} style={{maxWidth:'100%',maxHeight:160,objectFit:'contain'}}/>}
      <label>{header?'Replace':'Upload'} header image<input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} onChange={async e=>{
        const input=e.currentTarget,file=input.files?.[0];input.value='';if(!file)return;
        setError('');onBusy(true);
        try{const png=await optimizeImage(file);setHeader({png,alt:'Campaign header image'});}
        catch(err){setError(err instanceof Error?err.message:'Could not open the image.');}
        finally{onBusy(false);}
      }}/></label>
      {header&&<label>Alternative text<input maxLength={400} required value={header.alt} disabled={busy} onChange={e=>setHeader({png:header.png,alt:e.target.value.replace(/[\u0000-\u001f\u007f]/g,' ')})}/></label>}
      <div className="cm-inline"><button type="button" className="cm-secondary" onClick={()=>setHeader(DEFAULT_HEADER_BRANDING.banner)} disabled={busy}>Use official header</button>{header&&<button type="button" className="cm-secondary" disabled={busy} onClick={()=>setHeader(null)}>Remove image</button>}</div>
    </div>}
    {busy&&<p role="status">Optimizing image…</p>}
    {error&&<p role="alert" className="cm-form-error">{error}</p>}
    {value&&<small>PNG, JPG or WebP up to 8 MB; the image is proportionally optimized for email.</small>}
  </div>
}
function BrandedPreview({body,branding,test=false}:{body:string;branding:Branding;test?:boolean}){
  // An incomplete alternative-text field is allowed while editing, but not on submission.
  const safe:Branding={...branding,logo:branding.logo?{...branding.logo,alt:branding.logo.alt.trim()||'Company logo'}:null,banner:branding.banner?{...branding.banner,alt:branding.banner.alt.trim()||'Campaign banner'}:null};
  return <iframe className="cm-branded-preview" title="Branded email preview" sandbox="" srcDoc={renderBrandedHtml(test?{kind:'preview-test'}:{kind:'preview'},body,safe)}/>
}
export function CampaignComposer({draft,attachments=false,brandingEnabled=true,demoOnly=false}:{draft?:{id:string;subject:string;body:string;hasAttachment?:boolean;hasBranding?:boolean};attachments?:boolean;brandingEnabled?:boolean;demoOnly?:boolean}){
  const [subject,setSubject]=useState(draft?.subject||(demoOnly?BRANDED_SUBJECT:'')),[body,setBody]=useState(draft?.body||(demoOnly?BRANDED_BODY:''));
  const [branding,setBranding]=useState<Branding|null>(demoOnly?DEFAULT_HEADER_BRANDING:null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(Boolean(draft?.hasBranding)),[loadError,setLoadError]=useState(false);
  useEffect(()=>{if(!draft?.hasBranding)return;let active=true;getDraftBrandingAction(draft.id).then(r=>{if(active){if(r.ok)setBranding(r.value?{version:1,logo:null,banner:r.value.banner??r.value.logo}:null);else setLoadError(true);setLoading(false)}}).catch(()=>{if(active){setLoadError(true);setLoading(false)}});return()=>{active=false}},[draft?.id,draft?.hasBranding]);
  const load=()=>{if(!subject.trim())setSubject(BRANDED_SUBJECT);setBody(BRANDED_BODY);setBranding(DEFAULT_HEADER_BRANDING)};
  return <ModalForm className="campaign-draft-form cm-compose" demoOnly={demoOnly}>
    <input type="hidden" name="action" value="save"/>{draft&&<input type="hidden" name="id" value={draft.id}/>}
    <input type="hidden" name="branding" value={branding?JSON.stringify(branding):''}/><input type="hidden" name="brandingPending" value={busy||loading||loadError?'yes':'no'}/>
    <div>{loading?<p role="status">Loading saved images…</p>:loadError?<p role="alert">Saved images could not be loaded. Reopen the draft before saving.</p>:<BrandingEditor value={branding} onChange={setBranding} load={load} enabled={brandingEnabled} busy={busy} onBusy={setBusy}/>}
    <label>Subject<input name="subject" maxLength={200} required value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Upcoming VLSI demo class"/></label>
    <label>Message<textarea name="body" rows={8} maxLength={60000} required value={body} onChange={e=>setBody(e.target.value)} placeholder="Write the email your recipients will receive."/></label>
    <p className="cm-format" role="status">{branding?'HTML email · editable message and optional inline image':'Plain-text email'}</p>
    {attachments&&<label>Brochure PDF (optional, up to 2 MB)<input type="file" name="attachment" accept="application/pdf,.pdf"/></label>}{draft?.hasAttachment&&<label className="cm-check"><input type="checkbox" name="removeAttachment" value="yes"/> Remove existing brochure PDF</label>}
    <Submit disabled={busy||loading||loadError}>{draft?'Save changes':'Save draft'}</Submit></div>
    <aside className="cm-preview"><span>Email preview</span><div><small>From: SiliQuanta Technologies</small><h3>{subject||'Your subject line'}</h3>{branding?<BrandedPreview body={body} branding={branding}/>:<p className="campaign-draft-message">{body||'Your message will appear here.'}</p>}<small>Unsubscribe link is added automatically to campaign emails.</small></div></aside>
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
  const [branding,setBranding]=useState<Branding|null>(null),[busy,setBusy]=useState(false);
  return <ModalForm className="campaign-draft-form"><input type="hidden" name="action" value="test"/><input type="hidden" name="branding" value={branding?JSON.stringify(branding):''}/><input type="hidden" name="brandingPending" value={busy?'yes':'no'}/>
    <BrandingEditor value={branding} onChange={setBranding} load={()=>{setSubject(BRANDED_SUBJECT);setBody(BRANDED_BODY);setBranding(DEFAULT_HEADER_BRANDING)}} enabled={enabled} busy={busy} onBusy={setBusy}/>
    <label>Test email address<input type="email" required name="testEmail" disabled={!enabled} placeholder="you@example.com"/></label>
    <label>Subject<input name="subject" required maxLength={200} value={subject} onChange={e=>setSubject(e.target.value)} disabled={!enabled}/></label>
    <label>Message<textarea name="body" rows={3} required maxLength={60000} value={body} onChange={e=>setBody(e.target.value)} disabled={!enabled}/></label>
    <p className="cm-format" role="status">{branding?'HTML test · optional inline image':'Plain-text test email'}</p>
    {branding&&<BrandedPreview body={body} branding={branding} test/>}
    <label>Brochure PDF (optional, up to 2 MB)<input name="attachment" type="file" accept="application/pdf,.pdf" disabled={!enabled}/></label>
    <label className="cm-check"><input type="checkbox" name="confirmTest" value="yes" required disabled={!enabled}/> I control this inbox or have permission to send a test.</label>
    <Submit disabled={!enabled||busy}>Send test email</Submit>{!enabled&&<p>Test delivery requires a configured SMTP mailbox and campaign database.</p>}
  </ModalForm>
}
