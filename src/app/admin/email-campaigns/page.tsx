import { notFound, redirect } from 'next/navigation';
import { admin } from '../../../lib/admin';
import { PageHeading } from '../../../components/admin/ui';
import { campaignPool } from '../../../lib/campaigns/db.mjs';
import { campaignBudget, providerDailyLimit } from '../../../lib/campaigns/config.mjs';
import { liveCampaignConfig } from '../../../lib/campaigns/hostinger.mjs';
import { dashboardRows, metrics, recentSuppressions } from '../../../lib/campaigns/admin-data.mjs';
import { campaignAction } from './actions';
import './campaign.css';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const confirmations: Record<string,string> = {
  'consent-recorded':'Opt-in evidence recorded.',
  suppressed:'Address suppressed for promotional emails.',
  'draft-saved':'Draft saved. Nothing was sent.',
  scheduled:'Schedule approved. It will only run if the separately enabled sender is available.',
  'state-changed':'Campaign status updated.',
  'not-applied':'No change was applied. Check the input, recipient eligibility, and current campaign status.',
};
const number = new Intl.NumberFormat('en-IN');
const date = new Intl.DateTimeFormat('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'});

type Run = {id:string; subject:string; body:string; state:string; start_at:string|Date; recipients:number};
type Totals = {sent:number; pending:number; failed:number; review:number; unsubscribed:number; suppressed:number; used:number; perDay:number; minGapSeconds:number; remaining:number};

