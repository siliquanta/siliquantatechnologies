import 'server-only';
import {db} from './db';

// Delivery is independent of enrolment/assignment success. Preview email is restricted to explicitly authorized test addresses.
export async function deliverPortalInvitation(id:string):Promise<string>{
 const key=process.env.RESEND_API_KEY,from=process.env.PORTAL_INVITATION_FROM??process.env.NOTIFICATION_FROM,raw=process.env.PORTAL_INVITATION_ORIGIN;
 if(process.env.PORTAL_INVITATIONS_ENABLED!=='1'||process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1'||!key||!from||!raw)return 'pending';
 // Production must declare an activation boundary. Existing invitation rows are
 // never claimed, including a retry or a renewed generation of an old row.
 const production=process.env.VERCEL_ENV==='production';
 const boundary=process.env.PORTAL_INVITATION_NOT_BEFORE?.trim();
 let notBefore:string|null=null;
 if(production){
   if(!boundary||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(boundary))return 'pending';
   const time=Date.parse(boundary);
   if(!Number.isFinite(time)||new Date(time).toISOString()!==boundary||time>Date.now())return 'pending';
   notBefore=boundary;
 }
 let origin:string;try{const url=new URL(raw);if(url.protocol!=='https:')return 'pending';origin=url.origin}catch{return 'pending'}
 const sql=db();
 const eligible=await sql`SELECT email FROM siliquanta.portal_invitations WHERE id=${id}::bigint`;
 if(!eligible.length)return 'unavailable';
 if(!production&&!(process.env.PORTAL_INVITATION_TEST_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).includes(eligible[0].email))return 'pending';
 const rows=await sql`UPDATE siliquanta.portal_invitations i SET state='sending',attempts=attempts+1,attempted_at=now(),first_attempt_at=coalesce(first_attempt_at,now())
 FROM siliquanta.batches b WHERE i.id=${id}::bigint AND b.id=i.batch_id AND i.expires_at>now()
 AND (${notBefore}::timestamptz IS NULL OR i.created_at>=${notBefore}::timestamptz)
 AND (i.state IN ('pending','failed') OR (i.state='sending' AND i.attempted_at<now()-interval '5 minutes')) AND i.attempts<5 AND (i.first_attempt_at IS NULL OR i.first_attempt_at>now()-interval '23 hours')
 AND ((i.role='trainer' AND EXISTS(SELECT 1 FROM siliquanta.trainers t JOIN siliquanta.batch_trainers bt ON bt.trainer_id=t.id WHERE t.email=i.email AND t.active AND bt.active AND bt.batch_id=i.batch_id)) OR (i.role='student' AND EXISTS(SELECT 1 FROM siliquanta.students s JOIN siliquanta.enrollments e ON e.student_id=s.id WHERE s.email=i.email AND s.status='active' AND e.batch_id=i.batch_id AND e.status IN ('active','completed'))))
 RETURNING i.id::text,i.delivery_generation,i.role,i.email,i.token::text,b.title,b.course_slug,b.starts_on::text,b.schedule`;
 if(!rows.length)return 'not_pending';const r=rows[0],trainer=r.role==='trainer';
 const link=origin+(trainer?'/trainer/register?invite='+encodeURIComponent(r.token):'/student/register');
 const subject=trainer?'SiliQuanta — trainer batch invitation':'SiliQuanta — activate your student portal';
 const body=['Welcome to SiliQuanta Technologies.',trainer?'You have been assigned to a training batch.':'Your admission has been recorded.', 'Course: '+r.course_slug,'Batch: '+r.title,'Start date: '+r.starts_on,'Schedule (IST): '+(r.schedule||'To be confirmed'),'Register or sign in using this exact email address: '+r.email,link,trainer?'Manage your assigned batch after verifying your email.':'Access your enrolled course after verifying your email.','If you already have an account, use the sign-in option. Contact siliquanta@gmail.com for help.'].join('\n\n');
 let state='failed';try{const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'siliquanta-portal-invitation-'+r.id+'-'+r.delivery_generation},body:JSON.stringify({from,to:[r.email],subject,text:body}),signal:AbortSignal.timeout(5000)});if(response.ok)state='sent'}catch{}
 await sql`UPDATE siliquanta.portal_invitations SET state=${state},sent_at=CASE WHEN ${state}='sent' THEN now() ELSE sent_at END WHERE id=${id}::bigint AND state='sending' AND delivery_generation=${r.delivery_generation}`;
 return state;
}
export async function tryPortalInvitation(id:string|null|undefined){if(!id)return 'not_requested';try{return await deliverPortalInvitation(id)}catch{return 'pending'}}
