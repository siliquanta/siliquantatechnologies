import Link from 'next/link';
import { redirect } from 'next/navigation';
import { admin } from '../../../../lib/admin';
import { PageHeading } from '../../../../components/admin/ui';
import { DemoChecks } from './demo-checks';
import '../campaign-dashboard.css';

export const dynamic = 'force-dynamic';

const samples = [
  { label:'Test 1: plain email', to:'Approved test inbox 1', subject:'[TEST 1/2] Siliquanta email delivery check',
    body:'Hello,\n\nThis is a test from Siliquanta Technologies. If this reaches you, please reply with “Received” so we can check that replies reach our enquiries inbox.\n\nThank you,\nSiliquanta Technologies', attachment:null },
  { label:'Test 2: brochure attachment', to:'Approved test inbox 2', subject:'[TEST 2/2] Siliquanta brochure attachment check',
    body:'Hello,\n\nThis is a test of our brochure attachment. Please check whether the PDF opens and reply with “PDF opens” if it does.\n\nThank you,\nSiliquanta Technologies', attachment:'SiliQuanta_Brochure_Updated_Email(3).pdf' },
];

export default async function CampaignDemoPage() {
  if (!await admin()) redirect('/admin');
  return <div className="campaign-dashboard">
    <PageHeading title="Two-email test demo" description="Review the process in the live admin portal. This simulation does not send emails or save data." />
    <p><Link href="/admin/email-campaigns">Back to Email Campaign Manager</Link></p>
    <section className="campaign-dashboard-box" aria-labelledby="messages">
      <h2 id="messages">1. Review the prepared emails</h2>
      <p><strong>From and reply-to:</strong> enquiries@siliquantatechnologies.com</p>
      <div className="campaign-dashboard-grid">{samples.map((sample,index)=><div key={sample.label}>
        <details open={index===0}>
          <summary>{sample.label}</summary>
          <p><strong>To:</strong> {sample.to}</p><p><strong>Subject:</strong> {sample.subject}</p>
          <p className="campaign-draft-message">{sample.body}</p>
          <p><strong>Attachment:</strong> {sample.attachment ?? 'None'}</p>
        </details>
      </div>)}</div>
    </section>
    <DemoChecks />
    <section className="campaign-dashboard-box" aria-labelledby="live-test">
      <h2 id="live-test">3. What the real test checks</h2>
      <ol>
        <li>Connect the temporary Hostinger credential in a separate test environment.</li>
        <li>Send only the two approved messages separately. Bulk sending and scheduling stay off.</li>
        <li>Check Inbox or Spam, open the brochure, and verify replies reach the enquiries mailbox.</li>
      </ol>
    </section>
  </div>;
}
