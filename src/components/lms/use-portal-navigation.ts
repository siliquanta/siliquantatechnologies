'use client';
import {useState,useTransition,type MouseEvent} from 'react';
import {useRouter} from 'next/navigation';
export function usePortalNavigation(){
 const router=useRouter(),[target,setTarget]=useState(''),[pending,startTransition]=useTransition();
 function navigate(e:MouseEvent<HTMLAnchorElement>,href:string){if(e.defaultPrevented||e.button!==0||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();if(href===window.location.pathname+window.location.search)return;setTarget(href);startTransition(()=>router.push(href))}
 return {pendingHref:pending?target:'',navigate}
}
