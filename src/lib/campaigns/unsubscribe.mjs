import { tokenHash } from './worker.mjs';

const headers = {
  'Content-Type':'text/html; charset=utf-8', 'Cache-Control':'no-store, max-age=0',
  'X-Robots-Tag':'noindex, nofollow', 'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options':'nosniff',
};
function html(title,body,status=200) {
  return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+
    title+'</title><main><h1>'+title+'</h1>'+body+'</main></html>',{status,headers});
}
const valid = token=>typeof token==='string' && /^[A-Za-z0-9_-]{43}$/.test(token);

export function showUnsubscribe(token) {
  if (!valid(token)) return html('Invalid unsubscribe link','<p>Use the unsubscribe link in your email.</p>',400);
  // GET is deliberately read-only so mail scanners cannot silently unsubscribe.
  return html('Unsubscribe from Siliquanta campaigns',
    '<p>Stop promotional emails from Siliquanta Technologies. This does not change your student account.</p>'+
    '<form method="post"><button name="List-Unsubscribe" value="One-Click" type="submit">Unsubscribe</button></form>');
}

export async function applyUnsubscribe(request,token,getDb) {
  if (!valid(token)) return html('Invalid unsubscribe link','',400);
  if ((request.headers.get('content-type') ?? '').split(';')[0].toLowerCase()!=='application/x-www-form-urlencoded') {
    return html('Invalid unsubscribe request','',415);
  }
  // Limit reads even for chunked requests; one-click payloads are only a few bytes.
  const reader=request.body?.getReader();
  if (!reader) return html('Invalid unsubscribe request','',400);
  let buffer='';
  try {
    const decoder=new TextDecoder();
    let bytes=0;
    while (true) {
      const {done,value}=await reader.read();
      if (done) break;
      bytes+=value.byteLength;
      if (bytes>256) { await reader.cancel(); return html('Invalid unsubscribe request','',413); }
      buffer+=decoder.decode(value,{stream:true});
    }
    buffer+=decoder.decode();
  } catch { return html('Invalid unsubscribe request','',400); }
  const fields=[...new URLSearchParams(buffer)];
  if (fields.length!==1 || fields[0][0]!=='List-Unsubscribe' || fields[0][1]!=='One-Click') return html('Invalid unsubscribe request','',400);
  try {
    const db=getDb();
    if (!db) throw new Error('Unavailable');
    await db.query('SELECT campaign_mail.unsubscribe($1::bytea)',[tokenHash(token)]);
    // Same response for unknown, previously applied and newly applied valid-format tokens.
    return html('Unsubscribe request received','<p>If this link matches a subscription, it has been removed from promotional emails.</p>');
  } catch { return html('Unsubscribe temporarily unavailable','<p>Please try again later.</p>',503); }
}
