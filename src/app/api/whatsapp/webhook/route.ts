import {NextResponse} from 'next/server';
import {safeEqual,verifySignature} from '../../../../lib/whatsapp-campaign/cloud';
import {config,ingest} from '../../../../lib/whatsapp-campaign/runtime';
export const dynamic='force-dynamic';
export async function GET(req:Request){
 if(!config().live)return new Response('Disabled',{status:503});
 const q=new URL(req.url).searchParams,t=process.env.WHATSAPP_VERIFY_TOKEN||'';
 if(t.length<32||q.get('hub.mode')!=='subscribe'||!safeEqual(q.get('hub.verify_token')||'',t))return new Response('Forbidden',{status:403});
 return new Response(q.get('hub.challenge')||'',{headers:{'Content-Type':'text/plain'}});
}
export async function POST(req:Request){
 if(!config().live)return new Response('Disabled',{status:503});
 const len=Number(req.headers.get('content-length')||0);if(len>1000000)return new Response('Too large',{status:413});
 const raw=Buffer.from(await req.arrayBuffer());if(raw.length>1000000)return new Response('Too large',{status:413});
 if(!verifySignature(raw,req.headers.get('x-hub-signature-256')||'',process.env.WHATSAPP_APP_SECRET||''))return new Response('Forbidden',{status:403});
 try{await ingest(JSON.parse(raw.toString('utf8')));return NextResponse.json({ok:true})}catch{return new Response('Unavailable',{status:503})}
}
