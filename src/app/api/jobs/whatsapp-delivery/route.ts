import {NextResponse} from 'next/server';
import {safeEqual} from '../../../../lib/whatsapp-campaign/cloud';
import {config,processOne} from '../../../../lib/whatsapp-campaign/runtime';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function POST(req:Request){const secret=process.env.WHATSAPP_JOB_SECRET||'';if(secret.length<32||!safeEqual(req.headers.get('authorization')||'','Bearer '+secret))return new Response('Unauthorized',{status:401});if(!config().live)return NextResponse.json({result:'disabled'});try{return NextResponse.json({result:await processOne()})}catch{return new Response('Unavailable',{status:503})}}
