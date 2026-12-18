import { redirect } from 'next/navigation';
import { PageHeading } from '../../../components/admin/ui';
import { admin } from '../../../lib/admin';
import './campaign-dashboard.css';

export const dynamic = 'force-dynamic';

const metrics = ['Sent (SMTP accepted)', 'Pending', 'Failed', 'Unsubscribed', 'Remaining campaign quota'];

export default async function EmailCampaignDashboard() {
  if (!await admin()) redirect('/admin');

  return <div className="campaign-dashboard">
    <PageHeading title="Email Campaign Manager" description="Read-only dashboard for Siliquanta’s admissions email campaigns." />
    <section className="campaign-dashboard-box" aria-labelledby="campaign-delivery-title">
      <h2 id="campaign-delivery-title">Delivery settings</h2>
      <dl className="campaign-dashboard-grid">
        <div><dt>Provider</dt><dd>Hostinger Mail</dd></div>
        <div><dt>Sender and reply-to</dt><dd>enquiries@siliquantatechnologies.com</dd></div>
        <div><dt>Live delivery</dt><dd><strong>Disabled</strong></dd></div>
        <div><dt>Verified mailbox allowance</dt><dd>3,000 messages per rolling 24 hours</dd></div>
        <div><dt>Planned campaign cap</dt><dd>2,400 attempts per rolling 24 hours</dd></div>
        <div><dt>Reserved outside campaigns</dt><dd>600 messages per rolling 24 hours</dd></div>
      </dl>
    </section>
    <section className="campaign-dashboard-box" aria-labelledby="campaign-activity-title">
      <h2 id="campaign-activity-title">Campaign activity</h2>
      <p>The campaign database is not connected. Live totals are unavailable, not zero.</p>
      <dl className="campaign-dashboard-grid">{metrics.map(label=><div key={label}><dt>{label}</dt><dd>Unavailable</dd></div>)}</dl>
    </section>
  </div>;
}
