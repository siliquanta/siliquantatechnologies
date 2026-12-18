import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {campaignMessage,renderCampaignMessage,smtpOutcome,liveCampaignConfig,validatedBrochure} from '../src/lib/campaigns/hostinger.mjs';
import {campaignBudget,campaignDatabaseConfig,jobAuthorized} from '../src/lib/campaigns/config.mjs';
import {processCampaignTick,recipientToken,tokenHash} from '../src/lib/campaigns/worker.mjs';
import {applyUnsubscribe,showUnsubscribe} from '../src/lib/campaigns/unsubscribe.mjs';
import {campaignJob} from '../src/lib/campaigns/job.mjs';
import {runCampaignTimer} from '../src/lib/campaigns/timer.mjs';

const secret='z'.repeat(48);
const config={VERCEL_ENV:'production',CAMPAIGN_MANAGER_ENABLED:'1',CAMPAIGN_DELIVERY_MODE:'hostinger',CAMPAIGN_LIVE_APPROVED:'true',
  CAMPAIGN_POLICY_APPROVED:'true',CAMPAIGN_UNSUBSCRIBE_VERIFIED:'true',CAMPAIGN_MAILBOX_LIMITS_VERIFIED:'true',
  CAMPAIGN_SMTP_USER:'enquiries@siliquantatechnologies.com',CAMPAIGN_SMTP_PASSWORD:'synthetic-only',
  CAMPAIGN_UNSUBSCRIBE_SECRET:secret,CAMPAIGN_SENDER_POSTAL_ADDRESS:'12 Synthetic Avenue, Test City',
  CAMPAIGN_DATABASE_URL:'postgresql://unused@campaign.example.test/campaign',CAMPAIGN_DATABASE_ISOLATED:'true'};
const token=recipientToken(secret,'student@example.test');
const url='https://www.siliquantatechnologies.com/email/unsubscribe/'+token;
const fixture={id:17,email:'student@example.test',displayName:'Sahana Test',subject:'Hello {{first_name}}',body:'Hi {{first_name}}',
  unsubscribeUrl:url,postalAddress:config.CAMPAIGN_SENDER_POSTAL_ADDRESS};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

