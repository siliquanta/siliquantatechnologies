import { positiveInt } from '../src/lib/campaigns/config.mjs';
import { runCampaignTimer } from '../src/lib/campaigns/timer.mjs';

const env=process.env;
if (env.CAMPAIGN_SCHEDULER_APPROVED!=='true' || !env.CAMPAIGN_JOB_SECRET || Buffer.byteLength(env.CAMPAIGN_JOB_SECRET)<32) {
  console.error('Campaign scheduler disabled. Explicit approval and scheduler secret are required.');
  process.exitCode=1;
} else {
  const url=new URL(env.CAMPAIGN_JOB_URL || '');
  if (url.origin!=='https://www.siliquantatechnologies.com' || url.pathname!=='/api/jobs/email-campaigns' ||
      url.username || url.password || url.search || url.hash) throw new Error('Invalid scheduler destination');
  const intervalSeconds=positiveInt(env.CAMPAIGN_TICK_SECONDS,'CAMPAIGN_TICK_SECONDS',{min:5,max:3600,defaultValue:10});
  const controller=new AbortController();
  process.once('SIGTERM',()=>controller.abort());
  process.once('SIGINT',()=>controller.abort());
  await runCampaignTimer({intervalSeconds,signal:controller.signal,
    tick:async()=>{
      const result=await fetch(url,{method:'POST',redirect:'error',headers:{Authorization:'Bearer '+env.CAMPAIGN_JOB_SECRET},
        signal:AbortSignal.any([controller.signal,AbortSignal.timeout(55_000)])});
      if (!result.ok) return {status:'unavailable'};
      return {status:'checked'};
    },
    report:result=>{ if (result.status==='unavailable') console.error('Campaign scheduler check failed.'); }
  });
}
