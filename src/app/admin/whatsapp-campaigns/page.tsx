import {redirect} from 'next/navigation';
import {admin} from '../../../lib/admin';
import Dashboard from './dashboard';
import '../email-campaigns/campaign-dashboard.css';
import './whatsapp.css';
export const dynamic='force-dynamic';
export default async function Page(){if(!await admin())redirect('/admin');return <Dashboard demo={false}/>}
