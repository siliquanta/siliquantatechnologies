'use client';
import {useCallback,useEffect,useId,useRef,useState} from 'react';
import {X,Plus,Pencil,Eye,Upload,SlidersHorizontal,Archive} from 'lucide-react';
export type DialogIcon='plus'|'pencil'|'eye'|'upload'|'settings'|'archive'|'none';
function TriggerIcon({icon}:{icon:DialogIcon}){
 if(icon==='none')return null;
 if(icon==='plus')return <Plus size={16} aria-hidden="true"/>;
 if(icon==='eye')return <Eye size={15} aria-hidden="true"/>;
 if(icon==='upload')return <Upload size={15} aria-hidden="true"/>;
 if(icon==='archive')return <Archive size={16} aria-hidden="true"/>;
 if(icon==='settings')return <SlidersHorizontal size={15} aria-hidden="true"/>;
 return <Pencil size={15} aria-hidden="true"/>;
}
export default function PortalDialog({label,title,description,children,primary=false,wide=false,icon,className='',closeOnSave=false,onSaved}:{label:string;title:string;description:string;children:React.ReactNode;primary?:boolean;wide?:boolean;icon?:DialogIcon;className?:string;closeOnSave?:boolean;onSaved?:()=>void}){
 const ref=useRef<HTMLDialogElement>(null),heading=useId(),descriptionId=useId(),trigger=useRef<HTMLButtonElement>(null),dirty=useRef(false);const [open,setOpen]=useState(false);
 const resolvedIcon:DialogIcon=icon??(primary?'plus':'pencil');
 useEffect(()=>{const dialog=ref.current;if(open&&dialog&&!dialog.open){dirty.current=false;dialog.showModal();dialog.scrollTop=0}},[open]);
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;const saved=()=>{dirty.current=false;if(closeOnSave&&dialog.open)dialog.close();onSaved?.()};dialog.addEventListener('sq-form-saved',saved);return()=>dialog.removeEventListener('sq-form-saved',saved)},[closeOnSave,onSaved]);
 const allowClose=useCallback(()=>ref.current?.dataset.saving!=='true'&&(!dirty.current||window.confirm('Discard unsaved changes?')),[]);
 useEffect(()=>{
  const dialog=ref.current;if(!dialog)return;
  const markDirty=()=>{dirty.current=true};
  const requestClose=()=>{if(dialog.open&&allowClose())dialog.close()};
  dialog.addEventListener('sq-form-draft-changed',markDirty);
  dialog.addEventListener('sq-dialog-request-close',requestClose);
  return()=>{dialog.removeEventListener('sq-form-draft-changed',markDirty);dialog.removeEventListener('sq-dialog-request-close',requestClose)};
 },[allowClose]);
 return <><button ref={trigger} type="button" className={(primary?'button small':'aw-secondary')+(resolvedIcon==='archive'?' sq-archive-trigger':'')} onClick={()=>setOpen(true)}><TriggerIcon icon={resolvedIcon}/> {label}</button><dialog ref={ref} aria-labelledby={heading} aria-describedby={descriptionId} className={"business-dialog"+(wide?" business-dialog-wide":"")+(className?" "+className:"")} onChange={e=>{if((e.target as HTMLElement)?.dataset?.ignoreDirty!=='true')dirty.current=true}} onCancel={e=>{if(!allowClose())e.preventDefault()}} onClose={()=>{setOpen(false);dirty.current=false;trigger.current?.focus()}}><div className="business-dialog-head"><div><h2 id={heading}>{title}</h2><p id={descriptionId}>{description}</p></div><button type="button" className="sq-icon-button" aria-label="Close dialog" onClick={()=>{if(allowClose())ref.current?.close()}}><X size={19}/></button></div>{open&&children}</dialog></>
}
