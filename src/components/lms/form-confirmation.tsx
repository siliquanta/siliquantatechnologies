'use client';
import {useEffect,useId,useRef,useState} from 'react';
import {CheckCircle2} from 'lucide-react';
import '../../app/form-confirmation.css';
const eventName='sq-confirmation';
/** A persistent shell owns confirmations so refreshing a list cannot destroy them. */
export function confirmSaved(form:HTMLFormElement,message:string){
 form.dispatchEvent(new CustomEvent('sq-form-saved',{bubbles:true}));
 return !window.dispatchEvent(new CustomEvent(eventName,{cancelable:true,detail:{message,dialog:form.closest('dialog')}}));
}
export default function FormConfirmation(){
 const [message,setMessage]=useState(''),ref=useRef<HTMLDialogElement>(null),button=useRef<HTMLButtonElement>(null),heading=useId(),description=useId();
 useEffect(()=>{const listener=(e:Event)=>{const event=e as CustomEvent<{message:string;dialog:HTMLDialogElement|null}>;event.preventDefault();if(event.detail.dialog?.open)event.detail.dialog.close();setMessage(event.detail.message||'Your changes have been saved.');if(ref.current&&!ref.current.open)ref.current.showModal();button.current?.focus()};window.addEventListener(eventName,listener);return()=>window.removeEventListener(eventName,listener)},[]);
 return <dialog ref={ref} className="sq-form-confirmation" aria-labelledby={heading} aria-describedby={description}><div className="sq-confirmation-content"><CheckCircle2 size={52}/><h2 id={heading}>Saved successfully</h2><p id={description}>{message}</p><button ref={button} type="button" className="button small" onClick={()=>ref.current?.close()}>Done</button></div></dialog>
}
