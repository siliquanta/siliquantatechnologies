import {notFound} from 'next/navigation';
import FormConfirmation from '../../components/lms/form-confirmation';
import PortalDialog from '../../components/lms/portal-dialog';
import SaveForm from '../../components/lms/save-form';
import '../portal-design.css';
import '../business-operations.css';
export const dynamic='force-dynamic';
const localOnly=()=>process.env.LOCAL_DB_TEST==='1'&&!process.env.VERCEL&&!!process.env.DATABASE_URL&&['127.0.0.1','localhost','::1'].includes(new URL(process.env.DATABASE_URL).hostname);
async function save(form:FormData){'use server';if(!localOnly())return {ok:false,message:'Unavailable'};return form.get('name')==='Reject'?{ok:false,message:'Choose a different name.'}:{ok:true,message:'The record was created.'}}
export default async function Page(){if(!localOnly())notFound();return <main className="sq-portal" data-theme="light"><PortalDialog label="Create record" title="Create record" description="Test the form confirmation."><SaveForm action={save} label="Create" confirmation><label>Name<input required name="name"/></label></SaveForm></PortalDialog><FormConfirmation/></main>}
