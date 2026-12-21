'use client';
import {useMemo,useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {FIELDS,LABELS,detectMapping,hasHeader,mapRows,inspectRows,parsePasted,validateImportRows,MAX_PAYLOAD_BYTES,MAX_FILE_BYTES,type Mapping,type ContactRow,type ImportStats} from '../../../lib/campaign-drafts/audience-import';
import type {Workbook} from '../../../lib/campaign-drafts/audience-workbook';
import {importMappedAudienceAction} from './actions';

export function AudienceImport({demo=false}:{demo?:boolean}){
 const router=useRouter(), input=useRef<HTMLInputElement>(null), sequence=useRef(0), lock=useRef(false), demoContacts=useRef(new Set<string>());
 const [book,setBook]=useState<Workbook|null>(null),[filename,setFilename]=useState(''),[sheet,setSheet]=useState(''),[rows,setRows]=useState<string[][]>([]),[heading,setHeading]=useState(true),[mapping,setMapping]=useState<Mapping|null>(null);
 const [paste,setPaste]=useState(''),[mode,setMode]=useState<'file'|'paste'>('file'),[source,setSource]=useState(''),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[drag,setDrag]=useState(false),[error,setError]=useState(''),[result,setResult]=useState<ImportStats|null>(null);
 const derived=useMemo(()=>{
   try{
     const data=mode==='paste'?(paste.trim()?parsePasted(paste):[]):mapping?mapRows(rows,mapping,heading):[];
     if(data.length)validateImportRows(data);
     return {data,...inspectRows(data),problem:''};
   }catch(e){return {data:[] as ContactRow[],...inspectRows([]),problem:e instanceof Error?e.message:'Invalid data.'};}
 },[mode,paste,rows,mapping,heading]);
 const width=rows.reduce((max,row)=>Math.max(max,row.length),0);
 function setData(nextRows:string[][]){const header=hasHeader(nextRows);setRows(nextRows);setHeading(header);setMapping(detectMapping(nextRows,header));}
 function reset(){setResult(null);setError('');setConsent(false);}
 async function upload(file?:File){
   if(!file||lock.current)return;const token=++sequence.current;reset();setMode('file');setBook(null);setFilename(file.name);setRows([]);setMapping(null);setBusy(true);
   try{
     if(file.size<1||file.size>MAX_FILE_BYTES)throw Error('Choose a nonempty file up to 8 MB.');
     const {openWorkbook}=await import('../../../lib/campaign-drafts/audience-workbook');
     const next=await openWorkbook(file.name,await file.arrayBuffer());
     if(token!==sequence.current)return;setBook(next);setSheet(next.names[0]);setData(next.sheet(next.names[0]));
   }catch(e){if(token===sequence.current)setError(e instanceof Error?e.message:'Could not read the workbook.');}
   finally{if(token===sequence.current)setBusy(false);}
 }
 async function selectSheet(name:string){
   reset();setSheet(name);setRows([]);setMapping(null);
   try{if(book)setData(book.sheet(name));}catch(e){setError(e instanceof Error?e.message:'Could not read this worksheet.');}
 }
 async function submit(e:React.FormEvent<HTMLFormElement>){
   e.preventDefault();if(lock.current||busy||!consent||!source.trim()||!derived.unique.length||error||derived.problem||result)return;
   lock.current=true;setBusy(true);setError('');
   const dialog=e.currentTarget.closest('dialog');if(dialog)dialog.dataset.saving='true';
   try{
     const raw=JSON.stringify(derived.data);
     if(new TextEncoder().encode(raw).length>MAX_PAYLOAD_BYTES)throw Error('Mapped records exceed 2.4 MB. Split into smaller files.');
     if(demo){
       // Fully local, dummy-only preview. No server action, database or SMTP.
       const counts={...derived.stats};for(const r of derived.unique){if(demoContacts.current.has(r.email))counts.duplicates++;else{demoContacts.current.add(r.email);counts.imported++;}}
       setResult(counts);
     }else{
       const response=await importMappedAudienceAction(raw,source,consent);
       if(!response.ok)throw Error('Import could not be completed. No campaign was started. Check the import data and storage configuration.');
       setResult(response.stats);router.refresh();
     }
     if(dialog)dialog.dispatchEvent(new CustomEvent('sq-form-saved'));
   }catch(e){setError(e instanceof Error?e.message:'Import failed.');}
   finally{lock.current=false;setBusy(false);if(dialog)delete dialog.dataset.saving;}
 }
 const stats=result??derived.stats;
 return <form className="campaign-draft-form cm-audience-import" onSubmit={submit}>
  {demo&&<p className="cm-format"><strong>Preview only.</strong> Use dummy data from the sample template or your own fictional test records. No contacts are saved to production and no emails are sent.</p>}
  <div className="cm-inline"><button type="button" className="cm-secondary" aria-pressed={mode==='file'} disabled={busy} onClick={()=>{setMode('file');reset()}}>Upload file</button><button type="button" className="cm-secondary" aria-pressed={mode==='paste'} disabled={busy} onClick={()=>{setMode('paste');reset()}}>Paste addresses</button></div>
  {mode==='file'?<>
    <div className={'cm-import-drop'+(drag?' cm-import-drag':'')} onDragOver={e=>{e.preventDefault();if(!busy)setDrag(true)}} onDragLeave={()=>setDrag(false)} onDrop={e=>{e.preventDefault();setDrag(false);if(!busy)void upload(e.dataTransfer.files[0])}}>
     <strong>Upload CSV or Excel File</strong><small>Supported formats: .csv, .xlsx, .xls · Up to 8 MB / 10,000 records</small>
     <input aria-label="Browse CSV or Excel file" ref={input} type="file" accept=".csv,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';void upload(f)}}/>
     <small>Drag and drop here, or browse for a file.</small>{filename&&<span className="cm-format">{filename}</span>}
    </div>
    {demo&&<button type="button" className="cm-secondary" disabled={busy} onClick={()=>void import('../../../lib/campaign-drafts/audience-workbook').then(m=>m.makeDemoWorkbook()).then(upload).catch(()=>setError('Demo workbook could not be loaded.'))}>Try fictional Excel workbook</button>}
    <button type="button" className="cm-secondary" disabled={busy} onClick={()=>void import('../../../lib/campaign-drafts/audience-workbook').then(m=>m.downloadAudienceTemplate()).catch(()=>setError('Template could not be downloaded.'))}>Download Excel sample template</button>
    {book&&book.names.length>1&&<label>Worksheet<select disabled={busy} value={sheet} onChange={e=>void selectSheet(e.target.value)}>{book.names.map(n=><option key={n}>{n}</option>)}</select></label>}
    {rows.length>0&&mapping&&<>
      <label className="cm-check"><input type="checkbox" checked={heading} disabled={busy} onChange={e=>{reset();setHeading(e.target.checked);setMapping(detectMapping(rows,e.target.checked))}}/> First row contains column headers</label>
      <div className="cm-import-mapping">{FIELDS.map(f=><label key={f}>{LABELS[f]}{f==='email'?' *':' (optional)'}<select value={mapping[f]} disabled={busy} onChange={e=>{reset();setMapping({...mapping,[f]:Number(e.target.value)})}}><option value={-1}>{f==='email'?'Select email column':'Do not import'}</option>{Array.from({length:width},(_,i)=><option key={i} value={i}>{heading?(rows[0][i]||'Column '+(i+1)):'Column '+(i+1)+' — '+(rows[0][i]||'')}</option>)}</select></label>)}</div>
      {mapping.email<0&&<p className="cm-form-error">Select the email address column to continue.</p>}
    </>}
  </>:<label>Opt-in email addresses<textarea rows={5} value={paste} disabled={busy} onChange={e=>{reset();setPaste(e.target.value)}} placeholder="One email per line or comma separated"/></label>}
  {(derived.data.length>0||result)&&<>
    <div className="cm-import-stats" role="status">{([['Total records',stats.total],['Valid email addresses',stats.valid],['Invalid email addresses',stats.invalid],['Duplicate records',stats.duplicates],['Successfully imported',result?stats.imported:'—'],['Suppressed / unsubscribed',result?stats.suppressed:'—']] as const).map(([label,n])=><div key={label}><small>{label}</small><strong>{typeof n==='number'?n.toLocaleString('en-IN'):n}</strong></div>)}</div>
    <p className="cm-format">{result?'Import complete. Existing records, consent and unsubscribe status preserved. No campaign was started.':'Preview of first 8 records. Invalid and repeated addresses are skipped. Existing audience matches and suppressions are checked at confirmation.'}</p>
    {!result&&<div className="cm-import-table"><table><thead><tr>{FIELDS.filter(f=>f==='email'||derived.data.some(r=>r[f])).map(f=><th key={f}>{LABELS[f]}</th>)}<th>Validation</th></tr></thead><tbody>{derived.data.slice(0,8).map((r,i)=><tr key={i}>{FIELDS.filter(f=>f==='email'||derived.data.some(x=>x[f])).map(f=><td key={f}>{r[f]||'—'}</td>)}<td>{inspectRows(derived.data.slice(0,i+1)).stats.invalid>inspectRows(derived.data.slice(0,i)).stats.invalid?'Invalid':inspectRows(derived.data.slice(0,i+1)).stats.duplicates>inspectRows(derived.data.slice(0,i)).stats.duplicates?'Duplicate':'Valid'}</td></tr>)}</tbody></table></div>}
  </>}
  <label>Consent source<input maxLength={500} required value={source} disabled={busy||!!result} onChange={e=>setSource(e.target.value)} placeholder="e.g. newsletter sign-up (date or reference)"/></label>
  <label className="cm-check"><input type="checkbox" checked={consent} disabled={busy||!!result} required onChange={e=>setConsent(e.target.checked)}/> I confirm that these contacts gave explicit marketing consent.</label>
  <p className="cm-format">Import only. This does not send or schedule emails.</p>
  {(error||derived.problem)&&<p className="cm-form-error" role="alert">{error||derived.problem}</p>}
  <div className="cm-form-footer">{result?<button type="button" className="cm-primary" onClick={()=>{reset();setRows([]);setMapping(null);setBook(null);setFilename('');setPaste('')}}>Import another file</button>:<button type="submit" className="cm-primary" disabled={busy||!derived.unique.length||!!derived.problem||!!error||!consent||!source.trim()}>{busy?'Working…':'Confirm import'}</button>}</div>
 </form>
}
