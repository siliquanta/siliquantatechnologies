import {notFound} from 'next/navigation';
import PortalDialog from '../../components/lms/portal-dialog';
import {ImportContent} from '../../components/admin/lead-import-dialog';
import {summarizeLeadImport} from '../../lib/crm-csv';
import '../portal-design.css';
import '../business-operations.css';
export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false}};
function localOnly(){return process.env.LOCAL_DB_TEST==='1'&&!process.env.VERCEL&&!!process.env.DATABASE_URL&&['127.0.0.1','localhost','::1'].includes(new URL(process.env.DATABASE_URL).hostname)}
async function validateDemo(form:FormData){'use server';if(!localOnly())return {ok:false as const,message:'Unavailable',issue:undefined};return {ok:true as const,count:5,rows:[{name:'Example lead',contact:'example@example.invalid',course:'General enquiry'}]}}
async function submitDemo(form:FormData){'use server';if(!localOnly())return {ok:false as const,message:'Unavailable'};const f=form.get('csv');const imported=f instanceof File&&f.name==='duplicates.csv'?0:f instanceof File&&f.name==='partial.csv'?3:5;return {ok:true as const,message:'Test result',summary:summarizeLeadImport(5,imported)}}
export default async function Page({searchParams}:{searchParams:Promise<{theme?:string}>}){if(!localOnly())notFound();const p=await searchParams;return <main className="sq-portal" data-theme={p.theme==='dark'?'dark':'light'}><PortalDialog label="Import CSV" title="Import leads" description="Add leads from a spreadsheet." icon="upload"><ImportContent validate={validateDemo} submit={submitDemo}/></PortalDialog></main>}
