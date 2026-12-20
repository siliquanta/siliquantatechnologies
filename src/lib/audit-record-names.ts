import 'server-only';
import {db} from './db';
import {getAllCourses} from './catalog';
import {auditRecord,type AuditDisplayRow} from './audit-display';

export async function resolveAuditRecordNames(rows:AuditDisplayRow[]){
 const unique=new Map<string,{type:string;ref:string}>();
 for(const row of rows){const lookup=auditRecord(row).lookup;if(lookup)unique.set(lookup.type+':'+lookup.ref,lookup)}
 const records=[...unique.values()];
 const byId=records.filter(r=>r.type!=='course');
 const courses=records.some(r=>r.type==='course')?getAllCourses():Promise.resolve([]);
 const names=byId.length?db()`WITH wanted AS MATERIALIZED (
  SELECT type,ref::bigint AS id FROM jsonb_to_recordset(${JSON.stringify(byId)}::jsonb) AS r(type text,ref text)
 )
 SELECT w.type,w.id::text AS ref,p.title AS name,p.kind FROM wanted w JOIN siliquanta.marketing_events p ON w.type='event' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.title,NULL FROM wanted w JOIN siliquanta.blog_posts p ON w.type='blog' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.title,NULL FROM wanted w JOIN siliquanta.batches p ON w.type='batch' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.name,NULL FROM wanted w JOIN siliquanta.leads p ON w.type='lead' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,l.name,NULL FROM wanted w JOIN siliquanta.lead_notes n ON w.type='leadNote' AND n.id=w.id JOIN siliquanta.leads l ON l.id=n.lead_id
 UNION ALL SELECT w.type,w.id::text,p.display_name,NULL FROM wanted w JOIN siliquanta.students p ON w.type='student' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.display_name,NULL FROM wanted w JOIN siliquanta.trainers p ON w.type='trainer' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,s.display_name,NULL FROM wanted w JOIN siliquanta.enrollments e ON w.type='enrollment' AND e.id=w.id JOIN siliquanta.students s ON s.id=e.student_id
 UNION ALL SELECT w.type,w.id::text,p.title,NULL FROM wanted w JOIN siliquanta.announcements p ON w.type='announcement' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.subject,NULL FROM wanted w JOIN siliquanta.student_questions p ON w.type='question' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.title,NULL FROM wanted w JOIN siliquanta.assignments p ON w.type='assignment' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.title,NULL FROM wanted w JOIN siliquanta.assessments p ON w.type='assessment' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.title,NULL FROM wanted w JOIN siliquanta.learning_items p ON w.type='learningItem' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.title,NULL FROM wanted w JOIN siliquanta.batch_modules p ON w.type='module' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,'Receipt '||p.receipt_no,NULL FROM wanted w JOIN siliquanta.offline_payments p ON w.type='payment' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,'Refund '||p.reference,NULL FROM wanted w JOIN siliquanta.payment_refunds p ON w.type='refund' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,p.student_name,NULL FROM wanted w JOIN siliquanta.certificates p ON w.type='certificate' AND p.id=w.id
 UNION ALL SELECT w.type,w.id::text,'Invitation for '||p.email,NULL FROM wanted w JOIN siliquanta.portal_invitations p ON w.type='invitation' AND p.id=w.id`:Promise.resolve([]);
 const [matched,allCourses]=await Promise.all([names,courses]);
 const resolved=new Map<string,{name?:string;kind?:string}>();
 for(const item of matched)resolved.set(item.type+':'+item.ref,{name:item.name?.trim()||undefined,kind:item.kind||undefined});
 for(const course of allCourses)resolved.set('course:'+course.slug,{name:course.title});
 return resolved;
}