export default async function EmailCampaignPage({searchParams}:{searchParams:Promise<{result?:string}>}) {
  if (!await admin()) redirect('/admin');
  if (process.env.CAMPAIGN_MANAGER_ENABLED !== '1' && (process.env.VERCEL_ENV === 'production' || process.env.CAMPAIGN_MANAGER_PREVIEW !== '1')) notFound();
  const result=(await searchParams).result;
  let summary:Totals|undefined, rows:Run[]=[];
  let suppressions:{email:string; reason:string; created_at:string|Date}[]=[];
  let live=false, quota=2400, minGap=36;
  try {
    const budget=campaignBudget(process.env);
    quota=budget.perDay;
    minGap=budget.minGapSeconds;
    const db=campaignPool();
    if (db) {
      live=Boolean(liveCampaignConfig(process.env));
      summary=await metrics(db,process.env);
      rows=await dashboardRows(db);
      suppressions=await recentSuppressions(db);
    }
  } catch { summary=undefined; rows=[]; suppressions=[]; live=false; }

  const stats=[
    ['Sent (SMTP accepted)',summary?.sent],['Pending',summary?.pending],['Failed',summary?.failed],
    ['Unsubscribed',summary?.unsubscribed],['Remaining campaign quota',summary?.remaining],
    ['Needs review',summary?.review],['All suppressions',summary?.suppressed],
  ] as const;

  return <div className="campaign-admin">
    <PageHeading title="Email Campaign Manager" description="Manage consent-based campaigns separately from existing admissions emails." />
    <section aria-label="Hostinger settings" className="campaign-box">
      <h2>Delivery settings</h2>
      <dl className="campaign-settings">
        <div><dt>Provider</dt><dd>Hostinger Mail</dd></div>
        <div><dt>Sender and reply-to</dt><dd>Siliquanta Technologies &lt;enquiries@siliquantatechnologies.com&gt;</dd></div>
        <div><dt>Live delivery</dt><dd>{live ? 'Configured. A scheduler must be active.' : 'Disabled'}</dd></div>
        <div><dt>Rolling 24-hour budgets</dt><dd>{number.format(quota)} campaign attempts / {number.format(providerDailyLimit)} provider messages. At least {number.format(providerDailyLimit-quota)} reserved outside the campaign queue.</dd></div>
        <div><dt>Sending throttle</dt><dd>At least {minGap} seconds between reservations. This is an app setting, not a Hostinger hourly limit.</dd></div>
      </dl>
    </section>
    {typeof result==='string' && Object.hasOwn(confirmations,result) && <p role="status">{confirmations[result]}</p>}
    <section aria-label="Campaign statistics" className="campaign-box">
      <h2>Campaign activity</h2>
      {!summary && <p role="status">Live totals are unavailable until an isolated campaign database is configured.</p>}
      <dl className="campaign-stats">{stats.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value == null ? 'Unavailable' : number.format(value)}</dd></div>)}</dl>
      <p>SMTP acceptance does not confirm inbox delivery. Remaining quota counts this queue’s attempts, including retries, in the last 24 hours. It does not include regular mailbox activity.</p>
    </section>
    {summary && <>
      <section className="campaign-box" aria-label="Recipient consent and suppression">
        <h2>Recipient consent and suppression</h2>
        <div className="campaign-forms">
          <form action={campaignAction} className="campaign-form">
            <h3>Record verified opt-in</h3>
            <input type="hidden" name="operation" value="consent"/>
            <label>Email<input name="email" type="email" maxLength={254} required/></label>
            <label>Name<input name="name" maxLength={120}/></label>
            <label>Consent date (UTC)<input name="consentAt" type="date" required/></label>
            <label>Consent record reference<input name="consentSource" minLength={8} maxLength={500} required/></label>
            <label className="campaign-check"><input name="confirm" value="yes" type="checkbox" required/>I verified opt-in to Siliquanta promotional email.</label>
            <button type="submit">Record opt-in</button>
          </form>
          <form action={campaignAction} className="campaign-form">
            <h3>Suppress an address</h3>
            <input type="hidden" name="operation" value="suppress"/>
            <label>Email<input name="email" type="email" maxLength={254} required/></label>
            <label className="campaign-check"><input name="confirm" value="yes" type="checkbox" required/>Block promotional mail to this address.</label>
            <button type="submit">Suppress address</button>
          </form>
        </div>
        <details>
          <summary>Recent suppressions (up to 25)</summary>
          {suppressions.length ? <ul>{suppressions.map(entry=><li key={entry.email}>
            {entry.email} · {entry.reason==='hard_bounce'?'Hard bounce':entry.reason==='unsubscribe'?'Unsubscribed':'Manually suppressed'}
          </li>)}</ul> : <p>No suppressed addresses.</p>}
        </details>
      </section>
      <section className="campaign-box">
        <h2>Draft a campaign</h2>
        <form action={campaignAction} className="campaign-form">
          <input type="hidden" name="operation" value="draft"/>
          <label>Subject<input name="subject" maxLength={200} required/></label>
          <label>Message<textarea name="body" rows={5} maxLength={60000} required placeholder="Hi {{first_name}},"/></label>
          <label>Selected, opted-in email addresses<textarea name="recipients" rows={4} maxLength={260000} required placeholder="One address per line"/></label>
          {process.env.CAMPAIGN_APPROVED_BROCHURE_SHA256 && <label className="campaign-check"><input name="brochure" value="yes" type="checkbox"/>Attach the approved brochure</label>}
          <p>Creating a draft never sends email. The entire draft is rejected if any selected address is not eligible.</p>
          <button type="submit">Save draft</button>
        </form>
      </section>
      <section className="campaign-box">
        <h2>Recent campaigns</h2>
        {!rows.length && <p>No campaigns yet.</p>}
        {rows.map(row=><article key={row.id} className="campaign-run">
          <h3>{row.subject}</h3><p>{row.state} · {number.format(row.recipients)} selected{row.state!=='draft' && ` · ${date.format(new Date(row.start_at))} IST`}</p>
          <details><summary>Review message</summary><p>From: enquiries@siliquantatechnologies.com</p><p className="campaign-message">{row.body}</p></details>
          {row.state==='draft' ? <form action={campaignAction} className="campaign-form">
            <input type="hidden" name="operation" value="schedule"/><input type="hidden" name="id" value={row.id}/>
            <label>Start time (UTC)<input type="datetime-local" name="startAt" required/></label>
            <p>At least {Math.ceil(Math.max(0,row.recipients-1)*minGap/60)} minutes at the current throttle, not including retries or daily quota wait.</p>
            <label className="campaign-check"><input type="checkbox" name="confirm" value="yes" required/>I approve this message for the {number.format(row.recipients)} selected recipients.</label>
            <button type="submit">Approve schedule</button>
          </form> : (row.state==='approved' || row.state==='paused') && <div className="campaign-forms">
            {(row.state==='approved' ? ['pause'] : ['resume','stop']).map(operation=><form action={campaignAction} key={operation} className="campaign-form">
              <input type="hidden" name="operation" value={operation}/><input type="hidden" name="id" value={row.id}/>
              <label className="campaign-check"><input type="checkbox" name="confirm" value="yes" required/>Confirm {operation}</label>
              <button type="submit">{operation==='pause'?'Pause':operation==='resume'?'Resume':'Stop'} campaign</button>
            </form>)}
          </div>}
        </article>)}
      </section>
    </>}
  </div>;
}
