'use client';
import {useState} from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {useSearchParams,useRouter} from 'next/navigation';
import {UserButton} from '@clerk/nextjs';
import {LayoutDashboard,Layers,CalendarDays,ListTree,Video,PlayCircle,FolderOpen,Monitor,ClipboardList,ClipboardCheck,FileCheck,ChartNoAxesCombined,CalendarCheck,Megaphone,MessageCircle,Bell,Menu,X,ChevronRight,ShieldCheck,ExternalLink} from 'lucide-react';
import {trainerGroups,trainerHref} from '../../lib/trainer-navigation';
import {ThemeToggle} from '../lms/portal-theme';
import SwitchAccount from '../lms/switch-account';
import LinkPending from '../lms/link-pending';
const icons={dashboard:LayoutDashboard,batches:Layers,calendar:CalendarDays,curriculum:ListTree,classes:Video,recordings:PlayCircle,materials:FolderOpen,labs:Monitor,assignments:ClipboardList,grading:ClipboardCheck,assessments:FileCheck,progress:ChartNoAxesCombined,attendance:CalendarCheck,announcements:Megaphone,support:MessageCircle,notifications:Bell};
type Batch={id:string;title:string;course_slug:string};
export default function TrainerWorkspace({email,batches,children}:{email:string;batches:Batch[];children:React.ReactNode}){
 const q=useSearchParams(),router=useRouter(),[open,setOpen]=useState(false);
 const view=q.get('view')||(q.get('batch')?'calendar':'dashboard');
 const selected=batches.find(b=>q.get('batch')?b.id===q.get('batch')&&b.course_slug===q.get('course'):b.id===q.get('selected'))||batches[0];
 const current=trainerGroups.map(g=>g.items.find(i=>i.key===view)).find(Boolean);
 const nav=trainerGroups.map(g=><div className="aw-nav-group" key={g.title}><span>{g.title}</span>{g.items.map(i=>{const Icon=icons[i.key],global=['dashboard','batches','notifications'].includes(i.key);return !selected&&!global?<span className="sq-nav-disabled" key={i.key}><Icon size={18}/>{i.label}</span>:<Link key={i.key} href={trainerHref(i.key,selected)} aria-current={view===i.key?'page':undefined} onClick={()=>setOpen(false)}><Icon size={18}/>{i.label}<LinkPending/></Link>})}</div>);
 return <div className="aw-shell sq-trainer-shell"><aside className="aw-sidebar"><Link href="/trainer" className="aw-brand"><Image src="/brand/logo.webp" alt="Siliquanta logo" width={46} height={46}/><span>Siliquanta<small>TRAINER WORKSPACE</small></span></Link><nav className="aw-nav" aria-label="Trainer navigation">{nav}</nav><div className="aw-sidebar-foot"><Link href="/" target="_blank" rel="noopener noreferrer"><ExternalLink size={17}/> Main website</Link><span><ShieldCheck size={15}/> Assigned batches only</span></div></aside><div className="aw-main"><header className="aw-topbar"><div className="aw-crumb"><button type="button" className="aw-menu" aria-label={open?'Close navigation':'Open navigation'} aria-expanded={open} aria-controls="tr-mobile-nav" onClick={()=>setOpen(v=>!v)}>{open?<X/>:<Menu/>}</button><nav className="sq-breadcrumb" aria-label="Breadcrumb"><Link href="/trainer">Workspace</Link>{selected&&!['dashboard','batches','notifications'].includes(view)&&<><ChevronRight size={13}/><Link href={trainerHref("batches",selected)}>{selected.title}</Link></>}<ChevronRight size={13}/><strong aria-current="page">{current?.label||'Dashboard'}</strong></nav></div><div className="aw-account"><ThemeToggle/><Link className="sq-icon-button" href="/trainer?view=notifications" aria-label="Notifications"><Bell size={19}/></Link><div className="sq-account-name"><strong>Trainer</strong><small>{email}</small></div><SwitchAccount path="/trainer"/><UserButton/></div></header>{open&&<nav id="tr-mobile-nav" className="aw-mobile-nav" aria-label="Mobile trainer navigation">{nav}</nav>}<main className="aw-content">{selected&&!['dashboard','batches','notifications'].includes(view)&&<div className="sq-batch-bar"><div><small>ACTIVE BATCH</small><strong>{selected.title}</strong></div><label>Switch batch<select aria-label="Switch training batch" value={selected.id} onChange={e=>{const b=batches.find(x=>x.id===e.target.value);if(b)router.push(trainerHref(view,b))}}>{batches.map(b=><option key={b.id} value={b.id}>{b.title}</option>)}</select></label></div>}{children}</main></div></div>
}
