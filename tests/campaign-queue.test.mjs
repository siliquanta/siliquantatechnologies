import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Run against a disposable embedded PostgreSQL instance (never an app DB).
// Install PGlite in an isolated test-tools location and supply its entry point.
test('queue reserves quota, excludes withheld recipients and quarantines stale claims', async () => {
  const { PGlite } = await import(process.env.CAMPAIGN_TEST_PGLITE ?? '@electric-sql/pglite');
  const db = new PGlite();
  try {
    await db.exec(await readFile(new URL('../db/027_campaign_delivery.sql',import.meta.url),'utf8'));
    await db.exec(`
      INSERT INTO campaign_mail.recipients (email,consent_at,consent_source,unsubscribe_token_hash)
        SELECT chr(n)||'@example.test',now()-interval '1 day','artificial fixture',decode(repeat(to_hex(n),32),'hex')
        FROM generate_series(97,102) n;
      UPDATE campaign_mail.recipients SET unsubscribed_at=now() WHERE email='a@example.test';
      UPDATE campaign_mail.recipients SET suppressed_at=now() WHERE email='b@example.test';
      INSERT INTO campaign_mail.campaigns(subject,body,state,approved_at,approved_by) VALUES
        ('Draft','Example','draft',null,null),('Authorized','Example','approved',now(),'synthetic admin');
      INSERT INTO campaign_mail.queue(campaign_id,email) VALUES(1,'c@example.test');
      INSERT INTO campaign_mail.queue(campaign_id,email)
        SELECT 2,email FROM campaign_mail.recipients WHERE email<>'f@example.test';
      UPDATE campaign_mail.recipients SET consent_at=now()+interval '1 minute' WHERE email='e@example.test';
    `);
    const claim = (hour,day) => db.query('select * from campaign_mail.claim_one($1,$2)',[hour,day]).then(r=>r.rows);
    const [job] = await claim(1,2);
    assert.equal(job.email,'c@example.test');
    assert.equal(job.subject,'Authorized');
    assert.equal(job.attempt_no,1);
    assert.deepEqual(await claim(2,2),[]);
    await db.exec("UPDATE campaign_mail.queue SET claimed_at=now()-interval '6 minutes' WHERE state='sending'");
    assert.deepEqual(await claim(1,2),[]);
    assert.equal((await db.query("SELECT state FROM campaign_mail.queue WHERE id=$1",[job.job_id])).rows[0].state,'review');
    const [other] = await claim(2,2);
    assert.equal(other.email,'d@example.test');
    await db.exec("UPDATE campaign_mail.queue SET state='accepted' WHERE state='sending'; UPDATE campaign_mail.attempts SET started_at=now()-interval '2 hours';");
    await db.exec("INSERT INTO campaign_mail.queue(campaign_id,email) VALUES (2,'f@example.test')");
    assert.deepEqual(await claim(2,2),[]);
    await db.exec("UPDATE campaign_mail.attempts SET started_at=now()-interval '25 hours';");
    assert.equal((await claim(2,2))[0].email,'f@example.test');
    await assert.rejects(db.exec("INSERT INTO campaign_mail.queue(campaign_id,email) VALUES(2,'f@example.test')"),/duplicate key/);
  } finally { await db.close(); }
});
