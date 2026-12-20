import 'server-only';
import {db} from './db';

// The Clerk cutover uses its own activation boundary. Scheduled jobs never
// send Clerk invitations, including new ones awaiting a manual admin action.
export function clerkInvitationsSelected(){
 return process.env.PORTAL_CLERK_INVITATIONS_LOCAL==='1'||
  (process.env.VERCEL_ENV==='production'&&process.env.PORTAL_CLERK_INVITATION_NOT_BEFORE!==undefined);
}

// The admin view and the sender share configuration and allowlist checks. The
// SQL claim below still enforces all delivery rules atomically before a send.
function deliverySettings(now=Date.now()){
 const key=process.env.RESEND_API_KEY,from=process.env.PORTAL_INVITATION_FROM??process.env.NOTIFICATION_FROM,raw=process.env.PORTAL_INVITATION_ORIGIN;
 const production=process.env.VERCEL_ENV==='production',clerk=clerkInvitationsSelected();
 const local=clerk&&!production&&!process.env.VERCEL&&process.env.CLERK_SECRET_KEY?.startsWith('sk_test_')===true;
 if(process.env.PORTAL_INVITATIONS_ENABLED!=='1'||process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1'||!raw||
  (clerk?!(local||(production&&process.env.CLERK_SECRET_KEY?.startsWith('sk_live_')===true)):(!key||!from)))return null;
 const boundary=(clerk?process.env.PORTAL_CLERK_INVITATION_NOT_BEFORE:process.env.PORTAL_INVITATION_NOT_BEFORE)?.trim();
 let notBefore:string|null=null;
 if(production){
   if(!boundary||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(boundary))return null;
   const time=Date.parse(boundary);
   if(!Number.isFinite(time)||new Date(time).toISOString()!==boundary||time>now)return null;
   notBefore=boundary;
 }
 let origin:string;try{const url=new URL(raw);if(local?!['http:','https:'].includes(url.protocol)||!['localhost','127.0.0.1'].includes(url.hostname):url.protocol!=='https:')return null;if(clerk&&production&&!['https://www.siliquantatechnologies.com','https://siliquantatechnologies.com'].includes(url.origin))return null;origin=clerk&&production?'https://www.siliquantatechnologies.com':url.origin}catch{return null}
 const testEmails=production?null:(process.env.PORTAL_INVITATION_TEST_EMAILS||'').split(',').map(x=>x.trim().toLowerCase());
 return {key,from,origin,notBefore,testEmails,clerk,production};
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
 const {key,from,origin,notBefore,testEmails,clerk,production}=settings;
 if(clerk&&source!=='admin')return 'pending';
 const clerkFlow=clerk?await import('./portal-clerk-invitations'):null;
 const sql=db();
 const eligible=await sql`SELECT email,created_at::text FROM siliquanta.portal_invitations WHERE id=${id}::bigint`;
 if(!eligible.length)return 'unavailable';
 if(testEmails&&!testEmails.includes(eligible[0].email))return 'pending';
 if(clerkFlow){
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
 if(clerkFlow)return clerkFlow.prepareClerkPortalInvitation({
  id:r.id,delivery_generation:r.delivery_generation,email:r.email,role:trainer?'trainer':'student',token:r.token,expires_at:r.expires_at,
 },origin,production);
 const link=origin+(trainer?'/trainer/register?invite='+encodeURIComponent(r.token):'/student/register');
 const subject=trainer?'SiliQuanta — trainer batch invitation':'SiliQuanta — activate your student portal';
 const body=['Welcome to SiliQuanta Technologies.',trainer?'You have been assigned to a training batch.':'Your admission has been recorded.', 'Course: '+r.course_slug,'Batch: '+r.title,'Start date: '+r.starts_on,'Schedule (IST): '+(r.schedule||'To be confirmed'),'Register or sign in using this exact email address: '+r.email,link,trainer?'Manage your assigned batch after verifying your email.':'Access your enrolled course after verifying your email.','If you already have an account, use the sign-in option. Contact enquiries@siliquantatechnologies.com for help.'].join('\n\n');
 let state='failed';try{const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'siliquanta-portal-invitation-'+r.id+'-'+r.delivery_generation},body:JSON.stringify({from,to:[r.email],subject,text:body}),signal:AbortSignal.timeout(5000)});if(response.ok)state='sent'}catch{}
 await sql`UPDATE siliquanta.portal_invitations SET state=${state},sent_at=CASE WHEN ${state}='sent' THEN now() ELSE sent_at END WHERE id=${id}::bigint AND state='sending' AND delivery_generation=${r.delivery_generation}`;
 return state;
}
export async function tryPortalInvitation(id:string|null|undefined){if(!id)return 'not_requested';try{return await deliverPortalInvitation(id)}catch{return 'pending'}}
