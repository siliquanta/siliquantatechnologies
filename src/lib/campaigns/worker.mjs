import {createHash,createHmac} from 'node:crypto';
import {hostingerTransport,liveCampaignConfig,renderCampaignMessage,smtpOutcome} from './hostinger.mjs';

export function recipientToken(secret,email) {
  return createHmac('sha256',secret).update('campaign-unsubscribe-v1\0'+email).digest('base64url');
}
export function tokenHash(token) { return createHash('sha256').update(token).digest(); }

// Processes one reservation per tick. The PostgreSQL lock, rolling quota and
// spacing make overlapping invocations harmless; uncertain SMTP stays in review.
export async function processCampaignTick(db,env=process.env) {
  const config=liveCampaignConfig(env);
  if (!config) return {status:'disabled',attempted:0};
  if (!db) throw new Error('Campaign database unavailable');
  const transport=hostingerTransport(config);
  try { return await processOne(db,config,(message)=>transport.sendMail(message)); }
  finally { transport.close(); }
}

// Test harness supplies a memory-only sender and an embedded PostgreSQL DB.
export async function processOne(db,config,deliver) {
  const [job]=(await db.query('SELECT * FROM campaign_mail.claim_one($1,$2)',[config.perDay,config.minGapSeconds])).rows;
  if (!job) return {status:'idle',attempted:0};
  const token=recipientToken(config.unsubscribeSecret,job.email);
  const hash=tokenHash(token);
  const [ready]=(await db.query(`
    SELECT r.unsubscribe_token_hash=$3::bytea AS token_matches,c.brochure_pdf,c.brochure_sha256
    FROM campaign_mail.queue q
    JOIN campaign_mail.campaigns c ON c.id=q.campaign_id
    JOIN campaign_mail.recipients r ON r.email=q.email
    WHERE q.id=$1 AND q.state='sending' AND q.attempts=$2 AND c.state='approved'
      AND c.start_at<=now() AND r.consent_at<=c.approved_at AND r.suppressed_at IS NULL
      AND r.unsubscribed_at IS NULL AND NOT EXISTS (SELECT 1 FROM campaign_mail.suppressions s WHERE s.email=q.email)`,
    [job.job_id,job.attempt_no,hash])).rows;
  let outcome;
  if (!ready) outcome={state:'queued',reason:'eligibility_changed',delaySeconds:300};
  else if (!ready.token_matches) outcome={state:'review',reason:'unsubscribe_token_mismatch'};
  else {
    let message;
    try {
      // The pinned digest is operator-controlled and cannot be chosen by the campaign editor.
      if (ready.brochure_pdf && ready.brochure_sha256!==config.approvedBrochureSha256) throw new Error('Unknown brochure');
      message=await renderCampaignMessage({id:job.job_id,email:job.email,displayName:job.display_name,
        subject:job.subject,body:job.body,postalAddress:config.postalAddress,
        unsubscribeUrl:'https://www.siliquantatechnologies.com/email/unsubscribe/'+token,
        attachment:ready.brochure_pdf ? Buffer.from(ready.brochure_pdf) : undefined,attachmentHash:ready.brochure_sha256});
    } catch { outcome={state:'failed',reason:'invalid_message'}; }
    if (message) {
      // Rendering a large brochure can take time. Re-read eligibility immediately before SMTP.
      const [allowed]=(await db.query(`SELECT 1 FROM campaign_mail.queue q JOIN campaign_mail.campaigns c ON c.id=q.campaign_id
        JOIN campaign_mail.recipients r ON r.email=q.email WHERE q.id=$1 AND q.state='sending' AND q.attempts=$2
        AND c.state='approved' AND c.start_at<=now() AND r.consent_at<=c.approved_at AND r.unsubscribe_token_hash=$3::bytea
        AND r.unsubscribed_at IS NULL AND r.suppressed_at IS NULL
        AND NOT EXISTS (SELECT 1 FROM campaign_mail.suppressions s WHERE s.email=q.email)`,[job.job_id,job.attempt_no,hash])).rows;
      if (!allowed) outcome={state:'queued',reason:'eligibility_changed',delaySeconds:300};
      else try {
        const result=await deliver(message);
        outcome=result.accepted?.length===1 && String(result.accepted[0]).toLowerCase()===job.email ?
          {state:'accepted',reason:null} : {state:'review',reason:'smtp_outcome_unknown'};
      } catch(error) { outcome=smtpOutcome(error,job.attempt_no); }
    }
  }
  if (outcome.state==='queued' && job.attempt_no>=4) outcome={state:'review',reason:'attempt_limit'};
  await db.query(`WITH finished AS (
    UPDATE campaign_mail.queue SET state=$3,reason=$4,due_at=clock_timestamp()+make_interval(secs=>$5::integer),
      finished_at=CASE WHEN $3='queued' THEN NULL ELSE clock_timestamp() END
    WHERE id=$1 AND state='sending' AND attempts=$2 RETURNING email
  ) INSERT INTO campaign_mail.suppressions(email,reason) SELECT email,'hard_bounce' FROM finished WHERE $4='hard_bounce'
    ON CONFLICT DO NOTHING`,[job.job_id,job.attempt_no,outcome.state,outcome.reason,outcome.delaySeconds ?? 0]);
  return {status:outcome.state,attempted:1};
}
