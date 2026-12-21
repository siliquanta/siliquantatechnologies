import {redirect} from 'next/navigation';
import {admin} from '../../../lib/admin';
import {config,readState,templates} from '../../../lib/whatsapp-campaign/runtime';
import Dashboard from './dashboard';
import {empty} from '../../../lib/whatsapp-campaign/model';
import '../email-campaigns/campaign-dashboard.css';
import './whatsapp.css';
export const dynamic='force-dynamic';
export default async function Page(){if(!await admin())redirect('/admin');let state=null;try{state=await readState()}catch{}return <Dashboard initial={state??empty()} demo={false} connected={!!state} live={!!state&&config().live} templates={templates()}/>}
