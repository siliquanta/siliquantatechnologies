import {redirect} from 'next/navigation';
import {admin} from '../../../lib/admin';
import {createHash} from 'node:crypto';
import Dashboard from './dashboard';
import '../email-campaigns/campaign-dashboard.css';
import './whatsapp.css';
export const dynamic='force-dynamic';
export default async function Page(){const actor=await admin();if(!actor)redirect('/admin');return <Dashboard demo={false} storageKey={createHash('sha256').update(actor.id).digest('hex')}/>}
