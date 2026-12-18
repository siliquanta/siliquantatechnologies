import { jobAuthorized } from './config.mjs';
import { liveCampaignConfig } from './hostinger.mjs';
import { processCampaignTick } from './worker.mjs';

function reply(status,data) {
  return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'}});
}

export async function campaignJob(request,env,getDb) {
  if (!jobAuthorized(request.headers.get('authorization'),env.CAMPAIGN_JOB_SECRET)) return reply(401,{status:'unauthorized'});
  try {
    if (env.CAMPAIGN_SCHEDULER_APPROVED!=='true' || !liveCampaignConfig(env)) return reply(200,{status:'disabled',attempted:0});
    return reply(200,await processCampaignTick(getDb(),env));
  } catch {
    // Never echo provider output, recipient addresses, secrets, or database details.
    return reply(503,{status:'unavailable'});
  }
}
