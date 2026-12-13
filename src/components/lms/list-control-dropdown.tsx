'use client';
import {useEffect,useLayoutEffect,useId,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
export default function ListControlDropdown({label,button,heading,search,children,disabled=false}:{label:string;button:ReactNode;heading:string;search?:string;children:(close:()=>void,query:string)=>ReactNode;disabled?:boolean}){
 const anchor=useRef<HTMLButtonElement>(null),panel=useRef<HTMLDivElement>(null),id=useId();
 const [open,setOpen]=useState(false),[query,setQuery]=useState(''),[root,setRoot]=useState<HTMLElement|null>(null),[position,setPosition]=useState<{top:number;left:number;maxHeight:number;visibility:'hidden'|'visible'}>({top:0,left:0,maxHeight:288,visibility:'hidden'});
 const close=()=>{setOpen(false);anchor.current?.focus({preventScroll:true})};
 useLayoutEffect(()=>{
 if(!open||!anchor.current||!panel.current)return;
 const place=()=>{const a=anchor.current?.getBoundingClientRect(),m=panel.current;if(!a||!m)return;const below=window.innerHeight-a.bottom-12,above=a.top-12,up=below<Math.min(288,m.scrollHeight)&&above>below;const maxHeight=Math.max(80,Math.min(288,up?above:below));const h=Math.min(m.scrollHeight,maxHeight);setPosition({top:up?Math.max(8,a.top-h-5):a.bottom+5,left:Math.max(8,Math.min(a.right-m.offsetWidth,window.innerWidth-m.offsetWidth-8)),maxHeight,visibility:'visible'})};
 place();
 const pointer=(e:PointerEvent)=>{if(!panel.current?.contains(e.target as Node)&&!anchor.current?.contains(e.target as Node))setOpen(false)};
 const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();close()}};
 const scroll=(e:Event)=>{if(!panel.current?.contains(e.target as Node))place()};
 const observer=new ResizeObserver(place);observer.observe(panel.current);observer.observe(anchor.current);
 document.addEventListener('pointerdown',pointer);document.addEventListener('keydown',key);window.addEventListener('resize',place);document.addEventListener('scroll',scroll,true);
 return()=>{observer.disconnect();document.removeEventListener('pointerdown',pointer);document.removeEventListener('keydown',key);window.removeEventListener('resize',place);document.removeEventListener('scroll',scroll,true)};
 },[open,root]);
 useEffect(()=>{if(open&&position.visibility==='visible')panel.current?.querySelector<HTMLElement>('input[type=search],button:not(:disabled),input:not(:disabled)')?.focus({preventScroll:true})},[open,position.visibility]);
 return <><button ref={anchor} type="button" className="sq-list-outline sq-list-dropdown-trigger" aria-label={label} aria-expanded={open} aria-controls={open?id:undefined} disabled={disabled} onClick={()=>{if(open){close();return}setQuery('');setRoot(anchor.current?.closest<HTMLElement>('.sq-portal')||document.body);setPosition(v=>({...v,visibility:'hidden'}));setOpen(true)}}>{button}</button>{open&&root&&createPortal(<div ref={panel} id={id} className="sq-list-dropdown-panel" role="group" aria-label={heading} style={position}><div className="sq-list-dropdown-heading">{heading}</div>{search&&<div className="sq-list-dropdown-search"><input type="search" aria-label={search} placeholder={search+'…'} value={query} onChange={e=>setQuery(e.target.value)}/></div>}<div className="sq-list-dropdown-options">{children(close,query.trim().toLowerCase())}</div></div>,root)}</>
}
