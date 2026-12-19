import { redirect } from 'next/navigation';
import { admin } from '../../../../lib/admin';
export default async function CampaignDemoPage(){
  if(!await admin())redirect('/admin');
  redirect('/admin/email-campaigns#test-send');
}
