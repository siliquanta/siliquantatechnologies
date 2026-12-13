import {noticeActor,type PortalRole} from '../../lib/portal-notices';
import {db} from '../../lib/db';
import {istDate} from '../../lib/lms-shared';
import {Empty} from '../admin/ui';
import NotificationCenter,{type Notice,type Delivery} from './notification-center';
export default async function NotificationInbox({role,batch}:{role:PortalRole;batch?:string}){
 const a=await noticeActor(role);if(!a)return <Empty title="Notifications unavailable" description="Sign in with an authorized portal account."/>;
 const sql=db();
 const [rows,due,deliveries]=await Promise.all([
 sql`SELECT n.id::text,n.title,n.event_type,n.created_at::text,n.batch_id::text,b.title AS batch_title,(r.read_at IS NOT NULL) AS read FROM siliquanta.portal_notifications n LEFT JOIN siliquanta.batches b ON b.id=n.batch_id LEFT JOIN siliquanta.portal_notification_reads r ON r.notification_id=n.id AND r.actor=${a.id} AND r.role=${role} WHERE n.audience=${role} AND siliquanta.notice_allowed(n.id,${a.id},${a.email.toLowerCase()},${role}) ORDER BY n.id DESC LIMIT 100`,
 role==='admin'?sql`SELECT count(*)::int n FROM siliquanta.leads WHERE status IN ('new','contacted') AND archived_at IS NULL AND follow_up_at<=now()`:role==='student'?sql`SELECT count(*)::int n FROM siliquanta.assignments a JOIN siliquanta.enrollments e ON e.batch_id=a.batch_id JOIN siliquanta.students s ON s.id=e.student_id WHERE a.published AND a.due_at BETWEEN now() AND now()+interval '3 days' AND e.status='active' AND s.status='active' AND s.clerk_user_id=${a.id} AND s.email=${a.email} AND NOT EXISTS(SELECT 1 FROM siliquanta.assignment_submissions sub WHERE sub.assignment_id=a.id AND sub.enrollment_id=e.id)`:sql`WITH eligible AS (SELECT bt.batch_id FROM siliquanta.batch_trainers bt JOIN siliquanta.trainers t ON t.id=bt.trainer_id WHERE bt.active AND t.active AND t.clerk_user_id=${a.id} AND t.email=${a.email.toLowerCase()}) SELECT ((SELECT count(*)::int FROM siliquanta.assignment_submissions sub JOIN eligible x ON x.batch_id=sub.batch_id JOIN siliquanta.assignments task ON task.id=sub.assignment_id WHERE sub.score IS NULL AND task.published)+(SELECT count(*)::int FROM siliquanta.student_questions q JOIN eligible x ON x.batch_id=q.batch_id WHERE coalesce(q.reply,'')=''))::int AS n`,
 role==='admin'?sql`SELECT e.id::text,e.email,e.state,e.attempts,n.title,e.attempted_at::text,e.sent_at::text FROM siliquanta.portal_notice_emails e JOIN siliquanta.portal_notifications n ON n.id=e.notification_id ORDER BY e.id DESC LIMIT 50`:[]
 ]);
 const notices:Notice[]=rows.map(r=>({id:String(r.id),title:String(r.title),event:String(r.event_type),date:istDate(r.created_at)+' IST',day:new Date(r.created_at).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'long',year:'numeric'}),batch:r.batch_title?String(r.batch_title):'Workspace',read:!!r.read}));
 const queue:Delivery[]=deliveries.map(r=>({id:String(r.id),email:String(r.email),state:String(r.state),attempts:Number(r.attempts),title:String(r.title),date:r.sent_at||r.attempted_at?istDate(r.sent_at||r.attempted_at)+' IST':null}));
 const deliveryEnabled=process.env.PORTAL_NOTICE_EMAIL_ENABLED==='1'&&!!process.env.RESEND_API_KEY&&!!process.env.NOTIFICATION_FROM&&!!process.env.PORTAL_INVITATION_ORIGIN;
 const dueHref=role==='admin'?'/admin/enquiries?due=overdue':role==='trainer'?'/trainer?view=grading':'/student/assignments'+(batch?'?batch='+encodeURIComponent(batch):'');
 return <NotificationCenter key={role+':'+a.id} role={role} notices={notices} deliveries={queue} due={Number(due[0]?.n||0)} dueHref={dueHref} deliveryEnabled={deliveryEnabled} scheduled={process.env.PORTAL_SCHEDULED_DELIVERY==='1'&&!!process.env.CRON_SECRET}/>;
}
