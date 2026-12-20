'use server';
import {z} from 'zod';
import {admin} from '../../../lib/admin';
import {db} from '../../../lib/db';
import {revalidatePath} from 'next/cache';
import {isActiveCourse} from '../../../lib/catalog';
import {recordId,type Result} from '../../../lib/lms-shared';
import {tryPortalInvitation} from '../../../lib/portal-invitations';
const course=z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const lifecycle=z.enum(['draft','upcoming','admissions_open','ongoing','on_hold','completed','cancelled','archived']);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>{const d=new Date(s+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s});
const scope={batch:recordId,course};
const refresh=()=>{revalidatePath('/admin/learning');revalidatePath('/admin/people');revalidatePath('/trainer');revalidatePath('/student','layout');revalidatePath('/','layout')};
export async function createBusinessBatch(form:FormData):Promise<Result>{
 const actor=await admin();if(!actor)return {ok:false,message:'Access denied.'};
 const d=z.object({course,title:z.string().trim().min(3).max(150),starts:date,ends:z.union([date,z.literal('')]),capacity:z.union([z.literal(''),z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(10000))]),schedule:z.string().trim().max(300),description:z.string().trim().max(2000),lifecycle}).safeParse(Object.fromEntries(form));
 if(!d.success||d.data.ends&&d.data.ends<d.data.starts)return {ok:false,message:'Check the batch name, dates, capacity and schedule.'};
 const x=d.data;try{if(!await isActiveCourse(x.course))return {ok:false,message:'Choose an available course.'};await db({...actor,role:'admin'})`WITH b AS (INSERT INTO siliquanta.batches(course_slug,title,starts_on,ends_on,capacity,schedule,description,lifecycle,published) VALUES(${x.course},${x.title},${x.starts}::date,${x.ends||null}::date,${x.capacity||null},${x.schedule},${x.description},${x.lifecycle},false) RETURNING id) INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) SELECT ${actor.id},'batch.created',id::text,${actor.name},${actor.email},'admin' FROM b`;refresh();return {ok:true,message:'Batch created. Website visibility remains private until published.'}}catch{return {ok:false,message:'Unable to create the batch.'}}
}
export async function updateBatchLifecycle(form:FormData):Promise<Result>{
 const actor=await admin();if(!actor)return {ok:false,message:'Access denied.'};const d=z.object({...scope,lifecycle,expected:lifecycle}).safeParse(Object.fromEntries(form));if(!d.success)return {ok:false,message:'Invalid lifecycle.'};const x=d.data;
 const r=await db({...actor,role:'admin'})`WITH b AS (UPDATE siliquanta.batches SET lifecycle=${x.lifecycle} WHERE id=${x.batch}::bigint AND course_slug=${x.course} AND lifecycle=${x.expected} AND lifecycle<>${x.lifecycle} RETURNING id) INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) SELECT ${actor.id},'batch.lifecycle.'||${x.lifecycle},id::text,${actor.name},${actor.email},'admin' FROM b RETURNING target`;refresh();return r.length?{ok:true,message:'Batch lifecycle updated.'}:{ok:false,message:'No change saved. Refresh the batch.'}
}
export async function assignBusinessTrainer(form:FormData):Promise<Result>{
 const actor=await admin();if(!actor)return {ok:false,message:'Access denied.'};
 const d=z.object({...scope,email:z.string().trim().toLowerCase().email().max(254),name:z.string().trim().max(150).default(''),mode:z.enum(['existing','invite'])}).safeParse(Object.fromEntries(form));if(!d.success)return {ok:false,message:'Select a trainer or enter a valid email.'};const x=d.data;
 let rows;try{rows=await db({...actor,role:'admin'})`SELECT trainer_id::text,invitation_id::text FROM siliquanta.assign_or_invite_trainer(${x.email},${x.name},${x.batch}::bigint,${x.course},${x.mode==='invite'},${actor.id},${actor.name},${actor.email})`}catch{return {ok:false,message:'Unable to assign trainer.'}}
 if(!rows.length)return {ok:false,message:'Trainer or batch unavailable. Check eligibility.'};
 const delivery=await tryPortalInvitation(rows[0].invitation_id);refresh();
 return {ok:true,message:x.mode==='existing'?'Trainer assigned.':delivery==='sent'?'Trainer assigned and invitation email accepted by provider.':'Trainer assigned. Invitation pending or previously queued; check delivery status.'};
}
export async function revokeBusinessTrainer(form:FormData):Promise<Result>{
 const actor=await admin();if(!actor)return {ok:false,message:'Access denied.'};const d=z.object({...scope,trainer:recordId}).safeParse(Object.fromEntries(form));if(!d.success)return {ok:false,message:'Invalid trainer.'};const x=d.data;
 const rows=await db({...actor,role:'admin'})`WITH c AS (UPDATE siliquanta.batch_trainers bt SET active=false FROM siliquanta.batches b,siliquanta.trainers t WHERE bt.batch_id=b.id AND bt.trainer_id=t.id AND b.id=${x.batch}::bigint AND b.course_slug=${x.course} AND t.id=${x.trainer}::bigint AND bt.active RETURNING bt.trainer_id,t.email), revoked AS (UPDATE siliquanta.portal_invitations i SET state='revoked' FROM c WHERE i.role='trainer' AND i.batch_id=${x.batch}::bigint AND i.email=c.email RETURNING i.id) INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) SELECT ${actor.id},'trainer.batch.revoked',trainer_id::text||':'||${x.batch},${actor.name},${actor.email},'admin' FROM c RETURNING target`;refresh();return rows.length?{ok:true,message:'Trainer batch access removed.'}:{ok:false,message:'Assignment already unavailable.'};
}
export async function retryPortalInvitation(form:FormData):Promise<Result>{
 const actor=await admin();if(!actor)return {ok:false,message:'Access denied.'};const id=recordId.safeParse(form.get('id'));if(!id.success)return {ok:false,message:'Invalid invitation.'};const result=await tryPortalInvitation(id.data);revalidatePath('/admin/people');revalidatePath('/admin/learning');if(result==='sent')return {ok:true,message:'Email accepted by the provider. Inbox delivery is not confirmed.'};
 if(result==='existing_account')return {ok:true,message:'This email already has an account. Ask the recipient to sign in.'};
 if(result==='failed')return {ok:false,message:'The provider did not confirm the send. Review the latest attempt before retrying.'};
 if(result==='not_pending'||result==='unavailable')return {ok:false,message:'No delivery attempt was started. Refresh the invitation to see its current status.'};
 return {ok:false,message:'No new send was confirmed. Check the invitation status before retrying.'};
}

