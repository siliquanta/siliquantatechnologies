import { setTimeout as sleep } from 'node:timers/promises';

export async function runCampaignTimer({tick,signal,intervalSeconds,wait=sleep,report=()=>{}}) {
  while (!signal.aborted) {
    try {
      const result=await tick();
      report(result);
    } catch { report({status:'unavailable'}); }
    if (signal.aborted) break;
    try { await wait(intervalSeconds*1000,undefined,{signal}); }
    catch (error) { if (!signal.aborted) throw error; }
  }
}
