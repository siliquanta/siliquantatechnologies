import {notFound} from 'next/navigation';
import PortalDialog from '../../components/lms/portal-dialog';
import {AudienceImport} from '../admin/email-campaigns/audience-import';
import '../portal-design.css';
import '../business-operations.css';
import '../admin/email-campaigns/campaign-dashboard.css';
export const dynamic='force-dynamic';
export const metadata={robots:{index:false,follow:false},title:'Audience Import Preview'};
export default function Page(){
 if(process.env.VERCEL_ENV!=='preview'&&!(process.env.VERCEL_ENV===undefined&&process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1'))notFound();
 return <main className="sq-portal" data-theme="light" style={{minHeight:'100vh',padding:'clamp(16px,4vw,48px)'}}>
   <div className="campaign-dashboard" style={{maxWidth:900,margin:'auto'}}>
     <header className="cm-toolbar"><div><h1>Email Campaign Manager</h1><p>Import Audience • isolated interactive preview</p></div><PortalDialog label="Import audience" title="Import audience" description="Upload CSV or Excel. Review column mapping and confirm import." icon="upload" className="cm-modal"><AudienceImport demo/></PortalDialog></header>
     <div className="campaign-dashboard-box"><h2>Excel import preview</h2><p>Import CSV, XLSX or XLS files, choose the worksheet and map columns. Download the sample template inside Import audience. Preview uses fictional test data only; nothing is saved to the live database.</p><p>No email sending or scheduling is available.</p></div>
   </div>
 </main>;
}
