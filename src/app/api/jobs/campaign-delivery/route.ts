import {timingSafeEqual} from 'node:crypto';
import {NextResponse} from 'next/server';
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
  if(!authorized(request))return NextResponse.json({error:'Unauthorized'},{status:401,headers});
  if(process.env.VERCEL_ENV!=='production'||process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1')return NextResponse.json({result:'disabled'},{headers});
  try{
    await recordSchedulerHeartbeat();
    if(!config().live)return NextResponse.json({result:'disabled'},{headers});
    const started=Date.now(),counts:Record<string,number>={};
    // Hobby Schedule runs every 15 minutes. Stop comfortably before the
    // function limit; the database enforces quota, gap and unique claims.
    for(let i=0;i<5;i++){
      if(Date.now()-started>200_000)break;
      const result=await processOne();
      counts[result]=(counts[result]||0)+1;
      if(['idle','disabled','review','queued','paused'].includes(result))break;
      if(i<4&&Date.now()-started<160_000)await new Promise(resolve=>setTimeout(resolve,36_000));
      else break;
    }
    console.info('Campaign schedule completed',counts);
    return NextResponse.json({result:'processed',counts},{headers});
  }catch{return NextResponse.json({error:'Campaign worker unavailable'},{status:503,headers})}
}
export const POST=GET;
