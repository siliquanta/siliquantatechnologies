'use client';
import {useEffect,useState} from 'react';
import {usePathname,useSearchParams} from 'next/navigation';
import Link from 'next/link';
import {ChevronRight,House} from 'lucide-react';
type Crumb={label:string;href?:string};
const routes:Record<string,string>={'/admin/enquiries':'Lead CRM','/admin/events':'Webinars & demos','/admin/blogs':'Blogs','/admin/activity':'Global audit history','/admin/notifications':'Notifications','/admin/finance':'Fees & payments'};
const academic:Record<string,string>={curriculum:'Curriculum',reports:'Academic reports',assignments:'Assignments',assessments:'Assessments',communication:'Attendance & communication',student:'Student record',delivery:'Learning resources'};
const category:Record<string,string>={classes:'Live classes',materials:'Study materials',labs:'Practical labs',recordings:'Recordings'};
export default function AdminBreadcrumb({pendingHref=''}:{pendingHref?:string}={}){
 const actualPath=usePathname(),actualQuery=useSearchParams(),path=pendingHref?pendingHref.split('?')[0]:actualPath,q=pendingHref?new URLSearchParams(pendingHref.split('?')[1]||''):actualQuery,course=q.get('course')||'',batch=q.get('batch')||'',student=q.get('student')||'',lead=q.get('lead')||'',learning=path.startsWith('/admin/learning'),financeStudent=path==='/admin/finance/student';
 const article=path==='/admin/blogs'?q.get('article')||'':'',event=path==='/admin/events'?q.get('event')||'':'';
 const key=article&&article!=='new'?new URLSearchParams({article}).toString():event?new URLSearchParams({event}).toString():(learning||financeStudent||path==='/admin/catalog')&&course?new URLSearchParams({course,batch,student}).toString():'';
 const [labels,setLabels]=useState<{key:string;course?:string;batch?:string;student?:string;article?:string;event?:string}>({key:''});
 useEffect(()=>{if(!key)return;const c=new AbortController();fetch('/api/admin/breadcrumb?'+key,{signal:c.signal,cache:'no-store'}).then(r=>r.ok?r.json():null).then(r=>{if(r&&!c.signal.aborted)setLabels({key,...r})}).catch(()=>{});return()=>c.abort()},[key]);
 const names=labels.key===key?labels:{key:''};const root='/admin/learning'+(lead?'?lead='+encodeURIComponent(lead):'');
 const courseHref='/admin/learning?'+new URLSearchParams({course,...(lead?{lead}:{})});
 const batchHref=courseHref+'&batch='+encodeURIComponent(batch);
 const crumbs:Crumb[]=[{label:'Workspace',href:'/admin'}];
 if(learning){crumbs.push({label:'Learning management',href:root});if(course)crumbs.push({label:names.course||'Course',href:courseHref});if(batch)crumbs.push({label:names.batch||'Batch',href:batchHref});const sub=path.split('/')[3];if(sub)crumbs.push({label:sub==='delivery'?category[q.get('kind')||'']||academic[sub]:sub==='student'?names.student||'Student record':academic[sub]||'Academic workspace'})}
 else if(financeStudent)crumbs.push({label:'Fees & payments',href:'/admin/finance'},{label:names.student||'Student record'});
 else if(path==='/admin/catalog'){const view=q.get('view')||'courses';crumbs.push({label:({courses:'Courses & curriculum',batches:'Training batches',website:'Website content'} as Record<string,string>)[view]||'Website management',href:'/admin/catalog?view='+view});if(view==='courses'&&course)crumbs.push({label:names.course||'Course details'})}else if(path==='/admin/blogs'&&q.get('article')){crumbs.push({label:'Blogs',href:'/admin/blogs'},{label:q.get('article')==='new'?'Create article':names.article||'Article details'})}else if(path==='/admin/events'&&q.get('event')){crumbs.push({label:'Webinars & demos',href:'/admin/events'},{label:names.event||'Registrations'})}
 else if(path==='/admin/people')crumbs.push({label:({students:'Students',trainers:'Trainers',invitations:'Invitations'} as Record<string,string>)[q.get('view')||'students']||'People management'});
 else crumbs.push({label:path==='/admin'?'Overview':routes[path]||'Administration'});
 return <nav className="sq-breadcrumb" aria-label="Breadcrumb"><Link href="/admin" aria-label="Admin home"><House size={16}/></Link>{crumbs.slice(1).map((c,i,arr)=><span key={i}><ChevronRight size={13} aria-hidden="true"/>{c.href&&i<arr.length-1?<Link href={c.href}>{c.label}</Link>:<strong aria-current="page">{c.label}</strong>}</span>)}</nav>
}
