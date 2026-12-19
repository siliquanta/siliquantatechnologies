import {timingSafeEqual} from 'node:crypto';
import {NextResponse} from 'next/server';
import {runCampaignBatch} from '../../../../lib/campaign-drafts/batch';
import {processOne} from '../../../../lib/campaign-drafts/delivery';
import {recordSchedulerHeartbeat,config} from '../../../../lib/campaign-drafts/runtime';
export const dynamic='force-dynamic';
export const maxDuration=300;
const headers={'Cache-Control':'no-store'};
// Vercel Schedules sends CRON_SECRET; retain the independent campaign token
// for trusted external schedulers. Both remain server-side.
function authorized(request:Request) {
  const actual=Buffer.from(request.headers.get('authorization')||'');
  return [process.env.CRON_SECRET,process.env.CAMPAIGN_JOB_SECRET].some(secret=>{
    if(!secret||secret.length<32)return false;
    const expected=Buffer.from('Bearer '+secret);
    return actual.length===expected.length&&timingSafeEqual(actual,expected);
  });
}
export async function GET(request:Request) {
  const started=performance.now();
  if(!authorized(request))return NextResponse.json({error:'Unauthorized'},{status:401,headers});
  if(process.env.VERCEL_ENV!=='production'||process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1')return NextResponse.json({result:'disabled'},{headers});
  try{
    await recordSchedulerHeartbeat();
    if(!config().live)return NextResponse.json({result:'disabled'},{headers});
    const counts=await runCampaignBatch(processOne,undefined,started);
    console.info('Campaign schedule completed',counts);
    return NextResponse.json({result:'processed',counts},{headers});
  }catch{return NextResponse.json({error:'Campaign worker unavailable'},{status:503,headers})}
}
export const POST=GET;
