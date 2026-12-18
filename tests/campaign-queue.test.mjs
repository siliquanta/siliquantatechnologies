import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {processOne,recipientToken} from '../src/lib/campaigns/worker.mjs';
import {recordConsent,suppressAddress,createCampaignDraft,scheduleDraft,changeCampaignState,metrics} from '../src/lib/campaigns/admin-data.mjs';
import {applyUnsubscribe} from '../src/lib/campaigns/unsubscribe.mjs';

const secret='t'.repeat(48);
const config={perDay:4,minGapSeconds:5,unsubscribeSecret:secret,postalAddress:'123 Synthetic Avenue, Test City'};

test('isolated PostgreSQL queue: scheduling, limits, personalization, retries, suppression, and metrics',async()=>{
  const {PGlite}=await import(process.env.CAMPAIGN_TEST_PGLITE ?? '@electric-sql/pglite');
  const embedded=new PGlite();
  try {
    for (const name of ['027_campaign_delivery.sql','028_campaign_scheduler.sql']) {
      await embedded.exec(await readFile(new URL('../db/'+name,import.meta.url),'utf8'));
    }
    const query=async(...args)=>{
      const result=await embedded.query(...args);
      return {...result,rowCount:result.affectedRows ?? result.rows.length};
    };
    const db={query,connect:async()=>({query,release(){}})};
    const q=(...args)=>db.query(...args);
    const contacts=['a','b','c','d','e','f','g','h'].map(ch=>ch+'@example.test');
    for (const email of contacts) assert.equal(await recordConsent(db,{email,name:'Sahana Test',
      consentAt:new Date(Date.now()-86_400_000),consentSource:'synthetic opted-in fixture',confirmed:true},secret),true);
    assert.equal(await recordConsent(db,{email:'A@example.test',consentAt:new Date(0),consentSource:'duplicate test',confirmed:true},secret),false);
    await suppressAddress(db,' B@EXAMPLE.TEST ');
    await assert.rejects(createCampaignDraft(db,{subject:'Invalid',body:'Draft',recipientList:'b@example.test\nx@example.test'}),/eligible/);
    assert.equal((await q('SELECT count(*)::int AS n FROM campaign_mail.campaigns')).rows[0].n,0);
    const draft=await createCampaignDraft(db,{subject:'Hi {{first_name}}',body:'Personal note',recipientList:'a@example.test\nA@example.test\nc@example.test\nd@example.test\ne@example.test\nf@example.test\ng@example.test\nh@example.test'});
    assert.equal((await q('SELECT count(*)::int AS n FROM campaign_mail.queue')).rows[0].n,7);
    const noSend=()=>assert.fail('not eligible to deliver');
    assert.equal((await processOne(db,config,noSend)).status,'idle');
    assert.equal(await scheduleDraft(db,draft,new Date(Date.now()+3_600_000),'test-admin',false),false);
    assert.equal(await scheduleDraft(db,draft,new Date(Date.now()+3_600_000),'test-admin',true),true);
    assert.equal((await processOne(db,config,noSend)).status,'idle');
    await q("UPDATE campaign_mail.campaigns SET start_at=now()-interval '1 second'");
    assert.equal(await changeCampaignState(db,draft,'pause'),true);
    assert.equal((await processOne(db,config,noSend)).status,'idle');
    assert.equal(await changeCampaignState(db,draft,'resume'),true);
    const unsubscribeToken=recipientToken(secret,'c@example.test');
    for (let i=0;i<2;i++) assert.equal((await applyUnsubscribe(new Request('https://example.test',{method:'POST',
      body:'List-Unsubscribe=One-Click',headers:{'Content-Type':'application/x-www-form-urlencoded'}}),unsubscribeToken,()=>db)).status,200);
    let accepted=0;
    const deliver=async({raw,envelope})=>{
      assert.deepEqual(envelope.to,['a@example.test']);
      assert.match(raw.toString(),/Subject: Hi Sahana/);
      accepted++;
      return {accepted:envelope.to};
    };
    const race=await Promise.all([processOne(db,config,deliver),processOne(db,config,deliver)]);
    assert.deepEqual(race.map(x=>x.status).sort(),['accepted','idle']);
    assert.equal(accepted,1);
    assert.equal((await processOne(db,config,noSend)).status,'idle'); // persisted spacing
    const elapsed=()=>q("UPDATE campaign_mail.attempts SET started_at=now()-interval '30 seconds'");
    await elapsed();
    const temp=()=>{throw {responseCode:451,command:'DATA'};};
    assert.equal((await processOne(db,config,temp)).status,'queued');
    await elapsed();
    assert.equal((await processOne(db,config,noSend)).status,'idle'); // persisted global provider cooldown
    await q("UPDATE campaign_mail.queue SET due_at=now()-interval '2 seconds' WHERE email='d@example.test'");
    const reject=()=>{throw {responseCode:550,command:'RCPT TO',response:'550 5.1.1 test unknown'};};
    assert.equal((await processOne(db,config,reject)).status,'failed');
    assert.equal((await q("SELECT reason FROM campaign_mail.suppressions WHERE email='d@example.test'")).rows[0].reason,'hard_bounce');
    await elapsed();
    const unknown=()=>{throw {code:'ETIMEDOUT',command:'DATA'};};
    assert.equal((await processOne(db,config,unknown)).status,'review');
    await elapsed();
    assert.equal((await processOne(db,config,noSend)).status,'idle'); // four reservations exhausted actual worker test budget
    const dashboard=await metrics(db,{CAMPAIGN_MAX_PER_24H:'4'});
    assert.deepEqual([dashboard.sent,dashboard.failed,dashboard.pending,dashboard.unsubscribed,dashboard.suppressed,dashboard.review,dashboard.remaining],[1,1,3,1,3,1,0]);
    await q("UPDATE campaign_mail.attempts SET started_at=now()-interval '25 hours'");
    const claim=(await q('SELECT * FROM campaign_mail.claim_one(4,5)')).rows[0];
    assert.equal(claim.email,'f@example.test');
    await q("UPDATE campaign_mail.queue SET claimed_at=now()-interval '6 minutes' WHERE state='sending'");
    await q("UPDATE campaign_mail.attempts SET started_at=now()-interval '30 seconds' WHERE queue_id=$1",[claim.job_id]);
    const next=(await q('SELECT * FROM campaign_mail.claim_one(4,5)')).rows[0];
    assert.equal(next.email,'g@example.test');
    assert.equal((await q("SELECT state FROM campaign_mail.queue WHERE email='f@example.test'")).rows[0].state,'review');
    await assert.rejects(q('INSERT INTO campaign_mail.queue(campaign_id,email) VALUES($1,$2)',[draft,'a@example.test']),/duplicate key/);
    assert.equal(await changeCampaignState(db,draft,'pause'),true);
    assert.equal(await changeCampaignState(db,draft,'stop'),true);
    assert.equal((await processOne(db,config,noSend)).status,'idle');
  } finally { await embedded.close(); }
});
