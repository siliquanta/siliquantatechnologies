'use server';
import {z} from 'zod';
import {noticeActor,deliverNoticeEmail} from '../lib/portal-notices';
import {db} from '../lib/db';
import {recordId,type Result} from '../lib/lms-shared';
import {revalidatePath} from 'next/cache';
export async function markNoticeRead(form:FormData):Promise<Result>{
 const d=z.object({id:recordId,role:z.enum(['admin','student','trainer'])}).safeParse(Object.fromEntries(form));if(!d.success)return {ok:false,message:'Invalid notification.'};
 const a=await noticeActor(d.data.role);if(!a)return {ok:false,message:'Access denied.'};
 const rows=await db(a)`INSERT INTO siliquanta.portal_notification_reads(notification_id,actor,role) SELECT ${d.data.id}::bigint,${a.id},${a.role} WHERE siliquanta.notice_allowed(${d.data.id}::bigint,${a.id},${a.email.toLowerCase()},${a.role}) ON CONFLICT DO NOTHING RETURNING notification_id`;revalidatePath('/'+a.role);revalidatePath('/'+a.role+'/notifications');return rows.length?{ok:true,message:'Marked read.'}:{ok:false,message:'Notification already read or unavailable.'}
}
export async function retryNoticeEmail(form:FormData):Promise<Result>{
 const a=await noticeActor('admin');if(!a)return {ok:false,message:'Access denied.'};const d=recordId.safeParse(form.get('id'));if(!d.success)return {ok:false,message:'Invalid delivery.'};
 let state:string;try{state=await deliverNoticeEmail(d.data)}catch{state='failed'}
 await db(a)`INSERT INTO siliquanta.audit(actor,action,target) VALUES(${a.id},${'notification.delivery.'+state},${d.data})`;revalidatePath('/admin/notifications');return state==='sent'?{ok:true,message:'Email accepted by provider.'}:{ok:false,message:'Email not sent: '+state.replaceAll('_',' ')};
}

export async function markNoticesRead(form:FormData):Promise<Result>{
 const d=z.object({ids:z.array(recordId).min(1).max(100),role:z.enum(['admin','student','trainer'])}).safeParse({ids:[...new Set(form.getAll('ids'))],role:form.get('role')});
 if(!d.success)return {ok:false,message:'Invalid notification selection.'};
 const a=await noticeActor(d.data.role);if(!a)return {ok:false,message:'Access denied.'};
 const rows=await db(a)`INSERT INTO siliquanta.portal_notification_reads(notification_id,actor,role) SELECT n.id,${a.id},${a.role} FROM siliquanta.portal_notifications n WHERE n.id=ANY(${d.data.ids}::bigint[]) AND siliquanta.notice_allowed(n.id,${a.id},${a.email.toLowerCase()},${a.role}) ON CONFLICT DO NOTHING RETURNING notification_id`;
 revalidatePath('/'+a.role);revalidatePath('/'+a.role+'/notifications');return {ok:true,message:rows.length+' notifications marked read.'};
}
