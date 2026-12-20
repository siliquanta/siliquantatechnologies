'use server';import {z} from 'zod';import {admin} from '../../../lib/admin';import {db} from '../../../lib/db';import {revalidatePath,revalidateTag} from 'next/cache';import {contentDefaults,getAllCourses} from '../../../lib/catalog';
const slugSchema=z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
const courseSchema=z.object({title:z.string().trim().min(3).max(150),summary:z.string().trim().min(10).max(3000),duration:z.string().trim().max(100).nullable(),mode:z.literal('Online'),eligibility:z.string().max(3000).nullable(),modules:z.array(z.tuple([z.string().trim().min(1).max(200),z.string().trim().min(1).max(12000)])).min(1).max(40)});
function refreshCatalog(){revalidateTag('public-catalog');revalidatePath('/','layout');revalidatePath('/sitemap.xml')}
export async function saveCourse(form:FormData){
 const user=await admin();if(!user)throw Error('Unauthorized');
 const create=form.get('operation')==='create',slug=slugSchema.parse(String(form.get('slug')||''));
 const all=await getAllCourses(),existing=all.find(c=>c.slug===slug);
 if(create?!!existing:!existing||existing.archived)throw Error('Course unavailable or URL already used');
 const titles=form.getAll('moduleTitle'),details=form.getAll('moduleDetail');if(titles.length!==details.length)throw Error('Invalid modules');
 const content=courseSchema.parse({title:form.get('title'),summary:form.get('summary'),duration:form.get('duration')||null,mode:'Online',eligibility:form.get('eligibility')||null,modules:titles.map((t,i)=>[t,details[i]])});
 const sql=db({...user,role:'admin'});
 const rows=create?await sql`WITH changed AS (INSERT INTO siliquanta.courses(slug,content) VALUES(${slug},${JSON.stringify(content)}::jsonb) ON CONFLICT(slug) DO NOTHING RETURNING slug) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${user.id},'course.create',slug FROM changed RETURNING target`:await sql`WITH changed AS (INSERT INTO siliquanta.courses(slug,content) VALUES(${slug},${JSON.stringify(content)}::jsonb) ON CONFLICT(slug) DO UPDATE SET content=excluded.content,updated_at=now() WHERE NOT coalesce((siliquanta.courses.content->>'archived')::boolean,false) RETURNING slug) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${user.id},'course.update',slug FROM changed RETURNING target`;
 if(!rows.length)throw Error('Course changed or URL already exists');refreshCatalog();
}
export async function archiveCourse(form:FormData){
 const user=await admin();if(!user||form.get('confirmed')!=='yes')throw Error('Confirm archive');
 const slug=slugSchema.parse(form.get('slug'));const existing=(await getAllCourses()).find(c=>c.slug===slug);if(!existing||existing.archived)throw Error('Course unavailable');
 const {slug:unused,...content}=existing;const rows=await db({...user,role:'admin'})`WITH changed AS (INSERT INTO siliquanta.courses(slug,content) SELECT ${slug},${JSON.stringify({...content,archived:true})}::jsonb WHERE NOT EXISTS(SELECT 1 FROM siliquanta.batches WHERE course_slug=${slug}) AND NOT EXISTS(SELECT 1 FROM siliquanta.leads WHERE course_slug=${slug}) AND NOT EXISTS(SELECT 1 FROM siliquanta.marketing_events WHERE course_slug=${slug}) ON CONFLICT(slug) DO UPDATE SET content=siliquanta.courses.content||'{"archived":true}'::jsonb,updated_at=now() WHERE NOT coalesce((siliquanta.courses.content->>'archived')::boolean,false) RETURNING slug) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${user.id},'course.archive',slug FROM changed RETURNING target`;
 if(!rows.length)throw Error('Course has linked records or is already archived');refreshCatalog();
}
export async function restoreCourse(form:FormData){
 const user=await admin();if(!user)throw Error('Unauthorized');const slug=slugSchema.parse(form.get('slug'));
 const rows=await db({...user,role:'admin'})`WITH changed AS (UPDATE siliquanta.courses SET content=content-'archived',updated_at=now() WHERE slug=${slug} AND coalesce((content->>'archived')::boolean,false) RETURNING slug) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${user.id},'course.restore',slug FROM changed RETURNING target`;if(!rows.length)throw Error('Course unavailable');refreshCatalog()
}
export async function saveContent(form:FormData){const user=await admin();if(!user)throw Error('Unauthorized');const keys=Object.keys(contentDefaults).filter(key=>form.has(key));if(!keys.length)throw Error('No content to save');const values=keys.map(key=>({key,value:z.string().trim().min(1).max(3000).parse(form.get(key))}));const sql=db({...user,role:'admin'});await sql`WITH changed AS (INSERT INTO siliquanta.site_content(key,value) SELECT key,value FROM jsonb_to_recordset(${JSON.stringify(values)}::jsonb) AS x(key text,value text) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=now() RETURNING key) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${user.id},'content.update',key FROM changed`;revalidateTag('public-catalog');revalidatePath('/','layout')}
