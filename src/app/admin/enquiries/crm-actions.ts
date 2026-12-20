'use server';import {admin} from '../../../lib/admin';import {db} from '../../../lib/db';import {z} from 'zod';import {recordId,type Result} from '../../../lib/lms-shared';import {revalidatePath} from 'next/cache';
import {getCourses,isActiveCourse} from '../../../lib/catalog';
import {checkLeadFile,inspectLeadCsv,summarizeLeadImport,type LeadImportSummary,type LeadImportIssue} from '../../../lib/crm-csv';
const stages=['new','contacted','counselling','interested','payment_pending','admission_confirmed','enrolled','deferred','not_interested','lost','closed'] as const;
const sources=['website','brochure','webinar','demo','manual','whatsapp','phone','referral','social_media','other'] as const;
const details=z.object({name:z.string().trim().min(2).max(100),email:z.union([z.literal(''),z.string().trim().toLowerCase().email().max(254)]),phone:z.string().trim().regex(/^$|^\+?[0-9]{7,15}$/),course:z.string().max(100).regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/),qualification:z.string().trim().max(200),source:z.enum(sources),priority:z.enum(['low','normal','high']),due:z.string().regex(/^$|^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),note:z.string().trim().max(2000)});
function followup(due:string){if(!due)return null;const d=new Date(due+'+05:30');if(!Number.isFinite(+d))throw Error('Invalid date');return d.toISOString()}
function refreshCrm(){revalidatePath('/admin/enquiries');revalidatePath('/admin/enquiries/[id]','page');revalidatePath('/admin')}
export async function createManualLead(form:FormData):Promise<Result>{
 const u=await admin();if(!u)return {ok:false,message:'Access denied.'};const d=details.safeParse(Object.fromEntries(form));if(!d.success||(!d.data.email&&!d.data.phone))return {ok:false,message:'Enter a valid name, email or phone, and follow-up details.'};const x=d.data;if(!['manual','whatsapp','phone','referral','social_media','other'].includes(x.source))return {ok:false,message:'Select a manual lead source.'};
 try{if(x.course&&!await isActiveCourse(x.course))return {ok:false,message:'Choose an available course.'};const r=await db({...u,role:'admin'})`SELECT siliquanta.create_manual_lead(${x.name},${x.email},${x.phone},${x.course},${x.qualification},${x.source},${x.priority},${followup(x.due)}::timestamptz,${x.note},${u.id})::text AS id`;if(!r[0]?.id)return {ok:false,message:'A lead with this email or phone already exists. Search the CRM before creating another.'};refreshCrm();return {ok:true,message:'Lead created.'}}catch{return {ok:false,message:'Unable to create lead. Check the entered details.'}}
}
export async function saveFollowUp(form:FormData):Promise<Result>{
 const u=await admin();if(!u)return {ok:false,message:'Access denied.'};
 const data=details.pick({due:true,priority:true,note:true}).extend({id:recordId,expected:z.string().min(1).max(100)}).safeParse(Object.fromEntries(form));
 if(!data.success)return {ok:false,message:'Check follow-up details.'};
 const x=data.data;
 const date=x.due?new Date(x.due+'+05:30'):null;
 if(date&&(!Number.isFinite(+date)||new Date(+date+330*60000).toISOString().slice(0,16)!==x.due))return {ok:false,message:'Enter a valid follow-up date.'};
 try{
  const rows=await db({...u,role:'admin'})`WITH changed AS (
   UPDATE siliquanta.leads SET follow_up_at=${date?.toISOString()||null}::timestamptz,priority=${x.priority},updated_at=now()
   WHERE id=${x.id}::bigint AND updated_at=${x.expected}::timestamptz AND archived_at IS NULL RETURNING id
  ), note AS (
   INSERT INTO siliquanta.lead_notes(lead_id,actor,body) SELECT id,${u.id},${x.note} FROM changed WHERE ${x.note}<>'' RETURNING id
  ) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${u.id},'lead.followup.updated',id::text FROM changed RETURNING target`;
  if(!rows.length)return {ok:false,message:'This lead changed or was archived. Close this dialog, refresh the page and try again.'};
  refreshCrm();return {ok:true,message:'Follow-up saved.'};
 }catch{return {ok:false,message:'Unable to save follow-up.'}}
}

