import {createHash, createHmac} from 'node:crypto';
import {campaignMessage, hostingerTransport, liveCampaignConfig, smtpOutcome} from './hostinger.mjs';

export function recipientToken(secret, email) {
  return createHmac('sha256', secret).update('campaign-unsubscribe-v1\0' + email).digest('base64url');
}
export function tokenHash(token) {
  return createHash('sha256').update(token).digest();
}

// Kept off all request/cron paths until the campaign UI, unsubscribe endpoint and live rollout are approved.
export async function processCampaignBatch(sql, env = process.env) {
  const config = liveCampaignConfig(env);
  if (!config) return {status:'disabled', attempted:0};
  const secret = env.CAMPAIGN_UNSUBSCRIBE_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) throw new Error('Campaign unsubscribe secret is not configured');
  const transport = hostingerTransport(config);
  let attempted = 0;
  try {
    for (; attempted < config.batch; attempted++) {
      const [job] = await sql`SELECT * FROM campaign_mail.claim_one(${config.perHour},${config.perDay})`;
      if (!job) break;
      const token = recipientToken(secret,job.email);
      const hash = tokenHash(token);
      // Recheck eligibility and campaign state after claiming and before issuing any SMTP command.
      const [ready] = await sql`
        SELECT r.unsubscribe_token_hash=${hash}::bytea AS token_matches
        FROM campaign_mail.queue q
        JOIN campaign_mail.campaigns c ON c.id=q.campaign_id
        JOIN campaign_mail.recipients r ON r.email=q.email
        WHERE q.id=${job.job_id}::bigint AND q.state='sending' AND q.attempts=${job.attempt_no}
          AND c.state='approved' AND c.start_at<=now() AND r.consent_at<=c.approved_at
          AND r.suppressed_at IS NULL AND r.unsubscribed_at IS NULL`;
      let outcome;
      if (!ready) outcome={state:'queued',reason:'eligibility_changed',delaySeconds:300};
      else if (!ready.token_matches) outcome={state:'review',reason:'unsubscribe_token_mismatch'};
      else {
        let message;
        try {
          message = campaignMessage({id:job.job_id,email:job.email,subject:job.subject,body:job.body,
            unsubscribeUrl:'https://www.siliquantatechnologies.com/email/unsubscribe/' + token});
        } catch { outcome={state:'failed',reason:'invalid_message'}; }
        if (message) try {
          const result = await transport.sendMail(message);
          outcome = result.accepted.length === 1 ? {state:'accepted',reason:null} : {state:'review',reason:'smtp_outcome_unknown'};
        } catch (error) { outcome=smtpOutcome(error,job.attempt_no); }
      }
      if (outcome.state === 'queued' && job.attempt_no >= 4) outcome={state:'review',reason:'attempt_limit'};
      await sql`UPDATE campaign_mail.queue SET state=${outcome.state},reason=${outcome.reason},
        due_at=now()+make_interval(secs=>${outcome.delaySeconds ?? 0}::integer),
        finished_at=CASE WHEN ${outcome.state}='queued' THEN NULL ELSE now() END
        WHERE id=${job.job_id}::bigint AND state='sending' AND attempts=${job.attempt_no}`;
      // Stop the current batch on temporary, uncertain or authentication failures.
      if (outcome.state === 'review' || outcome.state === 'queued') return {status:'deferred',attempted:attempted+1};
    }
    return {status:'finished',attempted};
  } finally { transport.close(); }
}
