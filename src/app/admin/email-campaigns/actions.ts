'use server';

import { redirect } from 'next/navigation';
import { admin } from '../../../lib/admin';
import { campaignPool } from '../../../lib/campaigns/db.mjs';
import { changeCampaignState, createCampaignDraft, recordConsent, scheduleDraft, suppressAddress } from '../../../lib/campaigns/admin-data.mjs';

const root = '/admin/email-campaigns';
const field = (form: FormData, key: string) => String(form.get(key) ?? '');

export async function campaignAction(form: FormData) {
  const user = await admin();
  if (!user) redirect('/admin');
  let result = 'not-applied';
  try {
    const db = campaignPool();
    if (db) {
      const operation = field(form, 'operation');
      const confirm = field(form, 'confirm') === 'yes';
      if (operation === 'consent') {
        if (await recordConsent(db, { email:field(form,'email'), name:field(form,'name'),
          consentSource:field(form,'consentSource'), consentAt:field(form,'consentAt'),
          confirmed:confirm }, process.env.CAMPAIGN_UNSUBSCRIBE_SECRET)) result='consent-recorded';
      } else if (operation === 'suppress' && confirm) {
        await suppressAddress(db,field(form,'email'));
        result='suppressed';
      } else if (operation === 'draft') {
        await createCampaignDraft(db,{subject:field(form,'subject'),body:field(form,'body'),
          recipientList:field(form,'recipients'),withBrochure:field(form,'brochure')==='yes'},process.env.CAMPAIGN_APPROVED_BROCHURE_SHA256);
        result='draft-saved';
      } else if (operation === 'schedule') {
        if (await scheduleDraft(db,field(form,'id'),field(form,'startAt')+'Z',user.id,confirm)) result='scheduled';
      } else if (['pause','resume','stop'].includes(operation) && confirm) {
        if (await changeCampaignState(db,field(form,'id'),operation)) result='state-changed';
      }
    }
  } catch { /* Intentionally do not log addresses, form values, or raw database errors. */ }
  redirect(root+'?result='+result);
}
