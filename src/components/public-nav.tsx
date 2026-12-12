'use client';
import Link from 'next/link';
import Image from 'next/image';
import {usePathname,useRouter} from 'next/navigation';
import {useState,useEffect} from 'react';
import {Menu,X,ArrowUpRight} from 'lucide-react';
const links=[['Home','/'],['Courses','/courses'],['Curriculum','/curriculum'],['Admissions','/admissions'],['About','/about'],['Blogs','/blogs'],['Contact','/contact'],['Student login','/student']];
export default function PublicNav({contact}:{contact?:React.ReactNode}){const path=usePathname();const router=useRouter();const [open,setOpen]=useState(false);useEffect(()=>setOpen(false),[path]);
const prefetch=(href:string)=>{if(href!==path&&['/','/courses','/about'].includes(href))router.prefetch(href)};
useEffect(()=>{
  if(path!=='/'||!matchMedia('(hover: hover) and (pointer: fine)').matches||
    (navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData)return;
  // Give the initial hero and primary resources priority.
  const timer=setTimeout(()=>router.prefetch('/courses'),1200);
  return ()=>clearTimeout(timer);
},[path,router]);return <header className="header lms-public-header"><div className="wrap nav"><Link className="brand sq-official-brand" href="/" aria-label="Siliquanta Technologies home"><Image src="/brand/SiliQuanta_3x1_4K.png" alt="" width={174} height={58} sizes="174px" priority/></Link><button type="button" className="menu-toggle" aria-expanded={open} aria-controls="primary-nav" aria-label={open?'Close navigation':'Open navigation'} onClick={()=>setOpen(v=>!v)}>{open?<X/>:<Menu/>}</button><nav id="primary-nav" aria-label="Main navigation" className={open?'is-open':''}>{links.map(([name,href])=><Link key={href} href={href} prefetch={['/','/courses','/about'].includes(href) ? false : undefined} onPointerEnter={e=>{if(e.pointerType==='mouse')prefetch(href)}} onFocus={()=>{if(matchMedia('(hover: hover) and (pointer: fine)').matches)prefetch(href)}} aria-current={path===href||(href!=='/'&&path.startsWith(href+'/'))?'page':undefined}>{name}</Link>)}</nav>{contact&&<div className="wa-contact-slot">{contact}</div>}<Link className="button small nav-apply" href="/admissions">Apply now <ArrowUpRight size={16}/></Link></div></header>}