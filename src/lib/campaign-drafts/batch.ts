// Keep one worker sequential; PostgreSQL enforces the same minimum gap globally.
export const CAMPAIGN_ATTEMPT_CAP = 2400;
export const CAMPAIGN_GAP_SECONDS = 8;
export const CAMPAIGN_BATCH_MAX = 20;
// Leave 135 seconds of the 300-second function limit for the final attempt,
// database/network latency and response. Never begin a new attempt past this.
export const CAMPAIGN_BATCH_START_BUDGET_MS = 165_000;
type Clock = { now:()=>number; sleep:(ms:number)=>Promise<void> };
const clock:Clock = { now:()=>performance.now(), sleep:ms=>new Promise(resolve=>setTimeout(resolve,ms)) };
const stopResults = new Set(['idle','disabled','review','queued','paused']);

export async function runCampaignBatch(processOne:()=>Promise<string>, time:Clock=clock, started=time.now()) {
  const counts:Record<string,number>={};
  const gap=CAMPAIGN_GAP_SECONDS*1000;
  for(let i=0;i<CAMPAIGN_BATCH_MAX;i++){
    if(time.now()-started>=CAMPAIGN_BATCH_START_BUDGET_MS)break;
    const result=await processOne();
    counts[result]=(counts[result]||0)+1;
    if(stopResults.has(result)||i+1===CAMPAIGN_BATCH_MAX)break;
    // Wait after the preceding attempt completes (not just after it starts).
    // This provides a conservative global claim cadence even with DB latency.
    if(time.now()-started+gap>=CAMPAIGN_BATCH_START_BUDGET_MS)break;
    await time.sleep(gap);
  }
  return counts;
}
