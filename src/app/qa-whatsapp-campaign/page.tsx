import {notFound} from 'next/navigation';
import Dashboard from '../admin/whatsapp-campaigns/dashboard';
import {demoTemplates,empty} from '../../lib/whatsapp-campaign/model';
import '../admin/email-campaigns/campaign-dashboard.css';
import '../admin/whatsapp-campaigns/whatsapp.css';
export const metadata={title:'WhatsApp Campaign Manager | Preview',robots:{index:false,follow:false}};
export default function Page(){if(process.env.VERCEL_ENV==='production')notFound();return <main className="wa-standalone"><Dashboard initial={empty()} demo connected live={false} templates={demoTemplates}/></main>}
