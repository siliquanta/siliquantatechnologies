import {unsubscribe} from '../../../lib/campaign-drafts/runtime';
export const dynamic='force-dynamic';
const headers={'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; form-action 'self'; frame-ancestors 'none'"};
function token(req:Request){return new URL(req.url).searchParams.get('token')||''}
function page(body:string,status=200){return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Email preferences</title><main><h1>SiliQuanta email preferences</h1>'+body+'</main></html>',{headers,status})}
export async function GET(req:Request) {
  const t=token(req);
  if(!/^[A-Za-z0-9_-]{43}$/.test(t))return page('<p>Invalid unsubscribe link.</p>',400);
  // GET must not unsubscribe: security scanners routinely open links.
  return page('<p>Stop receiving marketing emails from SiliQuanta.</p><form method="post" action="?token='+t+'"><button type="submit">Unsubscribe</button></form>');
}
export async function POST(req:Request) {
  const t=token(req);
  if(!/^[A-Za-z0-9_-]{43}$/.test(t))return page('<p>Invalid unsubscribe link.</p>',400);
  try{await unsubscribe(t);return page('<p>Your unsubscribe request has been processed.</p>')}
  catch{return page('<p>We could not process your request. Please try again later.</p>',503)}
}
