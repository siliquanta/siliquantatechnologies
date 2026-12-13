import {notFound} from 'next/navigation';
import PortalList from '../../components/lms/portal-list';
import '../../app/portal-design.css';
export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<{theme?:string}>}){
 if(process.env.LOCAL_DB_TEST!=='1'||process.env.VERCEL||!process.env.DATABASE_URL||!['127.0.0.1','localhost','::1'].includes(new URL(process.env.DATABASE_URL).hostname))notFound();
 const p=await searchParams;return <main className="sq-portal" data-theme={p.theme==='dark'?'dark':'light'} style={{padding:16,minWidth:0}}><h1>List preview</h1><PortalList listKey="qa-list" title="Records" defaultSize={10} columns={[{key:'name',label:'Name'},{key:'course',label:'Course'},{key:'status',label:'Status',exact:true},{key:'amount',label:'Amount',numeric:true},{key:'city',label:'City'},{key:'actions',label:'Actions',action:true}]} rows={Array.from({length:27},(_,i)=>({id:String(i+1),actionLabel:'Student '+(i+1),values:{name:'Student '+(i+1),course:i%2?'Design Verification':'Physical Design',status:i%2?'active':'inactive',amount:(i+1)*100,city:i%2?'Hyderabad':'Chennai'},cells:['Student '+(i+1),i%2?'Design Verification':'Physical Design',i%2?'active':'inactive',(i+1)*100,i%2?'Hyderabad':'Chennai',<a key="view" className="aw-secondary" href="#preview">View record</a>]}))}/></main>
}
