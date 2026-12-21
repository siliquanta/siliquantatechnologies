import 'server-only';
import {db} from './db';

// Delivery is Clerk-only. The hosted test mode is explicit and uses the
// existing development instance, never a replacement key or an email fallback.
function deliverySettings(now=Date.now()){
 const raw=process.env.PORTAL_INVITATION_ORIGIN;
 const production=process.env.VERCEL_ENV==='production';
 const local=process.env.PORTAL_CLERK_INVITATIONS_LOCAL==='1'&&!production&&!process.env.VERCEL&&process.env.CLERK_SECRET_KEY?.startsWith('sk_test_')===true;
 const hosted=production&&((process.env.CLERK_SECRET_KEY?.startsWith('sk_live_')&&process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith('pk_live_'))||
  (process.env.PORTAL_CLERK_HOSTED_TEST==='1'&&process.env.CLERK_SECRET_KEY?.startsWith('sk_test_')&&process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith('pk_test_')));
 if(process.env.PORTAL_INVITATIONS_ENABLED!=='1'||process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1'||!raw||!(local||hosted))return null;
 const boundary=process.env.PORTAL_CLERK_INVITATION_NOT_BEFORE?.trim();
 let notBefore:string|null=null;
 if(production){
   if(!boundary||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(boundary))return null;
   const time=Date.parse(boundary);
   if(!Number.isFinite(time)||new Date(time).toISOString()!==boundary||time>now)return null;
   notBefore=boundary;
 }
 let origin:string;try{const url=new URL(raw);if(local?!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1'].includes(url.hostname):url.protocol!=='https:')return null;if(production&&!['https://www.siliquantatechnologies.com','https://siliquantatechnologies.com'].includes(url.origin))return null;origin=production?'https://www.siliquantatechnologies.com':url.origin}catch{return null}
 const testEmails=production?null:(process.env.PORTAL_INVITATION_TEST_EMAILS||'').split(',').map(x=>x.trim().toLowerCase());
 return {origin,notBefore,testEmails,production};
}

export function portalInvitationDeliveryHold(email:string,createdAt:string,now=Date.now()){
 const settings=deliverySettings(now);
 if(!settings)return 'Email delivery is disabled or not configured.';
 if(settings.testEmails&&!settings.testEmails.includes(email))return 'This recipient is not on the test email list.';
 const time=Date.parse(createdAt);
 if(settings.notBefore&&(!Number.isFinite(time)||time<Date.parse(settings.notBefore)))return 'Held because it predates delivery activation.';
 return null;
}

// Delivery is independent of enrolment/assignment success.
export async function deliverPortalInvitation(id:string,source:'admin'|'scheduled'='admin'):Promise<string>{
 const settings=deliverySettings();
 if(!settings)return 'pending';
 const {origin,notBefore,testEmails,production}=settings;
 if(source!=='admin')return 'pending';
 const clerkFlow=await import('./portal-clerk-invitations');
 const sql=db();
 const eligible=await sql`SELECT email,created_at::text FROM siliquanta.portal_invitations WHERE id=${id}::bigint`;
 if(!eligible.length)return 'unavailable';
 if(testEmails&&!testEmails.includes(eligible[0].email))return 'pending';
 {
  if(notBefore&&!(Date.parse(eligible[0].created_at)>=Date.parse(notBefore)))return 'pending';
  try{
   const {clerkClient}=await import('@clerk/nextjs/server');
   const users=await (await clerkClient()).users.getUserList({emailAddress:[eligible[0].email],limit:1});
   if(users.totalCount>0)return 'existing_account';
  }catch{return 'provider_unavailable';}
 }
 const rows=await sql`UPDATE siliquanta.portal_invitations i SET state='sending',attempts=attempts+1,attempted_at=now(),first_attempt_at=coalesce(first_attempt_at,now())
 FROM siliquanta.batches b WHERE i.id=${id}::bigint AND b.id=i.batch_id AND i.expires_at>now()
 AND (${notBefore}::timestamptz IS NULL OR i.created_at>=${notBefore}::timestamptz)
 AND ((to_jsonb(i)->>'clerk_attempt_generation') IS NULL OR ((to_jsonb(i)->>'clerk_attempt_generation')<>i.delivery_generation::text AND (to_jsonb(i)->>'clerk_revoked_at') IS NOT NULL))
 AND (i.state IN ('pending','failed') OR (i.state='sending' AND i.attempted_at<now()-interval '5 minutes')) AND i.attempts<5 AND (i.first_attempt_at IS NULL OR i.first_attempt_at>now()-interval '23 hours')
 AND ((i.role='trainer' AND EXISTS(SELECT 1 FROM siliquanta.trainers t JOIN siliquanta.batch_trainers bt ON bt.trainer_id=t.id WHERE t.email=i.email AND t.active AND bt.active AND bt.batch_id=i.batch_id)) OR (i.role='student' AND EXISTS(SELECT 1 FROM siliquanta.students s JOIN siliquanta.enrollments e ON e.student_id=s.id WHERE s.email=i.email AND s.status='active' AND e.batch_id=i.batch_id AND e.status IN ('active','completed'))))
 RETURNING i.id::text,i.delivery_generation,i.role,i.email,i.token::text,i.expires_at::text,b.title,b.course_slug,b.starts_on::text,b.schedule`;
 if(!rows.length)return 'not_pending';const r=rows[0],trainer=r.role==='trainer';
 return clerkFlow.prepareClerkPortalInvitation({
  id:r.id,delivery_generation:r.delivery_generation,email:r.email,role:trainer?'trainer':'student',token:r.token,expires_at:r.expires_at,
 },origin,production);

}
export async function tryPortalInvitation(id:string|null|undefined){if(!id)return 'not_requested';try{return await deliverPortalInvitation(id)}catch{return 'pending'}}
