'use server';

import { redirect } from 'next/navigation';
import { admin } from '../../../lib/admin';
import { saveCampaignDraft } from '../../../lib/campaign-drafts/database';

export async function saveDraftAction(form:FormData) {
  if (!await admin()) redirect('/admin');
  const subject=form.get('subject'), body=form.get('body');
  let saved=false;
  try {
    if (typeof subject==='string' && typeof body==='string') saved=await saveCampaignDraft(subject,body);
  } catch { /* No user content or connection errors in app logs. */ }
  redirect('/admin/email-campaigns?draft='+(saved?'saved':'not-saved'));
}
