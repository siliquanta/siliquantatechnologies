'use client';
import {createContext,useContext,useRef,useState,useEffect} from 'react';
import {useRouter} from 'next/navigation';
import {executeCampaignAction,getDraftBrandingAction} from './actions';
export {AudienceImport} from './audience-import';
import {batchRecipients,groupAudienceBatches,type AudienceContact} from '../../../lib/campaign-drafts/audience-batches';
import {BRANDED_BODY,BRANDED_SUBJECT,DEFAULT_HEADER_BRANDING,EMPTY_BRANDING,MAX_IMAGE_BYTES,renderBrandedHtml,type Branding,type InlineImage} from '../../../lib/campaign-drafts/branded-template';
const PendingContext=createContext(false);
function Submit({children,disabled=false}:{children:React.ReactNode;disabled?:boolean}){const pending=useContext(PendingContext);return <div className="cm-form-footer"><button type="submit" className="cm-primary" disabled={disabled||pending}>{pending?'Working…':children}</button></div>}
export function ModalForm({children,className}:{children:React.ReactNode;className:string}){
  const router=useRouter(),lock=useRef(false),[pending,setPending]=useState(false),[error,setError]=useState('');
  return <PendingContext.Provider value={pending}><form className={className} onSubmit={async e=>{
    e.preventDefault();if(lock.current)return;lock.current=true;setPending(true);setError('');
    const form=e.currentTarget,dialog=form.closest('dialog'),data=new FormData(form,(e.nativeEvent as SubmitEvent).submitter);
    if(data.get('brandingPending')==='yes'){lock.current=false;setPending(false);return;}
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
export function CampaignComposer({draft,attachments=false,brandingEnabled=true}:{draft?:{id:string;subject:string;body:string;hasAttachment?:boolean;hasBranding?:boolean};attachments?:boolean;brandingEnabled?:boolean}){
  const [subject,setSubject]=useState(draft?.subject||''),[body,setBody]=useState(draft?.body||'');
  const [branding,setBranding]=useState<Branding|null>(null),[busy,setBusy]=useState(false),[loading,setLoading]=useState(Boolean(draft?.hasBranding)),[loadError,setLoadError]=useState(false);
  useEffect(()=>{if(!draft?.hasBranding)return;let active=true;getDraftBrandingAction(draft.id).then(r=>{if(active){if(r.ok)setBranding(r.value?{version:1,logo:null,banner:r.value.banner??r.value.logo}:null);else setLoadError(true);setLoading(false)}}).catch(()=>{if(active){setLoadError(true);setLoading(false)}});return()=>{active=false}},[draft?.id,draft?.hasBranding]);
  const load=()=>{if(!subject.trim())setSubject(BRANDED_SUBJECT);setBody(BRANDED_BODY);setBranding(DEFAULT_HEADER_BRANDING)};
  return <ModalForm className="campaign-draft-form cm-compose">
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
const batchTime=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true});
export function CampaignQueue({id,audience,enabled}:{id:string;audience:AudienceContact[];enabled:boolean}){
  const [selected,setSelected]=useState<string[]>([]),[query,setQuery]=useState(''),[batch,setBatch]=useState(''),[confirmed,setConfirmed]=useState(false);
  const batches=groupAudienceBatches(audience),visible=batchRecipients(audience,batch,query);
  const active=batches.find(b=>b.id===batch);
  const eligibleEmails=new Set(batchRecipients(audience,batch).map(a=>a.email));
  const eligibleSelected=selected.filter(email=>eligibleEmails.has(email));
  const reset=()=>setConfirmed(false);
  return <ModalForm className="campaign-draft-form cm-queue">
    <input type="hidden" name="action" value="approve"/><input type="hidden" name="id" value={id}/>{eligibleSelected.map(email=><input key={email} type="hidden" name="email" value={email}/>)}
    <label>Choose audience upload<select required name="batch" value={batch} onChange={e=>{setBatch(e.target.value);setSelected([]);setQuery('');reset()}}>
      <option value="">Choose one upload batch</option>{batches.map(b=><option key={b.id} value={b.id}>{batchTime.format(new Date(b.id))} IST · {b.count} eligible contacts</option>)}
    </select></label>
    <p>Each upload is separate. Existing contacts stay in their original upload. Choose only the batch you intend to email.</p>
    {audience.length===10000&&<p>Showing up to the latest 10,000 eligible contacts. Some older contacts may not be shown.</p>}
    {active?<><label>Find recipients in this upload<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search email"/></label>
    <div className="cm-inline"><button type="button" className="cm-secondary" onClick={()=>{setSelected(Array.from(new Set([...eligibleSelected,...visible.map(a=>a.email)])).slice(0,2400));reset()}}>Select all matching in this upload</button><button type="button" className="cm-secondary" onClick={()=>{setSelected([]);reset()}}>Clear</button><span>{eligibleSelected.length} selected / {active.count} in upload (2,400 maximum)</span></div>
    <div className="cm-audience-list">{visible.length?visible.map(a=><label className="cm-check" key={a.email}><input type="checkbox" checked={eligibleSelected.includes(a.email)} onChange={e=>{setSelected(old=>e.target.checked?old.length<2400?[...old,a.email]:old:old.filter(x=>x!==a.email));reset()}}/><span>{a.email}<small>{a.consent_source}</small></span></label>):<p>No matching opt-in contacts in this upload.</p>}</div></>:<p>Choose an upload to view or select its contacts.</p>}
    <label>Schedule (IST, optional)<input name="schedule" type="datetime-local"/></label><p>Leave blank to queue immediately. The saved draft (not unsaved edits above) will be sent. Delivery is rate limited.</p>
    <label className="cm-check"><input type="checkbox" name="confirm" value="yes" required checked={confirmed} disabled={!active||!eligibleSelected.length} onChange={e=>setConfirmed(e.target.checked)}/> I approve sending this email to the {eligibleSelected.length} selected recipients in this upload.</label>
    <Submit disabled={!enabled||!active||!eligibleSelected.length||!confirmed}>Queue campaign</Submit>{!enabled&&<p>Live delivery is disabled until configuration and scheduler are verified.</p>}
  </ModalForm>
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