export async function saveLeadDetails(form:FormData):Promise<Result>{return persistLeadDetails(form,true)}
export async function saveLeadProfile(form:FormData):Promise<Result>{return persistLeadDetails(form,false)}
async function persistLeadDetails(form:FormData,includeFollowUp:boolean):Promise<Result>{
 const u=await admin();if(!u)return {ok:false,message:'Access denied.'};const d=details.extend({id:recordId,stage:z.enum(stages),expected:z.string().max(100)}).safeParse({...Object.fromEntries(form),...(!includeFollowUp?{priority:'normal',due:'',note:''}:{})});if(!d.success||(!d.data.email&&!d.data.phone))return {ok:false,message:'Check lead details.'};const x=d.data;const status=x.stage==='enrolled'?'enrolled':['closed','not_interested','lost','deferred'].includes(x.stage)?'closed':x.stage==='new'?'new':'contacted';
 try{if(x.course&&!await isActiveCourse(x.course))return {ok:false,message:'Choose an available course.'};const rows=await db({...u,role:'admin'})`WITH c AS (UPDATE siliquanta.leads l SET name=${x.name},email=${x.email},phone=${x.phone},course_slug=nullif(${x.course},''),qualification=nullif(${x.qualification},''),source=${x.source},priority=CASE WHEN ${includeFollowUp} THEN ${x.priority} ELSE l.priority END,follow_up_at=CASE WHEN ${includeFollowUp} THEN ${followup(x.due)}::timestamptz ELSE l.follow_up_at END,pipeline_stage=${x.stage},status=${status},updated_at=now() WHERE l.id=${x.id}::bigint AND l.updated_at=${x.expected}::timestamptz AND l.archived_at IS NULL AND ((l.status='enrolled' AND ${status}='enrolled' AND l.email=${x.email} AND l.course_slug IS NOT DISTINCT FROM nullif(${x.course},'')) OR (l.status<>'enrolled' AND ${status}<>'enrolled')) AND NOT EXISTS(SELECT 1 FROM siliquanta.leads other WHERE other.id<>l.id AND ((${x.email}<>'' AND lower(other.email)=${x.email} AND l.email IS DISTINCT FROM ${x.email}) OR (${x.phone}<>'' AND regexp_replace(other.phone,'[^0-9]','','g')=regexp_replace(${x.phone},'[^0-9]','','g') AND l.phone IS DISTINCT FROM ${x.phone}))) RETURNING id), n AS (INSERT INTO siliquanta.lead_notes(lead_id,actor,body) SELECT id,${u.id},${x.note} FROM c WHERE ${x.note}<>'' RETURNING id) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${u.id},'lead.details.updated',id::text FROM c RETURNING target`;if(!rows.length)return {ok:false,message:'Lead changed, duplicate contact, archived record or enrolment restriction. Refresh and try again.'};refreshCrm();return {ok:true,message:includeFollowUp?'Lead and follow-up saved.':'Lead details saved.'}}catch{return {ok:false,message:'Unable to update lead.'}}
}
export async function archiveLead(form:FormData):Promise<Result>{
 const u=await admin();if(!u)return {ok:false,message:'Access denied.'};const d=z.object({id:recordId,operation:z.enum(['archive','restore']),confirmed:z.literal('yes')}).safeParse(Object.fromEntries(form));if(!d.success)return {ok:false,message:'Confirm the action.'};const x=d.data;const rows=await db({...u,role:'admin'})`WITH c AS (UPDATE siliquanta.leads SET archived_at=CASE WHEN ${x.operation}='archive' THEN now() ELSE NULL END,updated_at=now() WHERE id=${x.id}::bigint AND ((${x.operation}='archive' AND archived_at IS NULL) OR (${x.operation}='restore' AND archived_at IS NOT NULL)) RETURNING id) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${u.id},'lead.'||${x.operation},id::text FROM c RETURNING target`;refreshCrm();return rows.length?{ok:true,message:'Lead '+(x.operation==='archive'?'archived.':'restored.')}:{ok:false,message:'No change saved.'}
}

