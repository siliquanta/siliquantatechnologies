'use client';
import {useEffect,useRef,useState} from 'react';import {useRouter} from 'next/navigation';import {bulkLeadUpdate} from '../../app/admin/enquiries/crm-actions';
export {default as ImportLeads} from './lead-import-dialog';
export function BulkLeads({archive}:{archive:boolean}){
 const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[selected,setSelected]=useState(0);const lock=useRef(false),router=useRouter();
 useEffect(()=>{
  const sync=()=>setSelected(document.querySelectorAll('input[form="crm-bulk"][name="ids"]:checked').length);
  sync();document.addEventListener('change',sync);return()=>document.removeEventListener('change',sync);
 },[]);
 const toggleAll=(checked:boolean)=>{document.querySelectorAll<HTMLInputElement>('input[form="crm-bulk"][name="ids"]').forEach(el=>{el.checked=checked});setSelected(checked?document.querySelectorAll('input[form="crm-bulk"][name="ids"]').length:0)};
 return <form id="crm-bulk" className={'sq-bulk-bar'+(selected===0&&!message?' is-hidden':'')} onSubmit={async e=>{e.preventDefault();if(lock.current)return;const data=new FormData(e.currentTarget);lock.current=true;setBusy(true);try{const r=await bulkLeadUpdate(data);setMessage(r.message);if(r.ok){toggleAll(false);router.refresh()}}catch{setMessage('Unable to update records.')}finally{lock.current=false;setBusy(false)}}}><span className="sq-bulk-count">{selected} selected</span><button type="button" className="aw-secondary" onClick={()=>toggleAll(true)}>Select page</button><button type="button" className="aw-secondary" onClick={()=>toggleAll(false)}>Clear</button><label><select name="operation" aria-label="Bulk action" required defaultValue=""><option value="" disabled>Choose action</option>{archive?<option value="restore">Restore</option>:<><option value="archive">Archive</option>{['low','normal','high'].map(p=><option key={p} value={'priority_'+p}>Set priority: {p}</option>)}</>}</select></label><label className="check"><input type="checkbox" name="confirmed" value="yes" required/> Confirm</label><button className="aw-secondary" disabled={busy||selected===0}>{busy?'Updating…':'Apply'}</button>{message&&<span role="status">{message}</span>}</form>
}
