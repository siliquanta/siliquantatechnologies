import 'server-only';
import nodemailer from 'nodemailer';
import {config,getRuntime,hashToken,sender,tokenFor} from './runtime';
import {normalizeEmail,validMessage} from './validation';
const gap=36,cap=2400;
type Outcome={state:'accepted'|'failed'|'review'|'queued';reason:string};
function classify(error:unknown):Outcome {
  const e=error as {code?:string;responseCode?:number;command?:string};
  if(e.code==='EAUTH'||e.responseCode===535)return {state:'review',reason:'smtp_auth'};
  if(e.responseCode&&e.responseCode>=400&&e.responseCode<500)return {state:'queued',reason:'smtp_temporary'};
  if(e.responseCode&&e.responseCode>=500&&e.responseCode<600)return {state:'failed',reason:e.command==='RCPT TO'?'recipient_rejected':'smtp_rejected'};
  return {state:'review',reason:'unknown_outcome'};
}
async function deliver(email:string,subject:string,body:string,test=false,attachment?:Buffer):Promise<Outcome> {
  const transport=nodemailer.createTransport({host:'smtp.hostinger.com',port:465,secure:true,
    auth:{user:sender,pass:process.env.CAMPAIGN_SMTP_PASSWORD},connectionTimeout:8000,greetingTimeout:8000,socketTimeout:15000,
    tls:{minVersion:'TLSv1.2',rejectUnauthorized:true},disableFileAccess:true,disableUrlAccess:true});
  const link='https://www.siliquantatechnologies.com/api/campaign-unsubscribe?token='+tokenFor(email);
  try{
    const info=await transport.sendMail({from:{name:'SiliQuanta Technologies',address:sender},replyTo:sender,to:email,
      subject:test?'[TEST] '+subject:subject,...(attachment?{attachments:[{filename:'SiliQuanta-brochure.pdf',content:attachment,contentType:'application/pdf'}]}:{}),text:body+(test?'\n\nThis is a delivery test.':'\n\nUnsubscribe from marketing emails: '+link),
      ...(test?{}:{headers:{'List-Unsubscribe':'<'+link+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}})});
    return info.accepted.length===1?{state:'accepted',reason:'smtp_accepted'}:{state:'review',reason:'unknown_outcome'};
  }catch(e){return classify(e)}finally{transport.close()}
}
export async function sendTest(emailRaw:string,subject:string,body:string,attachment?:Buffer) {
  const email=normalizeEmail(emailRaw);
  const allowed=(process.env.CAMPAIGN_TEST_EMAILS||'').split(',').map(normalizeEmail);
  if(!config().test||!email||!allowed.includes(email)||!validMessage(subject,body))throw new Error('Test not configured or recipient not approved');
  const db=getRuntime();if(!db)throw new Error('Storage unavailable');
  const reserved=await db.query('SELECT campaign_mail.reserve_test($1,$2,$3) id',[email,cap,gap]);
  const id=reserved.rows[0]?.id;if(!id)throw new Error('Quota or throttle reached. Try again shortly.');
  const outcome=await deliver(email,subject.trim(),body.trim(),true,attachment);
  await db.query('UPDATE campaign_mail.test_attempts SET state=$2,reason=$3 WHERE id=$1 AND state=\'sending\'',[id,outcome.state==='queued'?'failed':outcome.state,outcome.reason]);
  return outcome.state==='queued'?'failed':outcome.state;
}
type Job={job_id:string;campaign_id:string;email:string;attempt_no:number;subject:string;body:string};
export async function processOne():Promise<string> {
  if(!config().live)return 'disabled';
  const db=getRuntime();if(!db)return 'disabled';
  const c=await db.connect();let job:Job|undefined;
  try{
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock(20568713,78091)');
    await c.query("UPDATE campaign_mail.test_attempts SET state='review',reason='unknown_outcome' WHERE state='sending' AND started_at<now()-interval '5 minutes'");
    const tests=await c.query("SELECT count(*)::int n,coalesce(bool_or(state='sending' OR started_at>now()-make_interval(secs=>$1)),false) busy FROM campaign_mail.test_attempts WHERE started_at>now()-interval '24 hours'",[gap]);
    if(!tests.rows[0].busy&&tests.rows[0].n<cap){
      job=(await c.query<Job>('SELECT * FROM campaign_mail.claim_one($1,$2)',[cap-tests.rows[0].n,gap])).rows[0];
    }
    await c.query('COMMIT');
  }catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}
  if(!job)return 'idle';
  // Recheck suppression, approval and consent immediately before the SMTP attempt.
  const eligible=await db.query(`UPDATE campaign_mail.recipients r SET unsubscribe_token_hash=$2
    WHERE r.email=$1 AND r.unsubscribed_at IS NULL AND r.suppressed_at IS NULL
    AND NOT EXISTS(SELECT 1 FROM campaign_mail.suppressions s WHERE s.email=r.email)
    AND EXISTS(SELECT 1 FROM campaign_mail.campaigns c WHERE c.id=$3 AND c.state='approved' AND r.consent_at<=c.approved_at)
    RETURNING r.email`,[job.email,hashToken(tokenFor(job.email)),job.campaign_id]);
  let outcome:Outcome;
  if(!eligible.rowCount){
    const campaign=await db.query('SELECT state FROM campaign_mail.campaigns WHERE id=$1',[job.campaign_id]);
    if(campaign.rows[0]?.state==='paused'){
      // The reservation counts toward quota, even when a pause wins the race.
      await db.query("UPDATE campaign_mail.queue SET state=CASE WHEN attempts<4 THEN 'queued' ELSE 'review' END,reason='paused_before_send',due_at=now(),finished_at=now() WHERE id=$1 AND state='sending'",[job.job_id]);
      return 'paused';
    }
    await db.query("UPDATE campaign_mail.queue SET state='skipped',reason='suppressed_or_stopped',finished_at=now() WHERE id=$1 AND state='sending'",[job.job_id]);
    return 'skipped';
  }
  const attachment=(await db.query<{brochure_pdf:Buffer|null}>('SELECT brochure_pdf FROM campaign_mail.campaigns WHERE id=$1',[job.campaign_id])).rows[0]?.brochure_pdf;
  outcome=await deliver(job.email,job.subject,job.body,false,attachment??undefined);
  if(outcome.state==='queued'&&job.attempt_no>=4)outcome={state:'failed',reason:'retry_limit'};
  await db.query(`UPDATE campaign_mail.queue SET state=$2,reason=$3,finished_at=CASE WHEN $2='queued' THEN NULL ELSE now() END,
    due_at=CASE WHEN $2='queued' THEN now()+interval '5 minutes' ELSE due_at END WHERE id=$1 AND state='sending' AND attempts=$4`,[job.job_id,outcome.state,outcome.reason,job.attempt_no]);
  if(outcome.reason==='recipient_rejected')await db.query("INSERT INTO campaign_mail.suppressions(email,reason) VALUES($1,'hard_bounce') ON CONFLICT DO NOTHING",[job.email]);
  return outcome.state;
}