export async function renewPortalInvitation(form:FormData):Promise<Result>{
 const actor=await admin();if(!actor)return {ok:false,message:'Access denied.'};const d=z.object({id:recordId,confirmed:z.literal('yes')}).safeParse(Object.fromEntries(form));if(!d.success)return {ok:false,message:'Confirm sending a new invitation.'};
 const rows=await db({...actor,role:'admin'})`WITH renewed AS (UPDATE siliquanta.portal_invitations i SET token=gen_random_uuid(),state='pending',attempts=0,attempted_at=NULL,first_attempt_at=NULL,sent_at=NULL,expires_at=now()+interval '14 days',delivery_generation=delivery_generation+1 WHERE i.id=${d.data.id}::bigint AND (i.state<>'sending' OR i.attempted_at<now()-interval '5 minutes') AND ((to_jsonb(i)->>'clerk_attempt_generation') IS NULL OR (to_jsonb(i)->>'clerk_revoked_at') IS NOT NULL) AND ((i.role='trainer' AND EXISTS(SELECT 1 FROM siliquanta.trainers t JOIN siliquanta.batch_trainers bt ON bt.trainer_id=t.id WHERE t.email=i.email AND t.active AND bt.active AND bt.batch_id=i.batch_id)) OR (i.role='student' AND EXISTS(SELECT 1 FROM siliquanta.students s JOIN siliquanta.enrollments e ON e.student_id=s.id WHERE s.email=i.email AND s.status='active' AND e.batch_id=i.batch_id AND e.status IN ('active','completed')))) RETURNING id) INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) SELECT ${actor.id},'invitation.renewed',id::text,${actor.name},${actor.email},'admin' FROM renewed RETURNING target`;
 if(!rows.length)return {ok:false,message:'Invitation cannot be renewed: check current access or delivery in progress.'};
 const result=await tryPortalInvitation(d.data.id);revalidatePath('/admin/people');revalidatePath('/admin/learning');return {ok:true,message:result==='sent'?'New invitation email accepted by provider.':'New invitation queued; delivery has not been confirmed.'};
}
export async function revokePortalInvitation(form:FormData):Promise<Result>{
 const actor=await admin();if(!actor)return {ok:false,message:'Access denied.'};const d=z.object({id:recordId,confirmed:z.literal('yes')}).safeParse(Object.fromEntries(form));if(!d.success)return {ok:false,message:'Confirm revocation.'};
 const rows=await db({...actor,role:'admin'})`WITH revoked AS (UPDATE siliquanta.portal_invitations SET state='revoked',expires_at=now() WHERE id=${d.data.id}::bigint AND state<>'revoked' RETURNING id) INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) SELECT ${actor.id},'invitation.revoked',id::text,${actor.name},${actor.email},'admin' FROM revoked RETURNING target`;
 if(process.env.PORTAL_CLERK_INVITATIONS_LOCAL==='1'||process.env.VERCEL_ENV==='production'){
  const {revokeClerkPortalInvitation}=await import('../../../lib/portal-clerk-invitations');
  if(await revokeClerkPortalInvitation(d.data.id)==='unconfirmed'){
   revalidatePath('/admin/people');
   return {ok:false,message:'Portal link revoked. Clerk revocation could not be confirmed; do not renew this invitation yet.'};
  }
 }
 revalidatePath('/admin/people');return rows.length?{ok:true,message:'Invitation revoked. Manage course or trainer access separately.'}:{ok:false,message:'Invitation already revoked.'};
}
