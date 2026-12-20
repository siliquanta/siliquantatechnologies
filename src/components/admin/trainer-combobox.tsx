'use client';
import {useEffect,useId,useRef,useState,type KeyboardEvent} from 'react';
import {ChevronDown} from 'lucide-react';
import {filterTrainers,nextTrainerOption,type TrainerSearchOption} from '../../lib/trainer-directory-search';
import '../../app/trainer-combobox.css';

export default function TrainerCombobox({trainers,email,onSelect}:{trainers:TrainerSearchOption[];email:string;onSelect:(address:string)=>void}){
 const id=useId(),listId=id+'-options',statusId=id+'-status';
 const [query,setQuery]=useState(''),[open,setOpen]=useState(false),[active,setActive]=useState(-1);
 const input=useRef<HTMLInputElement>(null);
 const selected=trainers.find(t=>t.email===email);
 const results=filterTrainers(trainers,query);
 const activeId=open&&results[active]?listId+'-'+active:undefined;
 const selectedLabel=selected?(selected.display_name?selected.display_name+' · ':'')+selected.email:'';
 function choose(option:TrainerSearchOption){
  onSelect(option.email);setQuery('');setOpen(false);setActive(-1);
 }
 function keyDown(e:KeyboardEvent<HTMLInputElement>){
  if(e.nativeEvent.isComposing)return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
   e.preventDefault();setOpen(true);
   setActive(i=>nextTrainerOption(open?i:-1,results.length,e.key==='ArrowDown'?1:-1));
  }else if(e.key==='Escape'&&open){
   e.preventDefault();e.stopPropagation();setOpen(false);setActive(-1);
  }else if(e.key==='Enter'&&open){
   e.preventDefault();
   const match=results[active]??(results.length===1?results[0]:undefined);
   if(match)choose(match);
  }
 }
 useEffect(()=>{if(activeId)document.getElementById(activeId)?.scrollIntoView({block:'nearest'})},[activeId]);
 const status=!trainers.length?'No eligible registered trainers.':!results.length?'No trainers match that name or email.':results.length+(results.length===1?' trainer found.':' trainers found.');
 return <div className="sq-trainer-combo">
  <label htmlFor={id}>Trainer</label>
  <div className="sq-trainer-combo-input">
   <input ref={input} id={id} role="combobox" aria-autocomplete="list" aria-expanded={open&&results.length>0} aria-controls={listId} aria-activedescendant={activeId} aria-describedby={statusId}
    type="text" autoComplete="off" spellCheck={false} inputMode="search" data-ignore-dirty="true" placeholder="Search name or email"
    value={selected?selectedLabel:query}
    onFocus={()=>setOpen(true)} onClick={()=>setOpen(true)} onBlur={()=>{setOpen(false);setActive(-1)}} onKeyDown={keyDown}
    onChange={e=>{onSelect('');setQuery(e.currentTarget.value);setOpen(true);setActive(-1)}}/>
   <button type="button" tabIndex={-1} aria-label={open?'Hide trainer options':'Show trainer options'} className="sq-trainer-combo-toggle"
    onMouseDown={e=>e.preventDefault()} onClick={()=>{if(open){setOpen(false);setActive(-1)}else{input.current?.focus();setOpen(true)}}}><ChevronDown size={17} aria-hidden="true"/></button>
  </div>
  <ul id={listId} role="listbox" aria-label="Eligible trainers" hidden={!open||!results.length}>
   {open&&results.map((trainer,index)=><li key={trainer.id} id={listId+'-'+index} role="option" aria-selected={active>=0?active===index:selected?.id===trainer.id}
    onMouseDown={e=>e.preventDefault()} onClick={()=>choose(trainer)}><strong>{trainer.display_name||trainer.email}</strong>{trainer.display_name&&<small>{trainer.email}</small>}</li>)}
  </ul>
  <p id={statusId} role="status" className={!results.length?'sq-trainer-combo-empty':'sq-trainer-combo-count'}>{open||!trainers.length?status:''}</p>
  <input type="hidden" name="email" value={selected?.email||''}/>
 </div>;
}
