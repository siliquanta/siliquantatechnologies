'use server';
import {z} from 'zod';
import {admin} from '../../../lib/admin';
import {db} from '../../../lib/db';
import {isActiveCourse} from '../../../lib/catalog';
import {revalidatePath,revalidateTag} from 'next/cache';

const slugSchema=z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(100);
export async function saveBatch(form:FormData){const user=await admin();if(!user)throw Error('Unauthorized');const d=z.object({id:z.string().regex(/^\d*$/),slug:slugSchema,title:z.string().trim().min(3).max(150),starts:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),schedule:z.string().max(300)}).parse(Object.fromEntries(form));if(!await isActiveCourse(d.slug))throw Error('Choose an available course');const sql=db({...user,role:'admin'});const publish=form.get('published')==='yes';if(d.id){const rows=await sql`WITH changed AS (UPDATE siliquanta.batches SET title=${d.title},starts_on=${d.starts}::date,schedule=${d.schedule},published=${publish} WHERE id=${d.id}::bigint AND course_slug=${d.slug} RETURNING id) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${user.id},'batch.update',id::text FROM changed RETURNING target`;if(!rows.length)throw Error('Batch not found')}else{await sql`WITH inserted AS (INSERT INTO siliquanta.batches(course_slug,title,starts_on,schedule,published) VALUES(${d.slug},${d.title},${d.starts}::date,${d.schedule},${publish}) RETURNING id) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${user.id},'batch.create',id::text FROM inserted`}revalidateTag('public-catalog');revalidatePath('/admin/learning');revalidatePath('/','layout')}
