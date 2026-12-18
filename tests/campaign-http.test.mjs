import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recipientToken,tokenHash } from '../src/lib/campaigns/worker.mjs';

async function availablePort() {
  const server=createServer();
  await new Promise((res,rej)=>server.once('error',rej).listen(0,'127.0.0.1',res));
  const {port}=server.address();
  await new Promise((res,rej)=>server.close(error=>error?rej(error):res()));
  return port;
}

// Requires a local Next.js build and PGlite socket in optional QA tooling.
test('real local HTTP app: opt-out writes, job authorization and signed-out admin protection', {timeout:60_000},async()=>{
  const {PGlite}=await import(process.env.CAMPAIGN_TEST_PGLITE ?? '@electric-sql/pglite');
  const {PGLiteSocketServer}=await import(process.env.CAMPAIGN_TEST_PGLITE_SOCKET ?? '@electric-sql/pglite-socket');
  const db=await PGlite.create();
  const pgPort=await availablePort(),appPort=await availablePort();
  const socket=new PGLiteSocketServer({db,port:pgPort,host:'127.0.0.1'});
  let app,logs='';
  try {
    for (const name of ['027_campaign_delivery.sql','028_campaign_scheduler.sql']) {
      await db.exec(await readFile(new URL('../db/'+name,import.meta.url),'utf8'));
    }
    const email='http-qa@example.test',token=recipientToken('m'.repeat(48),email);
    await db.query(`INSERT INTO campaign_mail.recipients(email,consent_at,consent_source,unsubscribe_token_hash)
      VALUES ($1,now()-interval '1 day','synthetic test only',$2)`,[email,tokenHash(token)]);
    await socket.start();
    const key='r'.repeat(48);
    app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',String(appPort)],{
      env:{PATH:process.env.PATH,HOME:process.env.HOME,NEXT_TELEMETRY_DISABLED:'1',
        VERCEL_ENV:'preview',CAMPAIGN_MANAGER_PREVIEW:'1',CAMPAIGN_DATABASE_ISOLATED:'true',
        CAMPAIGN_DATABASE_URL:'postgresql://postgres@127.0.0.1:'+pgPort+'/postgres',
        CAMPAIGN_DELIVERY_MODE:'disabled',CAMPAIGN_LIVE_APPROVED:'false',CAMPAIGN_JOB_SECRET:key,
        CAMPAIGN_SCHEDULER_APPROVED:'false',CLERK_SECRET_KEY:'sk_test_ci_placeholder_not_a_real_secret',
        NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:'pk_test_ZXhhbXBsZS5jbGVyay5hY2NvdW50cy5kZXYk',NEXT_PUBLIC_SITE_URL:'https://example.invalid'},
      stdio:['ignore','pipe','pipe'],
    });
    for (const output of [app.stdout,app.stderr]) output.on('data',part=>{if(logs.length<8000) logs+=part;});
    const root='http://127.0.0.1:'+appPort;
    let started=false;
    for (let i=0;i<40&&!started;i++) {
      try { started=(await fetch(root+'/contact')).status===200; } catch { await sleep(250); }
    }
    assert.ok(started,logs);
    for (const path of ['/','/courses','/admissions','/contact']) assert.equal((await fetch(root+path)).status,200,path);
    const admin=await fetch(root+'/admin/email-campaigns',{redirect:'manual'});
    assert.equal(admin.status,307);
    assert.match(admin.headers.get('location'),/\/admin$/);
    assert.doesNotMatch(await admin.text(),/Campaign activity/);
    const job=root+'/api/jobs/email-campaigns';
    assert.equal((await fetch(job)).status,405);
    assert.equal((await fetch(job,{method:'POST'})).status,401);
    assert.deepEqual(await (await fetch(job,{method:'POST',headers:{Authorization:'Bearer '+key}})).json(),{status:'disabled',attempted:0});
    const unsubscribe=root+'/email/unsubscribe/'+token;
    const preview=await fetch(unsubscribe);
    assert.equal(preview.status,200);
    assert.equal(preview.headers.get('referrer-policy'),'no-referrer');
    assert.match(await preview.text(),/Unsubscribe from Siliquanta campaigns/);
    assert.equal((await db.query('SELECT unsubscribed_at FROM campaign_mail.recipients')).rows[0].unsubscribed_at,null);
    const post={method:'POST',body:new URLSearchParams({'List-Unsubscribe':'One-Click'})};
    for (let i=0;i<2;i++) {
      const r=await fetch(unsubscribe,post);
      assert.equal(r.status,200);
      assert.equal(r.headers.get('referrer-policy'),'no-referrer');
      const html=await r.text();
      assert.ok(!html.includes(email)&&!html.includes(token));
    }
    assert.deepEqual((await db.query('SELECT reason FROM campaign_mail.suppressions')).rows,[{reason:'unsubscribe'}]);
    assert.equal((await db.query('SELECT count(*)::int AS n FROM campaign_mail.attempts')).rows[0].n,0);
  } finally {
    if (app && app.exitCode===null) {
      const ended=once(app,'exit');
      app.kill('SIGTERM');
      await ended;
    }
    await socket.stop().catch(()=>{});
    await db.close();
  }
});
