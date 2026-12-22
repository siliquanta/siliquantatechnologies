const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const ts=require('typescript'),vm=require('node:vm');
const exportsBatch={};
vm.runInNewContext(ts.transpileModule(readFileSync('src/lib/campaign-drafts/audience-batches.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:exportsBatch,Date,Map,Number});
const {groupAudienceBatches,batchRecipients,validBatchId}=exportsBatch;
const old='2026-12-21T10:51:10.922123Z',fresh='2026-12-22T05:40:25.875456Z';
const fixture=(prefix,n,batch_id)=>Array.from({length:n},(_,i)=>({email:prefix+i+'@example.test',consent_source:'synthetic consent',batch_id}));
const yesterday=fixture('old',240,old),today=fixture('new',200,fresh),audience=[...yesterday,...today];
test('import groups use distinct exact timestamps; filters cannot mix uploads',()=>{
  assert.equal(JSON.stringify(groupAudienceBatches(audience)),JSON.stringify([{id:fresh,count:200},{id:old,count:240}]));
  assert.equal(batchRecipients(audience,'').length,0);
  assert.equal(batchRecipients(audience,fresh).length,200);
  assert.equal(batchRecipients(audience,fresh,'old').length,0);
  assert.equal(batchRecipients(audience,old,'old12').length,11);
  assert.ok(batchRecipients(audience,fresh).every(a=>a.email.startsWith('new')));
  assert.equal(groupAudienceBatches([...today,{...today[0],batch_id:'2026-12-22T05:40:25.875457Z'}]).length,2);
  assert.equal(validBatchId(fresh),true);assert.equal(validBatchId(''),false);assert.equal(validBatchId('all'),false);
});
test('real SQL approval accepts only selected batch, rolls back mixed/suppressed lists and preserves paused history',async()=>{
  const {PGlite}=require('@electric-sql/pglite');const pg=new PGlite();
  try{
    for(const f of ['027_campaign_delivery.sql','028_campaign_scheduler.sql','030_campaign_admissions_drafts.sql','031_campaign_runtime.sql'])await pg.exec(readFileSync('db/'+f,'utf8'));
    for(const [rows,stamp] of [[yesterday,old],[today,fresh]])await pg.query("INSERT INTO campaign_mail.recipients(email,consent_at,consent_source,unsubscribe_token_hash) SELECT e,$2::timestamptz,'synthetic',decode(md5(e)||md5(e||'fixture'),'hex') FROM unnest($1::text[]) AS t(e)",[rows.map(r=>r.email),stamp]);
    await pg.exec("INSERT INTO campaign_mail.campaigns(subject,body,state,approved_at,approved_by,start_at) VALUES ('Mixed','Hello','paused',now(),'qa',now()); INSERT INTO campaign_mail.campaigns(subject,body) VALUES ('Fresh','Hello'); INSERT INTO campaign_mail.queue(campaign_id,email) SELECT 1,email FROM campaign_mail.recipients");
    const runtime=readFileSync('src/lib/campaign-drafts/runtime.ts','utf8');
    const source=runtime.slice(runtime.indexOf('export async function approveCampaign'),runtime.indexOf('export async function transition'));
    const exported={};const db={connect:async()=>({query:async(...args)=>{const r=await pg.query(...args);return {...r,rowCount:r.rows.length||r.affectedRows||0}},release(){}})};
    vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:exported,getRuntime:()=>db,config:()=>({live:true}),schedulerIsHealthy:async()=>true,validBatchId,cap:2400,Error,Date});
    const approve=exported.approveCampaign,start=new Date('2099-01-01T00:00:00Z');
    await assert.rejects(approve('2',[today[0].email,yesterday[0].email],start,'qa',fresh));
    await assert.rejects(approve('2',[today[0].email],start,'qa',''));
    await pg.query("UPDATE campaign_mail.recipients SET unsubscribed_at=now() WHERE email=$1",[today[0].email]);
    await assert.rejects(approve('2',[today[0].email,today[1].email],start,'qa',fresh));
    assert.equal(Number((await pg.query("SELECT count(*) n FROM campaign_mail.queue WHERE campaign_id=2")).rows[0].n),0);
    assert.equal((await pg.query("SELECT state FROM campaign_mail.campaigns WHERE id=2")).rows[0].state,'draft');
    await approve('2',today.slice(1).map(r=>r.email),start,'qa',fresh);
    assert.equal(Number((await pg.query("SELECT count(*) n FROM campaign_mail.queue WHERE campaign_id=2 AND email LIKE 'new%'")).rows[0].n),199);
    assert.equal(Number((await pg.query("SELECT count(*) n FROM campaign_mail.queue WHERE campaign_id=2 AND email LIKE 'old%'")).rows[0].n),0);
    assert.equal(Number((await pg.query("SELECT count(*) n FROM campaign_mail.queue WHERE campaign_id=1")).rows[0].n),440);
    assert.equal((await pg.query("SELECT state FROM campaign_mail.campaigns WHERE id=1")).rows[0].state,'paused');
    assert.equal(Number((await pg.query("SELECT count(*) n FROM campaign_mail.recipients")).rows[0].n),440);
    const b=await pg.query(`SELECT DISTINCT to_char(consent_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS batch_id FROM campaign_mail.recipients ORDER BY batch_id DESC`);
    assert.deepEqual(b.rows.map(r=>r.batch_id),[fresh,old]);
  }finally{await pg.close();}
});
