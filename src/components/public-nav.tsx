'use client';
import Link from 'next/link';
import Image from 'next/image';
import MovingBorder from './corporate-motion/moving-border';
import {usePathname} from 'next/navigation';
import {useState,useEffect} from 'react';
import {Menu,X,ArrowUpRight} from 'lucide-react';
const links=[['Home','/'],['Courses','/courses'],['Curriculum','/curriculum'],['Admissions','/admissions'],['About','/about'],['Blogs','/blogs'],['Contact','/contact'],['Student login','/student']];
export default function PublicNav(){const path=usePathname();const [open,setOpen]=useState(false);useEffect(()=>setOpen(false),[path]);return <header className="header lms-public-header"><div className="wrap nav"><Link className="brand brand-wordmark" href="/" aria-label="Siliquanta Technologies home"><Image src="/brand/siliquanta-wordmark.webp" alt="" width={194} height={47} priority/></Link><button type="button" className="menu-toggle" aria-expanded={open} aria-controls="primary-nav" aria-label={open?'Close navigation':'Open navigation'} onClick={()=>setOpen(v=>!v)}>{open?<X/>:<Menu/>}</button><nav id="primary-nav" aria-label="Main navigation" className={open?'is-open':''}>{links.map(([name,href])=><Link key={href} href={href} aria-current={path===href||(href!=='/'&&path.startsWith(href+'/'))?'page':undefined}>{name}</Link>)}</nav><Link className="button small nav-apply sq-cta-motion" href="/admissions"><MovingBorder/>Apply now <ArrowUpRight size={16}/></Link></div></header>}