describe('Campaign transport and security',()=>{
  it('fails closed on preview, default and every approval gate',async()=>{
    assert.equal(liveCampaignConfig({}),null);
    assert.deepEqual(await processCampaignTick(null,{...config,VERCEL_ENV:'preview'}),{status:'disabled',attempted:0});
    for(const key of ['CAMPAIGN_LIVE_APPROVED','CAMPAIGN_POLICY_APPROVED','CAMPAIGN_UNSUBSCRIBE_VERIFIED','CAMPAIGN_MAILBOX_LIMITS_VERIFIED']) {
      assert.equal(liveCampaignConfig({...config,[key]:'false'}),null,key);
    }
    assert.throws(()=>liveCampaignConfig({...config,CAMPAIGN_SENDER_POSTAL_ADDRESS:''}));
  });
  it('defaults to 2,400 and makes no assumption about an hourly provider limit',()=>{
    assert.deepEqual(campaignBudget({}),{perDay:2400,minGapSeconds:36});
    assert.deepEqual(campaignBudget({CAMPAIGN_MAX_PER_24H:'2000',CAMPAIGN_MIN_GAP_SECONDS:'10',CAMPAIGN_MAX_PER_HOUR:'unneeded'}),{perDay:2000,minGapSeconds:10});
    assert.throws(()=>campaignBudget({CAMPAIGN_MAX_PER_24H:'2401'}));
    assert.throws(()=>campaignBudget({CAMPAIGN_MIN_GAP_SECONDS:'4'}));
  });
  it('blocks same app database including pooled aliases and TLS query overrides',()=>{
    assert.throws(()=>campaignDatabaseConfig({...config,CAMPAIGN_DATABASE_URL:'postgresql://different@campaign-pooler.example.test/campaign',
      DATABASE_URL:'postgresql://old@campaign.example.test/campaign?sslmode=require'}));
    assert.throws(()=>campaignDatabaseConfig({...config,CAMPAIGN_DATABASE_URL:config.CAMPAIGN_DATABASE_URL+'?sslmode=disable'}));
    assert.equal(campaignDatabaseConfig({...config,CAMPAIGN_DATABASE_ISOLATED:'false'}),null);
  });
  it('personalizes one address with explicit envelope, approved PDF and compliant footer',async()=>{
    const pdf=Buffer.from('%PDF-1.7\n% synthetic\n%%EOF\n');
    const result=await renderCampaignMessage({...fixture,attachment:pdf,attachmentHash:sha(pdf)});
    assert.deepEqual(result.envelope.to,['student@example.test']);
    const mime=result.raw.toString();
    assert.match(mime,/From: Siliquanta Technologies <enquiries@siliquantatechnologies\.com>/);
    assert.match(mime,/Reply-To: enquiries@siliquantatechnologies\.com/);
    assert.match(mime,/Subject: Hello Sahana/);
    assert.match(mime,/Hi Sahana/);
    assert.match(mime,/12 Synthetic Avenue/);
    assert.match(mime,/List-Unsubscribe-Post: List-Unsubscribe=One-Click/);
    assert.match(mime,/application\/pdf/);
    assert.match(mime,/Message-ID: <campaign-17@siliquantatechnologies\.com>/);
    assert.match(campaignMessage({...fixture,displayName:null}).text,/Hi there/);
  });
  it('rejects injected recipients, invalid urls and unapproved or oversized PDF attachments',()=>{
    for(const change of [{email:'a@example.test,b@example.test'},{subject:'Header\r\nBcc: x'},
      {unsubscribeUrl:'https://elsewhere.test/unsubscribe'}, {unsubscribeUrl:url+'?query=1'},
      {attachment:Buffer.from('not-PDF')},{attachment:Buffer.from('%PDF-1.7\n%%EOF\n'),attachmentHash:'0'.repeat(64)},
      {attachment:Buffer.alloc(25_000_001)}]) assert.throws(()=>campaignMessage({...fixture,...change}));
  });
  it('validates exactly 25 MB and accounts for base64 expansion at max attachment size',async()=>{
    const pdf=Buffer.alloc(25_000_000,65); pdf.write('%PDF-1.7\n'); pdf.write('\n%%EOF\n',pdf.length-7);
    assert.equal(validatedBrochure(pdf,sha(pdf)).length,25_000_000);
    const {raw}=await renderCampaignMessage({...fixture,attachment:pdf,attachmentHash:sha(pdf)});
    assert.ok(raw.length>25_000_000 && raw.length<=35_000_000);
  });
  it('retries definite temporary rejections only, quarantines uncertain DATA, and separates hard bounces',()=>{
    assert.deepEqual(smtpOutcome({responseCode:451,command:'DATA'},1),{state:'queued',reason:'smtp_temporary',delaySeconds:60});
    assert.equal(smtpOutcome({responseCode:421},4).state,'failed');
    assert.equal(smtpOutcome({responseCode:550},1).reason,'smtp_rejected');
    assert.equal(smtpOutcome({responseCode:550,command:'RCPT TO',response:'550 5.1.1 no such recipient'},1).reason,'hard_bounce');
    assert.equal(smtpOutcome({responseCode:535,code:'EAUTH'},1).state,'review');
    assert.equal(smtpOutcome({command:'DATA',code:'ETIMEDOUT'},1).state,'review');
  });
  it('authenticates the job and never calls the DB in preview even with the right token',async()=>{
    const headers={Authorization:'Bearer '+secret};
    assert.equal(jobAuthorized(headers.Authorization,secret),true);
    const a=await campaignJob(new Request('https://example.test',{method:'POST'}),{CAMPAIGN_JOB_SECRET:secret},()=>assert.fail());
    assert.equal(a.status,401);
    const b=await campaignJob(new Request('https://example.test',{method:'POST',headers}),{...config,CAMPAIGN_JOB_SECRET:secret,CAMPAIGN_SCHEDULER_APPROVED:'true',VERCEL_ENV:'preview'},()=>assert.fail());
    assert.deepEqual(await b.json(),{status:'disabled',attempted:0});
    assert.match(b.headers.get('cache-control'),/no-store/);
    const c=await campaignJob(new Request('https://example.test',{method:'POST',headers}),{...config,CAMPAIGN_JOB_SECRET:secret},()=>assert.fail());
    assert.deepEqual(await c.json(),{status:'disabled',attempted:0});
  });
  it('uses GET only for confirmation and validates POST body; never echoes token or email',async()=>{
    assert.match(await showUnsubscribe(token).text(),/method="post"/);
    assert.equal(showUnsubscribe('<script>').status,400);
    const request=(body)=>new Request(url,{method:'POST',body,headers:{'Content-Type':'application/x-www-form-urlencoded'}});
    assert.equal((await applyUnsubscribe(request('unexpected=1'),token,()=>assert.fail())).status,400);
    assert.equal((await applyUnsubscribe(request('a'.repeat(300)),token,()=>assert.fail())).status,413);
    let called=0;
    const result=await applyUnsubscribe(request('List-Unsubscribe=One-Click'),token,()=>({query:async(q,values)=>{
      called++;assert.match(q,/campaign_mail\.unsubscribe/);assert.deepEqual(values,[tokenHash(token)]);
    }}));
    assert.equal(called,1);
    const body=await result.text();
    assert.ok(!body.includes(token)&&!body.includes(fixture.email));
    assert.equal(result.headers.get('referrer-policy'),'no-referrer');
    assert.equal((await applyUnsubscribe(request('List-Unsubscribe=One-Click'),token,()=>null)).status,503);
  });
  it('ticks on an automatic cadence without overlap and stops on abort',async()=>{
    const ctrl=new AbortController();
    let ticks=0,waits=0;
    await runCampaignTimer({signal:ctrl.signal,intervalSeconds:10,
      tick:async()=>{ticks++; if(ticks===3) ctrl.abort();return {status:'checked'};},
      wait:async(ms)=>{assert.equal(ms,10000);waits++;}});
    assert.equal(ticks,3);assert.equal(waits,2);
  });
});
