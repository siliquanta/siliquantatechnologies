import {notFound} from 'next/navigation';
import {CampaignComposer} from '../admin/email-campaigns/campaign-controls';
import '../admin/email-campaigns/campaign-dashboard.css';
export const dynamic='force-dynamic';
export const metadata={title:'SiliQuanta single-image email demo',robots:{index:false,follow:false}};
export default function DemoPage(){
  // Never expose this route outside the isolated Vercel design preview.
  if(process.env.VERCEL_ENV!=='preview'||process.env.NEXT_PUBLIC_DESIGN_PREVIEW!=='1')notFound();
  return <main className="campaign-dashboard" style={{maxWidth:1160,margin:'2rem auto',padding:'1rem',color:'#132743',background:'#fff',fontFamily:'Arial,sans-serif'}}>
    <header><h1>SiliQuanta Email Campaign Manager — Interactive Demo</h1><p>Private preview only. Change or remove the single header image, edit your message, or switch formats. Save draft only checks the form in this browser. It cannot send email or write to the live database.</p></header>
    <section className="campaign-dashboard-box"><CampaignComposer demoOnly attachments brandingEnabled/></section>
  </main>;
}