async function readLeadCsv(form:FormData){
 const file=form.get('csv');
 if(!(file instanceof File))return {ok:false as const,issue:'format' as const,message:'Choose a CSV file to upload.'};
 const fileCheck=checkLeadFile(file.name,file.size);if(!fileCheck.ok)return fileCheck;
 const parsed=inspectLeadCsv(await file.text());if(!parsed.ok)return parsed;
 const {header,rows}=parsed;
 const courses=await getCourses();const activeSlugs=new Set(courses.map(c=>c.slug));
 const data=[];for(let i=0;i<rows.length;i++){
 const raw={name:'',email:'',phone:'',course:'',qualification:'',source:'manual',priority:'normal',due:'',note:'',...Object.fromEntries(header.map((h,j)=>[h,rows[i][j]]))};
 const d=details.safeParse(raw);
 if(!d.success){const labels:Record<string,string>={name:'name',email:'email address',phone:'phone number',course:'course code',qualification:'qualification',source:'lead source',priority:'priority',due:'follow-up date',note:'note'};const fields=[...new Set(d.error.issues.map(x=>labels[String(x.path[0])]||'lead details'))];return {ok:false as const,issue:'data' as const,message:'Lead record '+(i+1)+': check '+fields.join(', ')+'.'}}
 if(d.data.course&&!activeSlugs.has(d.data.course))return {ok:false as const,issue:'data' as const,message:'Lead record '+(i+1)+': choose an available course code.'};
 if(!d.data.email&&!d.data.phone)return {ok:false as const,issue:'data' as const,message:'Lead record '+(i+1)+' needs an email address or phone number.'};
 if(!['manual','whatsapp','phone','referral','social_media','other'].includes(d.data.source))return {ok:false as const,issue:'data' as const,message:'Lead record '+(i+1)+' needs an accepted lead source.'};
 try{data.push({...d.data,followup:followup(d.data.due)})}catch{return {ok:false as const,issue:'data' as const,message:'Lead record '+(i+1)+' has an invalid follow-up date.'}}
 }
 return {ok:true as const,data,courses};
}
export async function previewLeadCsv(form:FormData){
 const u=await admin();if(!u)return {ok:false as const,issue:undefined,message:'Your admin session has expired or access is unavailable. Sign in and try again.'};
 const parsed=await readLeadCsv(form);if(!parsed.ok)return parsed;
 return {ok:true as const,count:parsed.data.length,rows:parsed.data.slice(0,5).map(x=>({name:x.name,contact:x.email||x.phone,course:parsed.courses.find(c=>c.slug===x.course)?.title||'General enquiry'}))};
}
export async function importLeadCsv(form:FormData):Promise<({ok:true;message:string;summary:LeadImportSummary})|({ok:false;message:string;issue?:LeadImportIssue})>{
 const u=await admin();if(!u)return {ok:false,message:'Access denied.'};
 const parsed=await readLeadCsv(form);if(!parsed.ok)return parsed;const data=parsed.data;
 try{const r=await db({...u,role:'admin'})`SELECT siliquanta.import_manual_leads(${JSON.stringify(data)}::jsonb,${u.id}) AS inserted`;const summary=summarizeLeadImport(data.length,Number(r[0]?.inserted));if(summary.imported>0)refreshCrm();return {ok:true,summary,message:summary.imported+' imported; '+summary.duplicates+' duplicate contacts skipped.'}}catch{return {ok:false,message:'Import failed. The database transaction was rolled back.'}}
}

export async function bulkLeadUpdate(form:FormData):Promise<Result>{
 const u=await admin();if(!u)return {ok:false,message:'Access denied.'};const d=z.object({ids:z.array(recordId).min(1).max(100),operation:z.enum(['archive','restore','priority_low','priority_normal','priority_high']),confirmed:z.literal('yes')}).safeParse({ids:[...new Set(form.getAll('ids'))],operation:form.get('operation'),confirmed:form.get('confirmed')});if(!d.success)return {ok:false,message:'Select records, an operation and confirm.'};const x=d.data;
 try{const r=await db({...u,role:'admin'})`WITH c AS (UPDATE siliquanta.leads SET archived_at=CASE WHEN ${x.operation}='archive' THEN now() WHEN ${x.operation}='restore' THEN NULL ELSE archived_at END,priority=CASE WHEN ${x.operation} LIKE 'priority_%' THEN split_part(${x.operation},'_',2) ELSE priority END,updated_at=now() WHERE id=ANY(${x.ids}::bigint[]) AND ((${x.operation}='archive' AND archived_at IS NULL) OR (${x.operation}='restore' AND archived_at IS NOT NULL) OR (${x.operation} LIKE 'priority_%' AND archived_at IS NULL AND priority<>split_part(${x.operation},'_',2))) RETURNING id) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${u.id},'lead.bulk.'||${x.operation},id::text FROM c RETURNING target`;refreshCrm();return {ok:true,message:r.length+' records updated; '+(x.ids.length-r.length)+' unchanged or unavailable.'}}catch{return {ok:false,message:'Unable to update selected records.'}}
}
