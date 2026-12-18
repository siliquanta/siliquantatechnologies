import { notFound, redirect } from 'next/navigation';
import { admin } from '../../../lib/admin';
import { PageHeading } from '../../../components/admin/ui';

export const dynamic = 'force-dynamic';

export default async function EmailCampaignPage() {
  if (!await admin()) redirect('/admin');
  if (process.env.VERCEL_ENV === 'production' || process.env.CAMPAIGN_MANAGER_PREVIEW !== '1') notFound();

  return <>
    <PageHeading title="Email Campaign Manager" description="Hostinger integration preview. This page cannot send email." />
    <section aria-labelledby="campaign-provider">
      <h2 id="campaign-provider">Delivery settings</h2>
      <dl>
        <dt>Provider</dt><dd>Hostinger Mail</dd>
        <dt>Sender and reply-to</dt><dd>Siliquanta Technologies &lt;enquiries@siliquantatechnologies.com&gt;</dd>
        <dt>Live delivery</dt><dd>Disabled</dd>
        <dt>Mailbox quotas</dt><dd>Pending account verification in Hostinger hPanel</dd>
      </dl>
    </section>
  </>;
}
