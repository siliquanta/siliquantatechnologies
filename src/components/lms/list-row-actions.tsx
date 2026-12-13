'use client';
import {useEffect,useLayoutEffect,useId,useRef,useState,type ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {MoreVertical} from 'lucide-react';
/** Anchored outside the table scroller, so actions do not get clipped at the bottom or right edge. */
export default function ListRowActions({name,children}:{name:string;children:ReactNode}){
 const anchor=useRef<HTMLButtonElement>(null),menu=useRef<HTMLDivElement>(null),id=useId();
 const [open,setOpen]=useState(false),[root,setRoot]=useState<HTMLElement|null>(null),[position,setPosition]=useState({top:0,left:0});
 const close=()=>{setOpen(false);anchor.current?.focus()};
 const hasDialog=()=>!!menu.current?.querySelector('dialog[open]');
 useLayoutEffect(()=>{if(!open||!anchor.current||!menu.current)return;const a=anchor.current.getBoundingClientRect(),m=menu.current.getBoundingClientRect();setPosition({top:a.bottom+5+m.height>window.innerHeight?Math.max(8,a.top-m.height-5):a.bottom+5,left:Math.max(8,Math.min(a.right-m.width,window.innerWidth-m.width-8))});menu.current.querySelector<HTMLElement>('a,button,input,summary')?.focus()},[open,root]);
 useEffect(()=>{if(!open)return;const pointer=(e:PointerEvent)=>{if(!hasDialog()&&!menu.current?.contains(e.target as Node)&&!anchor.current?.contains(e.target as Node))setOpen(false)};const keys=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!hasDialog()){e.preventDefault();close()}};const scroll=()=>{if(!hasDialog())setOpen(false)};document.addEventListener('pointerdown',pointer);document.addEventListener('keydown',keys);window.addEventListener('resize',scroll);document.addEventListener('scroll',scroll,true);return()=>{document.removeEventListener('pointerdown',pointer);document.removeEventListener('keydown',keys);window.removeEventListener('resize',scroll);document.removeEventListener('scroll',scroll,true)}},[open]);
 if(children==null||children===false)return <span aria-label="No actions available">—</span>;
 return <><button ref={anchor} type="button" className="sq-list-row-trigger" aria-label={'Actions for '+name} aria-expanded={open} aria-controls={open?id:undefined} title="Actions" onClick={()=>{if(open){close();return}setRoot(anchor.current?.closest<HTMLElement>('.sq-portal')||document.body);setOpen(true)}}><MoreVertical size={19}/></button>{open&&root&&createPortal(<div ref={menu} id={id} className="sq-list-action-menu" role="group" aria-label={'Actions for '+name} style={position} onClick={e=>{const link=(e.target as HTMLElement).closest('a');if(link&&!hasDialog()&&link.target!=='_blank')setOpen(false)}}>{children}</div>,root)}</>
}
