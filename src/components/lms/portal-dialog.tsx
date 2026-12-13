'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {X,Plus,Pencil,Eye,Upload,SlidersHorizontal} from 'lucide-react';
export type DialogIcon='plus'|'pencil'|'eye'|'upload'|'settings'|'none';
function TriggerIcon({icon}:{icon:DialogIcon}){
 if(icon==='none')return null;
 if(icon==='plus')return <Plus size={16} aria-hidden="true"/>;
 if(icon==='eye')return <Eye size={15} aria-hidden="true"/>;
 if(icon==='upload')return <Upload size={15} aria-hidden="true"/>;
 if(icon==='settings')return <SlidersHorizontal size={15} aria-hidden="true"/>;
 return <Pencil size={15} aria-hidden="true"/>;
}
export default function PortalDialog({label,title,description,children,primary=false,wide=false,icon,className=''}:{label:string;title:string;description:string;children:React.ReactNode;primary?:boolean;wide?:boolean;icon?:DialogIcon;className?:string}){
 const ref=useRef<HTMLDialogElement>(null),heading=useId(),descriptionId=useId(),trigger=useRef<HTMLButtonElement>(null),dirty=useRef(false);const [open,setOpen]=useState(false);
 const resolvedIcon:DialogIcon=icon??(primary?'plus':'pencil');
 useEffect(()=>{const dialog=ref.current;if(open&&dialog&&!dialog.open){dirty.current=false;dialog.showModal();dialog.scrollTop=0}},[open]);
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;const saved=()=>{dirty.current=false};dialog.addEventListener('sq-form-saved',saved);return()=>dialog.removeEventListener('sq-form-saved',saved)},[]);
 const allowClose=()=>ref.current?.dataset.saving!=='true'&&(!dirty.current||window.confirm('Discard unsaved changes?'));
 return <><button ref={trigger} type="button" className={primary?'button small':'aw-secondary'} onClick={()=>setOpen(true)}><TriggerIcon icon={resolvedIcon}/> {label}</button><dialog ref={ref} aria-labelledby={heading} aria-describedby={descriptionId} className={"business-dialog"+(wide?" business-dialog-wide":"")+(className?" "+className:"")} onChange={e=>{if((e.target as HTMLElement)?.dataset?.ignoreDirty!=='true')dirty.current=true}} onCancel={e=>{if(!allowClose())e.preventDefault()}} onClose={()=>{setOpen(false);dirty.current=false;trigger.current?.focus()}}><div className="business-dialog-head"><div><h2 id={heading}>{title}</h2><p id={descriptionId}>{description}</p></div><button type="button" className="sq-icon-button" aria-label="Close dialog" onClick={()=>{if(allowClose())ref.current?.close()}}><X size={19}/></button></div>{open&&children}</dialog></>
}
