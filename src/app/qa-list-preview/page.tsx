import {notFound} from 'next/navigation';
import PortalList from '../../components/lms/portal-list';
import type {ListColumn,ListParams,ListFilter} from '../../lib/portal-list-model';
import {readPortalList} from '../../lib/portal-list-query';
import '../../app/portal-design.css';
export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<ListParams>}){
 if(process.env.LOCAL_DB_TEST!=='1'||process.env.VERCEL||!process.env.DATABASE_URL||!['127.0.0.1','localhost','::1'].includes(new URL(process.env.DATABASE_URL).hostname))notFound();
 const p=await searchParams,columns:ListColumn[]=[{key:'name',label:'Name'},{key:'course',label:'Course'},{key:'status',label:'Status',exact:true},{key:'amount',label:'Amount',numeric:true},{key:'city',label:'City'},{key:'actions',label:'Actions',action:true}];
 const filters:ListFilter[]=[{key:'lf_name',label:'Name',defaultVisible:true},{key:'lf_course',label:'Course',defaultVisible:true},{key:'lf_status',label:'Status',kind:'select',defaultVisible:true,options:[{value:'active',label:'Active'},{value:'inactive',label:'Inactive'}]},{key:'lf_amount',label:'Amount',defaultVisible:true}];
 const server=p.mode==='server'?await readPortalList(p,columns,'name','asc',10)`SELECT g::text id,'Student '||g name,CASE WHEN g%2=0 THEN 'Design Verification' ELSE 'Physical Design' END course,CASE WHEN g%2=0 THEN 'active' ELSE 'inactive' END status,g*100 amount,CASE WHEN g%2=0 THEN 'Hyderabad' ELSE 'Chennai' END city FROM generate_series(1,27) g`:null;
 const records=server?.rows??Array.from({length:27},(_,i)=>({id:String(i+1),name:'Student '+(i+1),course:i%2?'Design Verification':'Physical Design',status:i%2?'active':'inactive',amount:(i+1)*100,city:i%2?'Hyderabad':'Chennai'}));
 return <main className="sq-portal" data-theme={p.theme==='dark'?'dark':'light'} style={{padding:16,minWidth:0}}><h1>List preview</h1><PortalList listKey={server?'qa-list-server':'qa-list'} title="Records" defaultSize={10} columns={columns} filters={filters} server={server?.state} rows={records.map(r=>({id:r.id,actionLabel:r.name,values:{name:r.name,course:r.course,status:r.status,amount:r.amount,city:r.city},cells:[r.name,r.course,r.status,r.amount,r.city,<a key="view" className="aw-secondary" href="#preview">View record</a>]}))}/></main>
}
