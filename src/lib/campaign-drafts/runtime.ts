import 'server-only';
import { Pool } from 'pg';
import { createHmac, createHash } from 'node:crypto';
import { validMessage, parseRecipients } from './validation';
import {inspectRows,validateImportRows,type ImportStats} from './audience-import';
import {validBatchId,type AudienceContact} from './audience-batches';
import type {Branding} from './branded-template';

import {CAMPAIGN_ATTEMPT_CAP as cap} from './batch';
let pool:Pool|undefined;
export const sender='enquiries@siliquantatechnologies.com';
export function getRuntime() {
  const raw=process.env.CAMPAIGN_RUNTIME_DATABASE_URL;
  if(!raw || process.env.VERCEL_ENV==='preview' || process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1') return null;
  const u=new URL(raw);
  if (!['postgresql:','postgres:'].includes(u.protocol)||!u.hostname.endsWith('.neon.tech')||u.username!=='campaign_runtime'||u.pathname!=='/neondb'||!u.password||u.search||u.hash) throw new Error('Invalid campaign runtime configuration');
  pool??=new Pool({connectionString:u.href,ssl:{rejectUnauthorized:true},max:3,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:10000});
  return pool;
}
export function config() {
  const ready=Boolean(process.env.CAMPAIGN_RUNTIME_DATABASE_URL && process.env.CAMPAIGN_SMTP_PASSWORD && (process.env.CAMPAIGN_UNSUBSCRIBE_SECRET||'').length>=32);
  const production=process.env.VERCEL_ENV==='production' && process.env.NEXT_PUBLIC_DESIGN_PREVIEW!=='1';
  return {ready, test:ready&&production, live:ready&&production&&process.env.CAMPAIGN_LIVE_ENABLED==='1'&&(process.env.CAMPAIGN_JOB_SECRET||'').length>=32&&process.env.CAMPAIGN_SCHEDULER_READY==='1'};
}
export const hashToken=(token:string)=>createHash('sha256').update(token).digest();
export function tokenFor(email:string) {
  const secret=process.env.CAMPAIGN_UNSUBSCRIBE_SECRET;
  if (!secret || secret.length<32) throw new Error('Missing unsubscribe secret');
  return createHmac('sha256',secret).update('campaign-unsubscribe:'+email).digest('base64url');
}
export async function recordSchedulerHeartbeat() {
  const db=getRuntime();if(!db)throw new Error('Campaign storage unavailable');
  await db.query("INSERT INTO campaign_mail.scheduler_health(singleton,last_seen) VALUES(true,now()) ON CONFLICT(singleton) DO UPDATE SET last_seen=excluded.last_seen");
}
async function schedulerIsHealthy(db:Pool) {
  const r=await db.query<{healthy:boolean}>("SELECT last_seen>now()-interval '45 minutes' AS healthy FROM campaign_mail.scheduler_health WHERE singleton=true");
  return Boolean(r.rows[0]?.healthy);
}
type CampaignRow={id:string;subject:string;body:string;state:string;start_at:Date;created_at:Date;has_attachment:boolean;has_branding:boolean;total:number;sent:number;failed:number;pending:number;review:number;skipped:number};
const campaignListSql=`SELECT c.id,c.subject,c.body,c.state,c.start_at,c.created_at,c.brochure_pdf IS NOT NULL has_attachment,c.branding_json IS NOT NULL has_branding,
 count(q.id)::int total,count(q.id) FILTER (WHERE q.state='accepted')::int sent,
 count(q.id) FILTER (WHERE q.state='failed')::int failed,count(q.id) FILTER (WHERE q.state IN ('queued','sending'))::int pending,
 count(q.id) FILTER (WHERE q.state='review')::int review,count(q.id) FILTER (WHERE q.state='skipped')::int skipped
 FROM campaign_mail.campaigns c LEFT JOIN campaign_mail.queue q ON q.campaign_id=c.id
 WHERE (c.state IN ('complete','stopped'))=$1 GROUP BY c.id ORDER BY c.id DESC LIMIT 25 OFFSET $2`;
export async function readRuntimeDashboard(activePage=1,historyPage=1) {
  const db=getRuntime();if(!db)return null;
  const [metrics,campaigns,history,counts,audience,tests,health]=await Promise.all([
    db.query(`SELECT (SELECT count(*)::int FROM campaign_mail.queue WHERE state='accepted') sent,
      (SELECT count(*)::int FROM campaign_mail.queue WHERE state IN ('queued','sending')) pending,
      (SELECT count(*)::int FROM campaign_mail.queue WHERE state='failed') failed,
      (SELECT count(*)::int FROM campaign_mail.queue WHERE state='review') review,
      (SELECT count(*)::int FROM campaign_mail.recipients WHERE unsubscribed_at IS NOT NULL) unsubscribed,
      ((SELECT count(*) FROM campaign_mail.attempts WHERE started_at>now()-interval '24 hours')+(SELECT count(*) FROM campaign_mail.test_attempts WHERE started_at>now()-interval '24 hours'))::int attempts`),
    db.query<CampaignRow>(campaignListSql,[false,(activePage-1)*25]),
    db.query<CampaignRow>(campaignListSql,[true,(historyPage-1)*25]),
    db.query<{active:number;historic:number}>("SELECT count(*) FILTER (WHERE state NOT IN ('complete','stopped'))::int active,count(*) FILTER (WHERE state IN ('complete','stopped'))::int historic FROM campaign_mail.campaigns"),
    db.query<AudienceContact>(`SELECT r.email,r.consent_source,to_char(r.consent_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS batch_id FROM campaign_mail.recipients r WHERE r.unsubscribed_at IS NULL AND r.suppressed_at IS NULL AND NOT EXISTS (SELECT 1 FROM campaign_mail.suppressions s WHERE s.email=r.email) ORDER BY r.consent_at DESC,r.email LIMIT 10000`),
    db.query<{email:string;state:string;started_at:Date}>(`SELECT email,state,started_at FROM campaign_mail.test_attempts ORDER BY id DESC LIMIT 10`),
    db.query<{last_seen:Date;healthy:boolean}>("SELECT last_seen,last_seen>now()-interval '45 minutes' AS healthy FROM campaign_mail.scheduler_health WHERE singleton=true")
  ]);
  return {metrics:{...metrics.rows[0],remaining:Math.max(0,cap-metrics.rows[0].attempts)},campaigns:campaigns.rows,history:history.rows,activeTotal:counts.rows[0].active,historyTotal:counts.rows[0].historic,audience:audience.rows,tests:tests.rows,schedulerHealthy:Boolean(health.rows[0]?.healthy),schedulerLastSeen:health.rows[0]?.last_seen??null};
}
export async function importAudience(raw:string,source:string) {
  const db=getRuntime();if(!db)throw new Error('Campaign storage unavailable');
  const emails=parseRecipients(raw);
  if(!emails.length||!source.trim()||source.trim().length>500)throw new Error('Consent source is required');
  const values=emails.map(email=>hashToken(tokenFor(email)).toString('hex'));
  await db.query(`INSERT INTO campaign_mail.recipients(email,consent_at,consent_source,unsubscribe_token_hash)
    SELECT e,now(),$2,decode(h,'hex') FROM unnest($1::text[],$3::text[]) AS t(e,h)
    WHERE NOT EXISTS(SELECT 1 FROM campaign_mail.suppressions s WHERE s.email=t.e) ON CONFLICT(email) DO NOTHING`,[emails,source.trim(),values]);
}
/** Separate import path: only INSERT new consented recipients, never queue or update existing records. */
export async function importMappedAudience(raw:unknown,source:string):Promise<ImportStats>{
  const db=getRuntime();if(!db)throw Error('Campaign storage unavailable');
  if(!source.trim()||source.trim().length>500||source.includes('\0'))throw Error('Consent source is required');
  const {stats,unique}=inspectRows(validateImportRows(raw));
  if(!unique.length)return stats;
  const emails=unique.map(r=>r.email), hashes=emails.map(e=>hashToken(tokenFor(e)).toString('hex'));
  const profiles=unique.map(({email:_,...profile})=>JSON.stringify(profile));
  const result=await db.query<{imported:number;suppressed:number}>(`WITH contacts AS (
    SELECT e,h,p FROM unnest($1::text[],$3::text[],$4::text[]) AS t(e,h,p)
  ), blocked AS (
    SELECT e FROM contacts WHERE EXISTS(SELECT 1 FROM campaign_mail.suppressions s WHERE s.email=contacts.e)
    OR EXISTS(SELECT 1 FROM campaign_mail.recipients r WHERE r.email=contacts.e AND (r.unsubscribed_at IS NOT NULL OR r.suppressed_at IS NOT NULL))
  ), inserted AS (
    INSERT INTO campaign_mail.recipients(email,consent_at,consent_source,unsubscribe_token_hash,audience_profile)
    SELECT e,now(),$2,decode(h,'hex'),p::jsonb FROM contacts
    WHERE NOT EXISTS(SELECT 1 FROM blocked b WHERE b.e=contacts.e) ON CONFLICT(email) DO NOTHING RETURNING email
  ) SELECT (SELECT count(*)::int FROM inserted) imported,(SELECT count(*)::int FROM blocked) suppressed`,[emails,source.trim(),hashes,profiles]);
  stats.imported=result.rows[0].imported;stats.suppressed=result.rows[0].suppressed;
  stats.duplicates+=unique.length-stats.imported-stats.suppressed;
  return stats;
}
export async function saveRuntimeDraft(subject:string,body:string,id?:string,attachment?:Buffer|null,branding?:Branding|null) {
  if(!validMessage(subject,body))throw new Error('Invalid message');
  const db=getRuntime();if(!db)throw new Error('Campaign storage unavailable');
  const sha=attachment?createHash('sha256').update(attachment).digest('hex'):null;
  const result=id?await db.query(`UPDATE campaign_mail.campaigns SET subject=$1,body=$2,brochure_pdf=CASE WHEN $4 THEN $5::bytea ELSE brochure_pdf END,brochure_sha256=CASE WHEN $4 THEN $6 ELSE brochure_sha256 END,branding_json=CASE WHEN $7 THEN $8::jsonb ELSE branding_json END WHERE id=$3 AND state='draft' RETURNING id`,[subject.trim(),body.trim(),id,attachment!==undefined,attachment??null,sha,branding!==undefined,branding?JSON.stringify(branding):null]):
  await db.query(`INSERT INTO campaign_mail.campaigns(subject,body,brochure_pdf,brochure_sha256,branding_json) VALUES($1,$2,$3,$4,$5::jsonb) RETURNING id`,[subject.trim(),body.trim(),attachment??null,sha,branding?JSON.stringify(branding):null]);
  if(!result.rowCount)throw new Error('Draft unavailable');
  return String(result.rows[0].id);
}
export async function readDraftBranding(id:string){
  if(!/^\d+$/.test(id))throw Error('Invalid draft');
  const db=getRuntime();if(!db)throw Error('Campaign storage unavailable');
  const result=await db.query<{branding_json:Branding|null}>("SELECT branding_json FROM campaign_mail.campaigns WHERE id=$1 AND state='draft'",[id]);
  if(!result.rowCount)throw Error('Draft unavailable');
  return result.rows[0].branding_json;
}
export async function approveCampaign(id:string,emails:string[],start:Date,actor:string,batch:string) {
  const db=getRuntime(); if(!db||!config().live||!await schedulerIsHealthy(db))throw new Error('Live delivery disabled or scheduler unavailable');
  if(!emails.length||emails.length>cap||!validBatchId(batch))throw new Error('Select one audience upload and its recipients');
  const client=await db.connect();
  try {
    await client.query('BEGIN');
    const c=await client.query(`SELECT id FROM campaign_mail.campaigns WHERE id=$1 AND state='draft' FOR UPDATE`,[id]);
    if(!c.rowCount)throw new Error('Already approved or unavailable');
    const result=await client.query(`INSERT INTO campaign_mail.queue(campaign_id,email,due_at)
      SELECT $1,r.email,$3 FROM campaign_mail.recipients r WHERE r.email=ANY($2::text[]) AND r.consent_at=$4::timestamptz AND r.unsubscribed_at IS NULL AND r.suppressed_at IS NULL
      AND NOT EXISTS(SELECT 1 FROM campaign_mail.suppressions s WHERE s.email=r.email)`,[id,emails,start,batch]);
    if(result.rowCount!==emails.length)throw new Error('Audience changed. Refresh and select again.');
    await client.query(`UPDATE campaign_mail.campaigns SET state='approved',approved_at=now(),approved_by=$2,start_at=$3 WHERE id=$1`,[id,actor,start]);
    await client.query('COMMIT');
  }catch(e){await client.query('ROLLBACK');throw e}finally{client.release()}
}
export async function transition(id:string,action:string) {
  const db=getRuntime();if(!db)throw new Error('Campaign storage unavailable');
  if(action==='pause') await db.query("UPDATE campaign_mail.campaigns SET state='paused' WHERE id=$1 AND state='approved'",[id]);
  else if(action==='resume'&&config().live&&await schedulerIsHealthy(db)) await db.query("UPDATE campaign_mail.campaigns SET state='approved' WHERE id=$1 AND state='paused'",[id]);
  else if(action==='stop') await db.query(`WITH stopped AS (UPDATE campaign_mail.campaigns SET state='stopped' WHERE id=$1 AND state IN ('approved','paused') RETURNING id)
    UPDATE campaign_mail.queue SET state='skipped',reason='campaign_stopped',finished_at=now() WHERE campaign_id IN (SELECT id FROM stopped) AND state='queued'`,[id]);
  else if(action==='resolve') await db.query("UPDATE campaign_mail.queue SET state='failed',finished_at=now(),reason='operator_closed_unknown' WHERE campaign_id=$1 AND state='review'",[id]);
  else throw new Error('Unsupported action');
}
export async function unsubscribe(token:string) {
  if(!/^[A-Za-z0-9_-]{43}$/.test(token)) return;
  const db=getRuntime();if(!db)throw new Error('Campaign storage unavailable');
  await db.query('SELECT campaign_mail.unsubscribe($1)',[hashToken(token)]);
}

export async function readDeliveryDetails(id:string, page:number) {
  const db=getRuntime();if(!db||!/^\d+$/.test(id))return null;
  const [campaign,rows]=await Promise.all([
    db.query<{subject:string;total:number}>(`SELECT c.subject,count(q.id)::int total FROM campaign_mail.campaigns c LEFT JOIN campaign_mail.queue q ON q.campaign_id=c.id WHERE c.id=$1 GROUP BY c.id`,[id]),
    db.query<{email:string;state:string;attempts:number;reason:string|null;finished_at:Date|null}>(`SELECT email,state,attempts,reason,finished_at FROM campaign_mail.queue WHERE campaign_id=$1 ORDER BY id LIMIT 50 OFFSET $2`,[id,(page-1)*50])
  ]);
  return campaign.rows[0]?{...campaign.rows[0],rows:rows.rows}:null;
}
