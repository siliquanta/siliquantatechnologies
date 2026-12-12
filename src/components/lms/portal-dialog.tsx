'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {X,Plus,Pencil} from 'lucide-react';
export default function PortalDialog({label,title,description,children,primary=false,wide=false}:{label:string;title:string;description:string;children:React.ReactNode;primary?:boolean;wide?:boolean}){
 const ref=useRef<HTMLDialogElement>(null),heading=useId(),descriptionId=useId(),trigger=useRef<HTMLButtonElement>(null),dirty=useRef(false);const [open,setOpen]=useState(false);
 useEffect(()=>{const dialog=ref.current;if(open&&dialog&&!dialog.open){dirty.current=false;dialog.showModal();dialog.scrollTop=0}},[open]);
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;const saved=()=>{dirty.current=false};dialog.addEventListener('sq-form-saved',saved);return()=>dialog.removeEventListener('sq-form-saved',saved)},[]);
 const allowClose=()=>!dirty.current||window.confirm('Discard unsaved changes?');
 return <><button ref={trigger} type="button" className={primary?'button small':'aw-secondary'} onClick={()=>setOpen(true)}>{primary?<Plus size={17}/>:<Pencil size={15}/>} {label}</button><dialog ref={ref} aria-labelledby={heading} aria-describedby={descriptionId} className={"business-dialog"+(wide?" business-dialog-wide":"")} onChange={()=>{dirty.current=true}} onCancel={e=>{if(!allowClose())e.preventDefault()}} onClose={()=>{setOpen(false);dirty.current=false;trigger.current?.focus()}}><div className="business-dialog-head"><div><h2 id={heading}>{title}</h2><p id={descriptionId}>{description}</p></div><button type="button" className="sq-icon-button" aria-label="Close dialog" onClick={()=>{if(allowClose())ref.current?.close()}}><X size={19}/></button></div>{open&&children}<div className="business-dialog-foot"><button className="aw-secondary" type="button" onClick={()=>{if(allowClose())ref.current?.close()}}>Close</button></div></dialog></>
}
