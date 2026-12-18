import nodemailer from 'nodemailer';
import { createHash } from 'node:crypto';
import { campaignBudget, campaignDatabaseConfig } from './config.mjs';

export const senderAddress = 'enquiries@siliquantatechnologies.com';
const from = {name: 'Siliquanta Technologies', address: senderAddress};
export const maxAttachmentBytes = 25_000_000;
export const maxMessageBytes = 35_000_000;
const singleAddress = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

export function normalizeRecipient(email) {
  const value = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (value.length > 254 || !singleAddress.test(value) || value.includes('..')) throw new Error('Invalid campaign recipient');
  return value;
}

export function liveCampaignConfig(env) {
  if (env.VERCEL_ENV !== 'production' || env.CAMPAIGN_MANAGER_ENABLED !== '1' ||
      env.CAMPAIGN_DELIVERY_MODE !== 'hostinger' || env.CAMPAIGN_LIVE_APPROVED !== 'true' ||
      env.CAMPAIGN_MAILBOX_LIMITS_VERIFIED !== 'true' || env.CAMPAIGN_POLICY_APPROVED !== 'true' ||
      env.CAMPAIGN_UNSUBSCRIBE_VERIFIED !== 'true') return null;
  if (!campaignDatabaseConfig(env) || env.CAMPAIGN_SMTP_USER !== senderAddress ||
      !env.CAMPAIGN_SMTP_PASSWORD?.trim() || Buffer.byteLength(env.CAMPAIGN_UNSUBSCRIBE_SECRET ?? '') < 32 ||
      !validPostalAddress(env.CAMPAIGN_SENDER_POSTAL_ADDRESS)) throw new Error('Live campaign settings incomplete');
  return {...campaignBudget(env), password:env.CAMPAIGN_SMTP_PASSWORD,
    postalAddress:env.CAMPAIGN_SENDER_POSTAL_ADDRESS, unsubscribeSecret:env.CAMPAIGN_UNSUBSCRIBE_SECRET,
    approvedBrochureSha256:env.CAMPAIGN_APPROVED_BROCHURE_SHA256};
}

function validPostalAddress(value) {
  return typeof value==='string' && value.trim().length>=10 && Buffer.byteLength(value)<=1000 &&
    !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(value);
}

export function validatedBrochure(content, pinnedHash) {
  if (!Buffer.isBuffer(content) || content.length < 10 || content.length > maxAttachmentBytes ||
      !/^%PDF-[12]\.\d[\r\n]/.test(content.subarray(0,12).toString('latin1')) ||
      !/%%EOF\s*$/.test(content.subarray(-1024).toString('latin1')) ||
      !/^[a-f0-9]{64}$/.test(pinnedHash ?? '') ||
      createHash('sha256').update(content).digest('hex')!==pinnedHash) throw new Error('Invalid or unapproved brochure PDF');
  return content;
}

export function hostingerTransport(config) {
  if (!config) throw new Error('Live SMTP disabled');
  return nodemailer.createTransport({
    host:'smtp.hostinger.com', port:465, secure:true, auth:{user:senderAddress, pass:config.password},
    tls:{minVersion:'TLSv1.2', rejectUnauthorized:true},
    connectionTimeout:8000, greetingTimeout:8000, socketTimeout:12000,
    disableFileAccess:true, disableUrlAccess:true, logger:false, debug:false,
  });
}

export function simulationTransport() {
  return nodemailer.createTransport({streamTransport:true, buffer:true, newline:'windows', disableFileAccess:true, disableUrlAccess:true});
}

export function campaignMessage({id, email, subject, body, displayName, unsubscribeUrl, attachment, attachmentHash, postalAddress}) {
  if (!/^\d+$/.test(String(id)) || typeof email !== 'string' || email.length > 254 ||
      !singleAddress.test(email) || typeof subject !== 'string' ||
      !subject.trim() || subject.length > 200 || /[\u0000-\u001f\u007f]/.test(subject) ||
      typeof body !== 'string' || !body.trim() || Buffer.byteLength(body) > 60_000 ||
      typeof unsubscribeUrl !== 'string' || /[\x00-\x20<>]/.test(unsubscribeUrl)) {
    throw new Error('Invalid campaign message');
  }
  const url = new URL(unsubscribeUrl);
  if (url.origin !== 'https://www.siliquantatechnologies.com' || url.username || url.password || url.hash ||
      !/^\/email\/unsubscribe\/[A-Za-z0-9_-]{32,100}$/.test(url.pathname) || url.search) throw new Error('Invalid unsubscribe link');
  if (attachment != null) validatedBrochure(attachment,attachmentHash);
  const name = typeof displayName==='string' ? displayName.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,120) : '';
  const personalize = value=>value.replace(/{{\s*first_name\s*}}/g,()=>name.split(/\s+/)[0] || 'there');
  const footer = validPostalAddress(postalAddress) ? '\n\nSiliquanta Technologies\n' + postalAddress.trim() : '';
  const personalizedSubject=personalize(subject);
  const personalizedBody=personalize(body);
  if (personalizedSubject.length>200 || Buffer.byteLength(personalizedBody)>70_000) throw new Error('Personalized message too large');
  return {
    from, replyTo: senderAddress, to: {address:email, name}, envelope:{from:senderAddress, to:[email]},
    messageId:'<campaign-' + id + '@siliquantatechnologies.com>',
    subject:personalizedSubject, text:personalizedBody + footer + '\n\nUnsubscribe: ' + url.href,
    headers:{'List-Unsubscribe':'<' + url.href + '>', 'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'},
    disableFileAccess:true, disableUrlAccess:true,
    attachments:attachment ? [{filename:'Siliquanta-Brochure.pdf',content:attachment,contentType:'application/pdf'}] : [],
  };
}

export async function renderCampaignMessage(fields) {
  const message = campaignMessage(fields);
  const mime = await simulationTransport().sendMail(message);
  if (!Buffer.isBuffer(mime.message) || mime.message.length>maxMessageBytes) throw new Error('Campaign MIME exceeds provider limit');
  return {raw:mime.message,envelope:message.envelope};
}

export function smtpOutcome(error, attempt) {
  const code = error?.responseCode;
  const command = String(error?.command ?? '').toUpperCase();
  // SMTP has no idempotency contract. Never assume a timeout during/after DATA was rejected.
  if (error?.code === 'EAUTH' || [530, 534, 535, 538].includes(code)) return {state:'review',reason:'smtp_auth'};
  if (code===550 && command.startsWith('RCPT') && /^550[ -]5\.1\.1\b/.test(error?.response ?? '')) return {state:'failed',reason:'hard_bounce'};
  if (Number.isInteger(code) && code >= 500 && code < 600) return {state:'failed',reason:'smtp_rejected'};
  if ((Number.isInteger(code) && code >= 400 && code < 500) ||
      (command === 'CONN' && ['ECONNECTION','ETIMEDOUT','EDNS','ESOCKET'].includes(error?.code))) {
    return attempt < 4 ? {state:'queued',reason:'smtp_temporary',delaySeconds:60 * 5 ** (attempt - 1)} :
      {state:'failed',reason:'smtp_retry_limit'};
  }
  return {state:'review',reason:'smtp_outcome_unknown'};
}
