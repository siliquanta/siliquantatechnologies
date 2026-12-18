import 'server-only';
import { Pool } from 'pg';

export const campaignQuota = 2400;
let pool: Pool | undefined;

function draftDb() {
  const admissionsValue = process.env.CAMPAIGN_ADMISSIONS_DRAFT_DATABASE_URL;
  const value = admissionsValue ?? process.env.CAMPAIGN_DRAFT_DATABASE_URL;
  if (!value) return null;
  const url = new URL(value);
  const dbIdentity = (source: URL) => source.hostname.toLowerCase().replace(/-pooler(?=\.)/,'') + source.pathname;
  const current=process.env.DATABASE_URL ? dbIdentity(new URL(process.env.DATABASE_URL)) : null;
  const matchesAdmissions = current !== null && dbIdentity(url) === current;
  const account = admissionsValue ? 'campaign_admissions_draft' : 'campaign_draft_login';
  if (!['postgresql:', 'postgres:'].includes(url.protocol) || !url.hostname.endsWith('.neon.tech') ||
    url.search || url.hash || url.pathname !== '/neondb' || url.username !== account ||
    !url.password || (admissionsValue ? !matchesAdmissions : matchesAdmissions)) {
    throw new Error('Invalid campaign draft database configuration');
  }
  pool ??= new Pool({ connectionString: url.href, ssl:{rejectUnauthorized:true}, max:2,
    idleTimeoutMillis:10000, connectionTimeoutMillis:5000, statement_timeout:7000 });
  return pool;
}

export async function readCampaignDashboard() {
  const db = draftDb();
  if (!db) return null;
  const aggregates = await db.query<{sent:number; pending:number; failed:number; unsubscribed:number; attempts:number}>(
    'SELECT sent,pending,failed,unsubscribed,attempts FROM campaign_mail.draft_dashboard_metrics');
  const drafts = await db.query<{id:string;subject:string;body:string;created_at:Date}>(
    'SELECT id,subject,body,created_at FROM campaign_mail.draft_dashboard_items ORDER BY id DESC LIMIT 20');
  const metrics = aggregates.rows[0];
  if (!metrics) throw new Error('Campaign totals unavailable');
  return { metrics:{...metrics,remaining:Math.max(0,campaignQuota-metrics.attempts)}, drafts:drafts.rows };
}

export async function saveCampaignDraft(subject: string, body: string) {
  const s=subject.trim(), b=body.trim();
  if (!s || s.length>200 || /[\u0000-\u001f\u007f]/.test(s) || !b || Buffer.byteLength(b)>60000 || b.includes('\0')) return false;
  const db = draftDb();
  if (!db) return false;
  await db.query('INSERT INTO campaign_mail.campaigns(subject,body) VALUES ($1,$2)',[s,b]);
  return true;
}
