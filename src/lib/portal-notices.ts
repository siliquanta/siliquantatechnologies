import 'server-only';
import {admin} from './admin';
import {studentAccess} from './student-access';
import {trainerAccess} from './trainer-access';
import {verifiedIdentity} from './verified-identity';
import {db,type AuditActor} from './db';
export type PortalRole='admin'|'student'|'trainer';
export async function noticeActor(role:PortalRole):Promise<AuditActor|null>{
 if(role==='admin'){const a=await admin();return a?{...a,role}:null}
 if(role==='student'){const s=await studentAccess();return s?.studentId?{id:s.userId,email:s.email,name:s.name,role}:null}
 const t=await trainerAccess(),i=await verifiedIdentity();return t&&i&&t.id===i.id?{...i,email:t.email,role}:null;
}
export async function deliverNoticeEmail(id:string){
 const key=process.env.RESEND_API_KEY,from=process.env.NOTIFICATION_FROM,originRaw=process.env.PORTAL_INVITATION_ORIGIN;
 if(process.env.PORTAL_NOTICE_EMAIL_ENABLED!=='1'||!key||!from||!originRaw)return 'not_configured';
 let origin:string;try{const u=new URL(originRaw);if(u.protocol!=='https:')return 'not_configured';origin=u.origin}catch{return 'not_configured'}
 const sql=db(),recipient=(await sql`SELECT email FROM siliquanta.portal_notice_emails WHERE id=${id}::bigint`)[0];
 if(!recipient)return 'unavailable';
 if(process.env.VERCEL_ENV!=='production'&&!(process.env.PORTAL_INVITATION_TEST_EMAILS||'').split(',').map(v=>v.trim().toLowerCase()).includes(recipient.email))return 'test_recipient_required';
 // Avoid delivering a fee reminder after the relevant instalment has been paid or removed.
 await sql`UPDATE siliquanta.portal_notice_emails e SET state='skipped' FROM siliquanta.fee_reminder_events r WHERE e.id=${id}::bigint AND e.notification_id=r.notification_id AND e.state IN ('pending','failed') AND (siliquanta.fee_due_balance(r.enrollment_id,r.due_on)=0 OR NOT EXISTS(SELECT 1 FROM siliquanta.fee_agreements f CROSS JOIN LATERAL jsonb_array_elements(f.installments) v WHERE f.enrollment_id=r.enrollment_id AND (v->>'due')::date=r.due_on))`;
 const rows=await sql`UPDATE siliquanta.portal_notice_emails e SET state='sending',attempts=attempts+1,attempted_at=now(),first_attempt_at=coalesce(first_attempt_at,now()) FROM siliquanta.portal_notifications n WHERE e.id=${id}::bigint AND n.id=e.notification_id AND (e.state IN ('pending','failed') OR (e.state='sending' AND e.attempted_at<now()-interval '5 minutes')) AND NOT EXISTS(SELECT 1 FROM siliquanta.fee_reminder_events r WHERE r.notification_id=n.id AND (siliquanta.fee_due_balance(r.enrollment_id,r.due_on)=0 OR NOT EXISTS(SELECT 1 FROM siliquanta.fee_agreements f CROSS JOIN LATERAL jsonb_array_elements(f.installments) v WHERE f.enrollment_id=r.enrollment_id AND (v->>'due')::date=r.due_on))) AND e.attempts<5 AND (e.first_attempt_at IS NULL OR e.first_attempt_at>now()-interval '23 hours') AND ((n.audience='student' AND EXISTS(SELECT 1 FROM siliquanta.enrollments en JOIN siliquanta.students s ON s.id=en.student_id WHERE en.batch_id=n.batch_id AND (n.enrollment_id IS NULL OR en.id=n.enrollment_id) AND en.status IN ('active','completed') AND s.status='active' AND s.email=e.email)) OR (n.audience='trainer' AND EXISTS(SELECT 1 FROM siliquanta.batch_trainers bt JOIN siliquanta.trainers t ON t.id=bt.trainer_id WHERE bt.batch_id=n.batch_id AND (n.trainer_id IS NULL OR t.id=n.trainer_id) AND bt.active AND t.active AND t.email=e.email))) RETURNING e.id::text,e.email,n.title,n.audience`;
 if(!rows.length)return 'not_pending';const r=rows[0];let state='failed';
 try{const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json','Idempotency-Key':'siliquanta-notice-'+r.id},body:JSON.stringify({from,to:[r.email],subject:'SiliQuanta — '+r.title,text:'Sign in to your SiliQuanta '+r.audience+' portal to review this update: '+origin+'/'+r.audience}),signal:AbortSignal.timeout(5000)});if(res.ok)state='sent'}catch{}
 await sql`UPDATE siliquanta.portal_notice_emails SET state=${state},sent_at=CASE WHEN ${state}='sent' THEN now() ELSE sent_at END WHERE id=${id}::bigint AND state='sending'`;return state;
}
