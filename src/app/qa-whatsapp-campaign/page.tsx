import Dashboard from '../admin/whatsapp-campaigns/dashboard';
import '../admin/email-campaigns/campaign-dashboard.css';
import '../admin/whatsapp-campaigns/whatsapp.css';
export const dynamic='force-dynamic';
export default function Page(){return <main className="wa-standalone"><Dashboard demo={true}/></main>}
