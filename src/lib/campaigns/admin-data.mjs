import { campaignBudget } from './config.mjs';
import { normalizeRecipient,validatedBrochure } from './hostinger.mjs';
import { recipientToken,tokenHash } from './worker.mjs';

export async function metrics(db,env) {
  const {perDay,minGapSeconds}=campaignBudget(env);
  const [row]=(await db.query(`
    SELECT count(*) FILTER (WHERE state='accepted')::integer AS sent,
      count(*) FILTER (WHERE state IN ('queued','sending') AND EXISTS (
        SELECT 1 FROM campaign_mail.campaigns c WHERE c.id=q.campaign_id AND c.state IN ('approved','paused')
      ))::integer AS pending,
      count(*) FILTER (WHERE state='failed')::integer AS failed,
      count(*) FILTER (WHERE state='review')::integer AS review,
      (SELECT count(*)::integer FROM campaign_mail.recipients WHERE unsubscribed_at IS NOT NULL) AS unsubscribed,
      (SELECT count(*)::integer FROM campaign_mail.suppressions) AS suppressed,
      (SELECT count(*)::integer FROM campaign_mail.attempts WHERE started_at>now()-interval '24 hours') AS used
    FROM campaign_mail.queue q`)).rows;
  return {...row,perDay,minGapSeconds,remaining:Math.max(0,perDay-row.used)};
}

export async function recordConsent(db,input,secret) {
  const email=normalizeRecipient(input.email);
  const name=String(input.name ?? '').trim();
  const source=String(input.consentSource ?? '').trim();
  const consentAt = new Date(input.consentAt);
  if (input.confirmed!==true || name.length>120 || /[\u0000-\u001f\u007f]/.test(name) ||
      source.length<8 || source.length>500 || !Number.isFinite(+consentAt) || +consentAt>Date.now() ||
      Buffer.byteLength(secret ?? '')<32) throw new Error('Invalid consent record');
  const result=await db.query(`INSERT INTO campaign_mail.recipients(email,display_name,consent_at,consent_source,unsubscribe_token_hash)
    SELECT $1,$2,$3,$4,$5 WHERE NOT EXISTS (SELECT 1 FROM campaign_mail.suppressions WHERE email=$1)
    ON CONFLICT (email) DO NOTHING`,[email,name || null,consentAt.toISOString(),source,tokenHash(recipientToken(secret,email))]);
  return result.rowCount===1;
}

export async function suppressAddress(db,email) {
  await db.query(`INSERT INTO campaign_mail.suppressions(email,reason) VALUES ($1,'manual')
    ON CONFLICT (email) DO NOTHING`,[normalizeRecipient(email)]);
}

export async function createCampaignDraft(pool,input,approvedBrochureSha256) {
  const subject=String(input.subject ?? '').trim(),body=String(input.body ?? '').trim();
  const list=String(input.recipientList ?? '');
  if (list.length>260_000 || !subject || subject.length>200 || /[\u0000-\u001f\u007f]/.test(subject) ||
      !body || Buffer.byteLength(body)>60_000) throw new Error('Invalid draft');
  // Only the addresses explicitly entered here can ever be selected.
  const recipients=[...new Set(list.split(/[\n,;]+/).filter(x=>x.trim()).map(normalizeRecipient))];
  if (!recipients.length || recipients.length>2400) throw new Error('Invalid recipient count');
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    const eligible=(await client.query(`SELECT r.email FROM campaign_mail.recipients r WHERE r.email=ANY($1::text[])
      AND r.unsubscribed_at IS NULL AND r.suppressed_at IS NULL AND r.consent_at<=now()
      AND NOT EXISTS (SELECT 1 FROM campaign_mail.suppressions s WHERE s.email=r.email)`,[recipients])).rows;
    if (eligible.length!==recipients.length) throw new Error('One or more recipients are not eligible');
    let attachment=null;
    if (input.withBrochure) {
      const [brochure]=(await client.query('SELECT content FROM campaign_mail.approved_brochures WHERE sha256=$1',[approvedBrochureSha256])).rows;
      attachment=validatedBrochure(brochure?.content && Buffer.from(brochure.content),approvedBrochureSha256);
    }
    const [draft]=(await client.query(`INSERT INTO campaign_mail.campaigns(subject,body,brochure_pdf,brochure_sha256)
      VALUES ($1,$2,$3,$4) RETURNING id`,[subject,body,attachment,attachment ? approvedBrochureSha256 : null])).rows;
    await client.query('INSERT INTO campaign_mail.queue(campaign_id,email) SELECT $1,unnest($2::text[])',[draft.id,recipients]);
    await client.query('COMMIT');
    return draft.id;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}

export async function dashboardRows(db) {
  return (await db.query(`SELECT c.id,c.subject,c.body,c.state,c.start_at,count(q.id)::integer AS recipients
    FROM campaign_mail.campaigns c LEFT JOIN campaign_mail.queue q ON q.campaign_id=c.id
    GROUP BY c.id ORDER BY c.id DESC LIMIT 30`)).rows;
}

export async function scheduleDraft(db,id,startAt,adminId,confirm) {
  const date=new Date(startAt);
  if (!/^\d{1,18}$/.test(String(id)) || !Number.isFinite(+date) || !adminId || confirm!==true ||
      +date<Date.now()-60_000 || +date>Date.now()+90*86_400_000) return false;
  // Recheck every reviewed recipient: never silently substitute or increase the audience.
  const result=await db.query(`UPDATE campaign_mail.campaigns c SET state='approved',approved_at=now(),approved_by=$3,start_at=$2
    WHERE c.id=$1 AND state='draft' AND EXISTS (SELECT 1 FROM campaign_mail.queue q WHERE q.campaign_id=c.id AND q.state='queued')
      AND NOT EXISTS (SELECT 1 FROM campaign_mail.queue q JOIN campaign_mail.recipients r ON r.email=q.email
        WHERE q.campaign_id=c.id AND (q.state<>'queued' OR r.unsubscribed_at IS NOT NULL OR r.suppressed_at IS NOT NULL
          OR r.consent_at>now() OR EXISTS (SELECT 1 FROM campaign_mail.suppressions s WHERE s.email=r.email)))`,[id,date.toISOString(),adminId]);
  return result.rowCount===1;
}

export async function changeCampaignState(db,id,action) {
  if (!/^\d{1,18}$/.test(String(id))) return false;
  const transition={pause:['approved','paused'],resume:['paused','approved'],stop:['paused','stopped']}[action];
  if (!Array.isArray(transition)) return false;
  const result=await db.query('UPDATE campaign_mail.campaigns SET state=$3 WHERE id=$1 AND state=$2',[id,...transition]);
  return result.rowCount===1;
}

export async function recentSuppressions(db) {
  return (await db.query(`SELECT email,reason,created_at FROM campaign_mail.suppressions
    ORDER BY created_at DESC,email LIMIT 25`)).rows;
}
