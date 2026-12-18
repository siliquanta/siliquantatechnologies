import nodemailer from 'nodemailer';

export const senderAddress = 'enquiries@siliquantatechnologies.com';
const from = {name: 'Siliquanta Technologies', address: senderAddress};
const maxAttachmentBytes = 10_000_000;
const singleAddress = /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/;

function integer(env, key, maximum) {
  const value = env[key];
  if (!/^[1-9]\d*$/.test(value ?? '') || Number(value) > maximum) throw new Error('Invalid campaign setting: ' + key);
  return Number(value);
}

export function liveCampaignConfig(env) {
  // Live SMTP is impossible in previews. Require a second, explicit operational gate.
  if (env.VERCEL_ENV !== 'production' || env.CAMPAIGN_DELIVERY_MODE !== 'hostinger' ||
      env.CAMPAIGN_MAILBOX_LIMITS_VERIFIED !== 'true' ||
      env.CAMPAIGN_LIVE_APPROVED !== 'true') return null;
  if (env.CAMPAIGN_SMTP_USER !== senderAddress || !env.CAMPAIGN_SMTP_PASSWORD?.trim()) {
    throw new Error('Campaign mailbox credentials are not configured');
  }
  const perDay = integer(env, 'CAMPAIGN_MAX_PER_24H', 3000);
  const perHour = integer(env, 'CAMPAIGN_MAX_PER_HOUR', perDay);
  const batch = integer(env, 'CAMPAIGN_MAX_PER_BATCH', Math.min(perHour, 5));
  return {perDay, perHour, batch, password:env.CAMPAIGN_SMTP_PASSWORD};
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

export function campaignMessage({id, email, subject, body, unsubscribeUrl, attachment}) {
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
  if (attachment != null && (!Buffer.isBuffer(attachment) || attachment.length > maxAttachmentBytes ||
      !attachment.subarray(0,5).equals(Buffer.from('%PDF-')))) throw new Error('Invalid campaign PDF');
  return {
    from, replyTo: senderAddress, to: {address:email, name:''}, envelope:{from:senderAddress, to:[email]},
    messageId:'<campaign-' + id + '@siliquantatechnologies.com>',
    subject, text:body + '\n\nUnsubscribe: ' + url.href,
    headers:{'List-Unsubscribe':'<' + url.href + '>', 'List-Unsubscribe-Post':'List-Unsubscribe=One-Click'},
    disableFileAccess:true, disableUrlAccess:true,
    attachments:attachment ? [{filename:'Siliquanta-Brochure.pdf',content:attachment,contentType:'application/pdf'}] : [],
  };
}

export function smtpOutcome(error, attempt) {
  const code = error?.responseCode;
  const command = String(error?.command ?? '').toUpperCase();
  // SMTP has no idempotency contract. Never assume a timeout during/after DATA was rejected.
  if (error?.code === 'EAUTH' || [530, 534, 535, 538].includes(code)) return {state:'review',reason:'smtp_auth'};
  if (Number.isInteger(code) && code >= 500 && code < 600) return {state:'failed',reason:'smtp_rejected'};
  if ((Number.isInteger(code) && code >= 400 && code < 500) ||
      (command === 'CONN' && ['ECONNECTION','ETIMEDOUT','EDNS','ESOCKET'].includes(error?.code))) {
    return attempt < 4 ? {state:'queued',reason:'smtp_temporary',delaySeconds:60 * 5 ** (attempt - 1)} :
      {state:'failed',reason:'smtp_retry_limit'};
  }
  return {state:'review',reason:'smtp_outcome_unknown'};
}
