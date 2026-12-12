import 'server-only';
import {admin} from './admin';
import {trainerAccess,trainerPageAccess} from './trainer-access';
import {verifiedIdentity} from './verified-identity';
import {db,type AuditActor} from './db';
import {recordId} from './lms-shared';
export function canAcademicOverride(email:string){return (process.env.ACADEMIC_OVERRIDE_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).includes(email.toLowerCase())}
export async function academicReadScope(batch:string,course:string,trainer:boolean){
 if(!recordId.safeParse(batch).success)return null;
 if(trainer){const t=await trainerPageAccess(),b=t?.batches.find(x=>x.id===batch&&x.course_slug===course);return t&&b?{batch:b,isAdmin:false,canOverride:false}:null}
 const a=await admin();if(!a)return null;const r=await db()`SELECT id::text,title,course_slug FROM siliquanta.batches WHERE id=${batch}::bigint AND course_slug=${course}`;
 return r[0]?{batch:r[0],isAdmin:true,canOverride:canAcademicOverride(a.email)}:null;
}
export async function academicWriteScope(batch:string,course:string,form:FormData){
 if(!recordId.safeParse(batch).success)return null;
 const a=await admin(),reason=String(form.get('overrideReason')||'').trim();
 if(a&&reason.length>=10&&reason.length<=500&&canAcademicOverride(a.email)){
  const scope=await academicReadScope(batch,course,false);if(scope)return {actor:a.id,isAdmin:true,audit:{...a,role:'admin',reason} as AuditActor,batch:scope.batch};
 }
 const t=await trainerAccess(),b=t?.batches.find(x=>x.id===batch&&x.course_slug===course),identity=await verifiedIdentity();
 if(!t||!b||!identity||identity.id!==t.id)return null;
 return {actor:t.id,isAdmin:false,audit:{...identity,role:'trainer'} as AuditActor,batch:b};
}
