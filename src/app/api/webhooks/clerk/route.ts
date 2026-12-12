import {verifyWebhook} from '@clerk/nextjs/webhooks';
import {clerkClient} from '@clerk/nextjs/server';
import {createHash} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {db} from '../../../../lib/db';
import {z} from 'zod';
export const dynamic='force-dynamic';
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
export async function POST(req:NextRequest){
 const headers={'Cache-Control':'no-store'};
 if(process.env.CLERK_AUTH_AUDIT_ENABLED!=='1'||!process.env.CLERK_WEBHOOK_SIGNING_SECRET||process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1')return NextResponse.json({error:'Not configured'},{status:503,headers});
 let evt;try{evt=await verifyWebhook(req)}catch{return NextResponse.json({error:'Invalid signature'},{status:400,headers})}
 if(!['session.created','session.ended','session.removed','session.revoked'].includes(evt.type))return NextResponse.json({ignored:true},{headers});
 const data=z.object({id:z.string().min(1).max(255),user_id:z.string().min(1).max(255)}).safeParse(evt.data),delivery=req.headers.get('svix-id')||req.headers.get('webhook-id');
 if(!data.success||!delivery||delivery.length>255)return NextResponse.json({error:'Invalid event'},{status:400,headers});
 const uid=data.data.user_id,key=hash(delivery),sql=db();
 try{
  if((await sql`SELECT 1 FROM siliquanta.auth_audit_events WHERE event_key=${key}`).length)return NextResponse.json({duplicate:true},{headers});
  let email:string|null=null,name:string|null=null,role:string|null=null;
  try{const user=await (await clerkClient()).users.getUser(uid),primary=user.emailAddresses.find(e=>e.id===user.primaryEmailAddressId);name=[user.firstName,user.lastName].filter(Boolean).join(' ')||null;if(primary?.verification?.status==='verified')email=primary.emailAddress.trim().toLowerCase()}
  catch(e){if((e as {status?:number}).status!==404)throw e;const prior=(await sql`SELECT actor_name,actor_email FROM siliquanta.audit WHERE actor=${uid} AND actor_email IS NOT NULL ORDER BY id DESC LIMIT 1`)[0];email=prior?.actor_email||null;name=prior?.actor_name||null}
  if(email){const rows=await sql`SELECT EXISTS(SELECT 1 FROM siliquanta.trainers WHERE email=${email} AND active) AS trainer,EXISTS(SELECT 1 FROM siliquanta.students WHERE email=${email} AND status='active') AS student`;const roles=[...(process.env.ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).includes(email)?['admin']:[],...(rows[0]?.trainer?['trainer']:[]),...(rows[0]?.student?['student']:[])];role=roles.length===1?roles[0]:roles.length>1?'multiple':null}
  // Provider session lifecycle, not a claim that a particular portal page was visited.
  const timestamp=z.number().int().positive().safeParse((evt as {timestamp?:unknown}).timestamp),time=timestamp.success?new Date(timestamp.data):new Date();if(!Number.isFinite(+time))return NextResponse.json({error:'Invalid timestamp'},{status:400,headers});
  await sql`SELECT siliquanta.record_auth_event(${key},${uid},${name},${email},${role},${'auth.'+evt.type},${hash(data.data.id)},${time.toISOString()}::timestamptz)`;
  return NextResponse.json({ok:true},{headers});
 }catch{return NextResponse.json({error:'Audit unavailable'},{status:503,headers})}
}
