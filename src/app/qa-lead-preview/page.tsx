import {notFound} from 'next/navigation';
import {LeadDialog} from '../../components/admin/crm-dialogs';
import '../portal-design.css';
import '../business-operations.css';
import '../lms-admin.css';
export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false}};
function localOnly(){return process.env.LOCAL_DB_TEST==='1'&&!process.env.VERCEL&&!!process.env.DATABASE_URL&&['127.0.0.1','localhost','::1'].includes(new URL(process.env.DATABASE_URL).hostname)}
async function saveDemo(form:FormData){'use server';if(!localOnly())return {ok:false,message:'Unavailable'};if(form.get('name')==='Reject test')return {ok:false,message:'Test validation error. Correct the name and try again.'};return {ok:true,message:'Lead and follow-up saved.'}}
export default async function Page({searchParams}:{searchParams:Promise<{theme?:string}>}){if(!localOnly())notFound();const p=await searchParams;return <main className="sq-portal" data-theme={p.theme==='dark'?'dark':'light'} style={{padding:16}}><LeadDialog save={saveDemo} lead={{id:'999999999',name:'Sample Lead',email:'sample.long.contact@example.invalid',phone:'9999999999',course_slug:'physical-design',qualification:'B.Tech ECE',source:'manual',priority:'high',pipeline_stage:'contacted',status:'contacted',local_due:'2027-01-21T10:00',updated_at:'2026-12-14T00:00:00Z',archived_at:null,message:'Interested in the next weekend batch.',campaign:'Not recorded',notification_state:null}} courses={[{slug:'physical-design',title:'VLSI Physical Design'},{slug:'analog-layout',title:'Analog & Custom IC Layout Design'}]} notes={[{body:'Asked for course information and a follow-up next week.',created_at:'2026-12-14T00:00:00Z'}]}/></main>}
