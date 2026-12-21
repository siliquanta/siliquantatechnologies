const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const validation=readFileSync('src/lib/campaign-drafts/validation.ts','utf8');
const exportsTest={};
vm.runInNewContext(ts.transpileModule(validation,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:exportsTest,Buffer,Date,Error,Set});
const {normalizeEmail,parseRecipients,parseRecipientCsv,validMessage,parseSchedule}=exportsTest;
test('recipient parsing normalizes, deduplicates and rejects unsafe addresses',()=>{
  assert.equal(normalizeEmail(' User@Example.com '),'user@example.com');
  assert.deepEqual(Array.from(parseRecipients('email\nA@example.com, a@example.com\nB@example.org')),['a@example.com','b@example.org']);
  for(const value of ['a@example.com\r\nBcc: evil@example.com','bad','x@host','a..b@example.com'])assert.throws(()=>parseRecipients(value));
});
test('CSV extracts the email column, handles quotes and deduplicates',()=>{
  assert.deepEqual(Array.from(parseRecipientCsv('\uFEFFName,Email Address,Notes\r\n"First, Last",A@example.com,"line one\nline two"\r\nSecond,a@example.com,"quoted ""note"""\r\nThird,b@example.com,ok')),['a@example.com','b@example.com']);
  assert.deepEqual(Array.from(parseRecipientCsv('"a@example.com"\nb@example.org')),['a@example.com','b@example.org']);
  for(const input of ['Name,Phone\nA,123','Name,Email\nA,invalid','Name,Email\nA','Email\n"unterminated'])assert.throws(()=>parseRecipientCsv(input));
});
test('test delivery needs production and SMTP setup, not an environment allowlist',()=>{
  const runtime=readFileSync('src/lib/campaign-drafts/runtime.ts','utf8');
  const configSource=runtime.slice(runtime.indexOf('export function config()'),runtime.indexOf('export const hashToken'));
  const runtimeExports={};
  const env={VERCEL_ENV:'production',CAMPAIGN_RUNTIME_DATABASE_URL:'configured',CAMPAIGN_SMTP_PASSWORD:'configured',CAMPAIGN_UNSUBSCRIBE_SECRET:'x'.repeat(32)};
  vm.runInNewContext(ts.transpileModule(configSource,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{exports:runtimeExports,process:{env}});
  assert.equal(runtimeExports.config().test,true);
  assert.equal(runtimeExports.config().live,false);
  env.VERCEL_ENV='preview';
  assert.equal(runtimeExports.config().test,false);
  env.VERCEL_ENV='production';
  delete env.CAMPAIGN_SMTP_PASSWORD;
  assert.equal(runtimeExports.config().test,false);
});
test('subject injection and oversized body rejected',()=>{
  assert.equal(validMessage('Test','Hello'),true);
  assert.equal(validMessage('x\r\nBcc: bad@example.com','Hello'),false);
  assert.equal(validMessage('Test','é'.repeat(30001)),false);
});
test('schedule explicitly uses IST and rejects past dates',()=>{
  assert.equal(parseSchedule('2099-01-01T10:00').toISOString(),'2099-01-01T04:30:00.000Z');
  assert.throws(()=>parseSchedule('2020-01-01T10:00'));
  assert.throws(()=>parseSchedule('not a date'));
});
test('campaign migrations, idempotence, scheduling, claim uniqueness, shared quota and suppression',async()=>{
  const {PGlite}=require('@electric-sql/pglite');
  const db=new PGlite();
  try{
    for(const f of ['027_campaign_delivery.sql','028_campaign_scheduler.sql','030_campaign_admissions_drafts.sql','031_campaign_runtime.sql','031_campaign_runtime.sql'])await db.exec(readFileSync('db/'+f,'utf8'));
    await db.exec('CREATE ROLE campaign_runtime');
    await db.exec(readFileSync('db/032_campaign_scheduler_health.sql','utf8'));
    await db.exec(readFileSync('db/032_campaign_scheduler_health.sql','utf8'));
    let heartbeat=await db.query('SELECT count(*)::int n FROM campaign_mail.scheduler_health');assert.equal(heartbeat.rows[0].n,0);
    await db.exec("INSERT INTO campaign_mail.scheduler_health(singleton,last_seen) VALUES(true,now()) ON CONFLICT(singleton) DO UPDATE SET last_seen=excluded.last_seen");
    heartbeat=await db.query("SELECT last_seen>now()-interval '45 minutes' healthy FROM campaign_mail.scheduler_health");assert.equal(heartbeat.rows[0].healthy,true);
    await db.exec("INSERT INTO campaign_mail.recipients(email,consent_at,consent_source,unsubscribe_token_hash) VALUES ('qa@example.test',now()-interval '1 day','test',decode(repeat('ab',32),'hex')); INSERT INTO campaign_mail.campaigns(subject,body,state,approved_at,approved_by,start_at) VALUES ('Test','Hello','approved',now(),'qa',now()+interval '1 day'); INSERT INTO campaign_mail.queue(campaign_id,email) VALUES (1,'qa@example.test')");
    let r=await db.query('SELECT * FROM campaign_mail.claim_one(2400,8)');assert.equal(r.rows.length,0,'future campaigns cannot send');
    await db.exec('UPDATE campaign_mail.campaigns SET start_at=now()');
    r=await db.query('SELECT * FROM campaign_mail.claim_one(2400,8)');assert.equal(r.rows.length,1);
    r=await db.query('SELECT * FROM campaign_mail.claim_one(2400,8)');assert.equal(r.rows.length,0,'in-flight claim not duplicated');
    r=await db.query("SELECT campaign_mail.reserve_test('qa@example.test',2400,8) id");assert.equal(r.rows[0].id,null,'test shares campaign throttle');
    await db.exec("UPDATE campaign_mail.queue SET state='accepted'; SELECT campaign_mail.unsubscribe(decode(repeat('ab',32),'hex'));");
    r=await db.query('SELECT count(*) n FROM campaign_mail.suppressions');assert.equal(Number(r.rows[0].n),1);
    await db.exec("INSERT INTO campaign_mail.campaigns(subject,body,state,approved_at,approved_by) VALUES ('Later','Hello','approved',now(),'qa'); INSERT INTO campaign_mail.queue(campaign_id,email) VALUES (2,'qa@example.test')");
    await db.query('SELECT * FROM campaign_mail.claim_one(2400,8)');
    r=await db.query('SELECT state FROM campaign_mail.queue WHERE campaign_id=2');assert.equal(r.rows[0].state,'skipped');
  }finally{await db.close()}
});

const batchExports={};
vm.runInNewContext(ts.transpileModule(readFileSync('src/lib/campaign-drafts/batch.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:batchExports,Set,performance:{now:()=>0},setTimeout});
const {runCampaignBatch,CAMPAIGN_BATCH_MAX,CAMPAIGN_GAP_SECONDS,CAMPAIGN_BATCH_START_BUDGET_MS}=batchExports;
function fakeClock(){let t=0;return {now:()=>t,sleep:async ms=>{t+=ms;},advance:ms=>{t+=ms;}};}
test('fast batch stops at 20 and respects gap between attempts',async()=>{
  const clock=fakeClock(),starts=[];
  const counts=await runCampaignBatch(async()=>{starts.push(clock.now());return 'accepted';},clock);
  assert.equal(counts.accepted,20);assert.equal(CAMPAIGN_BATCH_MAX,20);
  assert.ok(starts.every((t,i)=>!i||t-starts[i-1]>=CAMPAIGN_GAP_SECONDS*1000));
});
test('slow SMTP reduces batch size and preserves function deadline headroom',async()=>{
  const clock=fakeClock(),starts=[];
  const counts=await runCampaignBatch(async()=>{starts.push(clock.now());clock.advance(30_000);return 'accepted';},clock);
  assert.ok(counts.accepted<20);assert.ok(starts.every(t=>t<CAMPAIGN_BATCH_START_BUDGET_MS));
  assert.ok(clock.now()<300_000);
});
test('empty queue, temporary rejection, paused or unknown attempt stops batch promptly',async()=>{
  for(const result of ['idle','queued','review','paused','disabled']){
    const clock=fakeClock();let calls=0;
    const counts=await runCampaignBatch(async()=>{calls++;return result;},clock);
    assert.equal(calls,1);assert.equal(counts[result],1);assert.equal(clock.now(),0);
  }
});
test('time already spent on scheduler heartbeat counts against batch budget',async()=>{
  const clock=fakeClock();clock.advance(CAMPAIGN_BATCH_START_BUDGET_MS);
  let calls=0;await runCampaignBatch(async()=>{calls++;return 'accepted';},clock,0);
  assert.equal(calls,0);
});

function loadTemplateModule(name,cache=new Map()){
  if(cache.has(name))return cache.get(name);
  const e={};cache.set(name,e);
  vm.runInNewContext(ts.transpileModule(readFileSync('src/lib/campaign-drafts/'+name+'.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,{
    exports:e,Buffer,URL,require:(m)=>{if(m==='server-only')return {};if(m==='sharp')return require('sharp');if(!m.startsWith('./'))throw Error('Unexpected import');return loadTemplateModule(m.slice(2),cache);}
  });return e;
}
const brand=loadTemplateModule('branded-template');
const format=loadTemplateModule('message-format').formatCampaignMessage;
const demoUnsubscribe='https://www.siliquantatechnologies.com/api/campaign-unsubscribe?token='+ 'A'.repeat(43);
test('approved branded preset produces two inline PNGs, accessible HTML, text fallback and one real unsubscribe URL',()=>{
  const crypto=require('node:crypto');
  const mail=format(brand.BRANDED_BODY,demoUnsubscribe,false,undefined,brand.DEFAULT_BRANDING);
  assert.equal(mail.attachments.length,2);
  assert.deepEqual(Array.from(mail.attachments,x=>x.cid),[brand.LOGO_CID,brand.BANNER_CID]);
  for(const a of mail.attachments){
    assert.equal(a.contentDisposition,'inline');
    assert.equal(a.contentType,'image/png');
    assert.equal(a.content.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    assert.ok(a.content.length<200_000);
  }
  assert.equal(crypto.createHash('sha256').update(mail.attachments[0].content).digest('hex'),'8be140c80956cc4df1f00c218d5592983fc4a73c2fbe024d88d0d6e983f5804e');
  assert.equal(crypto.createHash('sha256').update(mail.attachments[1].content).digest('hex'),'6d2853e7413366b59b160e0e8b643eaf4ffe0527fb6242408087ff52e9053ee0');
  assert.ok(mail.html.indexOf('cid:'+brand.LOGO_CID)<mail.html.indexOf('cid:'+brand.BANNER_CID));
  assert.ok(mail.html.indexOf('cid:'+brand.BANNER_CID)<mail.html.indexOf('Hello,'));
  assert.match(mail.html,/alt="100% Placement Assistance/);
  assert.equal(mail.html.split(demoUnsubscribe).length,2);
  assert.equal(mail.text.split(demoUnsubscribe).length,2);
  assert.equal(mail.headers['List-Unsubscribe'],'<'+demoUnsubscribe+'>');
  assert.equal(mail.headers['List-Unsubscribe-Post'],'List-Unsubscribe=One-Click');
  assert.ok(!mail.html.includes('unsubscribe-preview')&&!mail.html.includes('data:image'));
  assert.throws(()=>format(brand.BRANDED_BODY,'https://evil.example/"><script>',false,undefined,brand.DEFAULT_BRANDING));
});
test('plain messages stay plain; edited or injected text never becomes HTML',()=>{
  for(const body of ['Hello','<script>alert(1)</script>',brand.BRANDED_BODY+'<img onerror=alert(1)>']){
    const mail=format(body,demoUnsubscribe,false);
    assert.equal(mail.html,undefined);assert.equal(mail.attachments,undefined);
    assert.equal(mail.text,body+'\n\nUnsubscribe from marketing emails: '+demoUnsubscribe);
  }
  const rich=format('<script>alert(1)</script>\n\nVisit https://www.siliquantatechnologies.com/',demoUnsubscribe,false,undefined,brand.DEFAULT_BRANDING);
  assert.ok(rich.html.includes('&lt;script&gt;')&&!rich.html.includes('<script>'));
  assert.ok(rich.html.includes('href="https://www.siliquantatechnologies.com/"'));
});
test('test emails retain test notice and omit unsubscribe; optional PDF stays a separate attachment',()=>{
  const pdf=Buffer.from('%PDF-example\n%%EOF');
  const mail=format(brand.BRANDED_BODY,demoUnsubscribe,true,pdf,brand.DEFAULT_BRANDING);
  assert.match(mail.text,/This is a delivery test/);assert.match(mail.html,/This is a delivery test/);
  assert.equal(mail.headers,undefined);assert.ok(!mail.html.includes(demoUnsubscribe));
  assert.equal(mail.attachments.length,3);assert.equal(mail.attachments[2].contentType,'application/pdf');
  assert.equal(mail.attachments[2].content,pdf);
  assert.match(brand.renderBrandedHtml({kind:'preview-test'},brand.BRANDED_BODY,brand.DEFAULT_BRANDING),/This is a delivery test/);
});
test('offline Nodemailer build has multipart related, alternative, both Content-IDs, and optional PDF',async()=>{
  const smtp=require('nodemailer').createTransport({streamTransport:true,buffer:true,newline:'unix'});
  const mail=format(brand.BRANDED_BODY,demoUnsubscribe,false,Buffer.from('%PDF-example\n%%EOF'),brand.DEFAULT_BRANDING);
  const result=await smtp.sendMail({from:'enquiries@siliquantatechnologies.com',to:'synthetic@example.test',subject:'Offline verification',...mail});
  const mime=result.message.toString();
  for(const type of ['multipart/alternative','multipart/related','multipart/mixed','image/png','application/pdf'])assert.ok(mime.includes(type),type);
  assert.ok(mime.includes('Content-ID: <'+brand.LOGO_CID+'>'));assert.ok(mime.includes('Content-ID: <'+brand.BANNER_CID+'>'));
  assert.equal((mime.match(/Content-Disposition: inline/g)||[]).length,2);
  assert.ok(mime.includes('List-Unsubscribe-Post: List-Unsubscribe=One-Click'));
  assert.ok(result.message.length<400000);
  smtp.close();
});

test('hybrid mode supports independent logo/banner selection, custom message and safe alternative text',()=>{
  const newBrand={version:1,logo:null,banner:{...brand.DEFAULT_BRANDING.logo,alt:'New banner "><script>'}};
  const msg=format('Edited message',demoUnsubscribe,false,undefined,newBrand);
  assert.equal(msg.attachments.length,1);
  assert.equal(msg.attachments[0].cid,brand.BANNER_CID);
  assert.ok(msg.html.includes('Edited message')&&msg.html.includes('&quot;&gt;&lt;script&gt;'));
  assert.ok(!msg.html.includes('cid:'+brand.LOGO_CID)&&!msg.html.includes('<script>'));
  assert.ok(msg.text.includes('Edited message'));
  const noImages=format('HTML without images',demoUnsubscribe,false,undefined,brand.EMPTY_BRANDING);
  assert.ok(noImages.html.includes('HTML without images'));assert.equal(noImages.attachments,undefined);
  assert.throws(()=>format('Bad image',demoUnsubscribe,false,undefined,{version:1,logo:{png:'data:image/svg+xml;base64,abcd',alt:'bad'},banner:null}));
  assert.throws(()=>format('Bad alt',demoUnsubscribe,false,undefined,{version:1,logo:{...brand.DEFAULT_BRANDING.logo,alt:''},banner:null}));
});
test('additive hybrid migration preserves old drafts, stores and retrieves images, and survives repeat application',async()=>{
  const {PGlite}=require('@electric-sql/pglite');const db=new PGlite();
  try{
    await db.exec(readFileSync('db/027_campaign_delivery.sql','utf8'));
    await db.exec("INSERT INTO campaign_mail.campaigns(subject,body) VALUES ('Old','Plain message')");
    for(let i=0;i<2;i++)await db.exec(readFileSync('db/039_campaign_hybrid_branding.sql','utf8'));
    const old=(await db.query('SELECT subject,body,branding_json FROM campaign_mail.campaigns WHERE id=1')).rows[0];
    assert.equal(old.body,'Plain message');assert.equal(old.branding_json,null);
    await db.query("INSERT INTO campaign_mail.campaigns(subject,body,branding_json) VALUES ('New','Editable body',$1::jsonb)",[JSON.stringify(brand.DEFAULT_BRANDING)]);
    const saved=(await db.query('SELECT body,branding_json FROM campaign_mail.campaigns WHERE id=2')).rows[0];
    assert.equal(saved.body,'Editable body');assert.equal(saved.branding_json.banner.png,brand.DEFAULT_BRANDING.banner.png);
    await db.query("UPDATE campaign_mail.campaigns SET branding_json=NULL WHERE id=2 AND state='draft'");
    assert.equal((await db.query('SELECT branding_json FROM campaign_mail.campaigns WHERE id=2')).rows[0].branding_json,null);
    await assert.rejects(db.query("UPDATE campaign_mail.campaigns SET branding_json=$1::jsonb WHERE id=2",[JSON.stringify({oversize:'x'.repeat(850001)})]));
  }finally{await db.close()}
});

test('server validates actual image bytes, normalizes PNG and rejects malformed or oversized data',async()=>{
  const {validateBranding}=loadTemplateModule('image-validation');
  const sharp=require('sharp');
  const png=await sharp({create:{width:160,height:60,channels:3,background:'#123456'}}).png().toBuffer();
  const custom={version:1,logo:null,banner:{png:png.toString('base64'),alt:'Test banner'}};
  const saved=await validateBranding(JSON.stringify(custom));
  assert.equal(saved.banner.alt,'Test banner');assert.equal(saved.logo,null);
  const meta=await sharp(Buffer.from(saved.banner.png,'base64')).metadata();
  assert.equal(meta.format,'png');assert.equal(meta.width,160);assert.equal(meta.height,60);
  await assert.rejects(validateBranding(JSON.stringify({version:1,logo:null,banner:{png:Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),Buffer.from('broken PNG')]).toString('base64'),alt:'test'}})));
  await assert.rejects(validateBranding('x'.repeat(850001)));
  assert.equal(await validateBranding(''),null);
});

test('single upload preset is one replaceable header, without any fixed logo',async()=>{
  const {validateBranding}=loadTemplateModule('image-validation');
  const one=await validateBranding(JSON.stringify(brand.DEFAULT_HEADER_BRANDING));
  assert.equal(one.logo,null);assert.ok(one.banner);
  const msg=format(brand.BRANDED_BODY,demoUnsubscribe,false,undefined,one);
  assert.equal(msg.attachments.length,1);assert.equal(msg.attachments[0].cid,brand.BANNER_CID);
  assert.ok(!msg.html.includes('cid:'+brand.LOGO_CID));assert.ok(msg.html.includes('cid:'+brand.BANNER_CID));
  assert.ok(msg.html.indexOf('cid:'+brand.BANNER_CID)<msg.html.indexOf('Hello,'));
  await assert.rejects(validateBranding(JSON.stringify(brand.DEFAULT_BRANDING)));
  const removed=await validateBranding(JSON.stringify(brand.EMPTY_BRANDING));
  assert.equal(format('No image',demoUnsubscribe,false,undefined,removed).attachments,undefined);
});
