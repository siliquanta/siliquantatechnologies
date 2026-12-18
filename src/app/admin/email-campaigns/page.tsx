import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PageHeading } from '../../../components/admin/ui';
import { admin } from '../../../lib/admin';
import { readCampaignDashboard } from '../../../lib/campaign-drafts/database';
import { saveDraftAction } from './actions';
import './campaign-dashboard.css';

export const dynamic = 'force-dynamic';

const format = new Intl.NumberFormat('en-IN');

export default async function EmailCampaignDashboard({searchParams}:{searchParams:Promise<{draft?:string}>}) {
  if (!await admin()) redirect('/admin');
  let data: Awaited<ReturnType<typeof readCampaignDashboard>> = null;
  try { data=await readCampaignDashboard(); } catch { /* Fail closed if the isolated database is unavailable. */ }
  const draftStatus=(await searchParams).draft;
  const metrics=[
    ['Sent (SMTP accepted)',data?.metrics.sent],['Pending',data?.metrics.pending],['Failed',data?.metrics.failed],
    ['Unsubscribed',data?.metrics.unsubscribed],['Remaining campaign quota',data?.metrics.remaining],
  ] as const;

  return <div className="campaign-dashboard">
    <PageHeading title="Email Campaign Manager" description="Save email drafts and review campaign totals. Sending and scheduling remain disabled." />
    <p><Link href="/admin/email-campaigns/demo"><strong>Open the two-email test demo</strong></Link></p>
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
      {!data && <p>The campaign database is unavailable. No totals are assumed.</p>}
      <dl className="campaign-dashboard-grid">{metrics.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value===undefined?'Unavailable':format.format(value)}</dd></div>)}</dl>
    </section>
    {data && <section className="campaign-dashboard-box" aria-labelledby="campaign-drafts-title">
      <h2 id="campaign-drafts-title">Campaign drafts</h2>
      <p>Drafts do not include recipients and cannot be sent or scheduled from this page.</p>
      {draftStatus==='saved' && <p role="status">Draft saved. No email was sent.</p>}
      {draftStatus==='not-saved' && <p role="status">Draft not saved. Check the subject and message and try again.</p>}
      <form action={saveDraftAction} className="campaign-draft-form">
        <label>Subject<input name="subject" maxLength={200} required /></label>
        <label>Message<textarea name="body" rows={6} maxLength={60000} required /></label>
        <button type="submit">Save draft</button>
      </form>
      <h3>Recent drafts</h3>
      {data.drafts.length ? data.drafts.map(draft=><details key={draft.id}>
        <summary>{draft.subject}</summary><p className="campaign-draft-message">{draft.body}</p>
      </details>) : <p>No drafts saved yet.</p>}
    </section>}
  </div>;
}
