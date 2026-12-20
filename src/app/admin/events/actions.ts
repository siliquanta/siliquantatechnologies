'use server';
import {admin} from '../../../lib/admin';
import {db} from '../../../lib/db';
import {z} from 'zod';
import {revalidatePath} from 'next/cache';
import {recordId,type Result} from '../../../lib/lms-shared';
import {isActiveCourse} from '../../../lib/catalog';
import {parseEventCalendar} from '../../../lib/event-calendar-invite';
import {readMeetingUrl} from '../../../lib/event-meeting-url';

export async function saveEvent(form:FormData):Promise<Result>{
 const u=await admin();if(!u)return {ok:false,message:'Access denied.'};
 const d=z.object({
  id:z.union([recordId,z.literal('')]),version:z.coerce.number().int().min(0),
  title:z.string().trim().min(3).max(160),description:z.string().trim().min(1).max(4000),
  course:z.string().max(100).regex(/^$|^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  starts:z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/),
  capacity:z.coerce.number().int().min(1).max(10000),published:z.enum(['yes','no'])
 }).safeParse(Object.fromEntries(form));
 if(!d.success)return {ok:false,message:'Check session details.'};
 const hasMeetingUrl=form.has('meetingUrl'),meetingUrl=readMeetingUrl(form.get('meetingUrl'));
 if(hasMeetingUrl&&meetingUrl===undefined)return {ok:false,message:'Enter a valid HTTPS meeting link without embedded credentials, or leave it blank.'};
 const x=d.data,date=new Date(x.starts+'+05:30');
 if(!Number.isFinite(+date)||(!x.id&&+date<=Date.now())||(x.published==='yes'&&+date<=Date.now()))return {ok:false,message:'Choose a future date for a new or published session.'};
 const upload=form.get('calendarFile'),remove=form.get('removeCalendar')==='yes';
 const hasUpload=upload instanceof File&&(upload.size>0||upload.name.toLowerCase().endsWith('.ics'));
 if(hasUpload&&remove)return {ok:false,message:'Choose either a replacement calendar file or removal, not both.'};
 const parsed=hasUpload?await parseEventCalendar(upload,date):null;
 if(parsed&&!parsed.ok)return parsed;
 const calendarText=parsed?.text??null,changeCalendar=hasUpload||remove;
 const pub=x.published==='yes',sql=db({...u,role:'admin'});
 try{
  if(x.course&&!await isActiveCourse(x.course))return {ok:false,message:'Choose an available course.'};
  const rows=x.id?await sql`WITH updated AS MATERIALIZED (
   SELECT e.id,siliquanta.update_marketing_event(e.id,${x.version}::integer,e.kind,${x.title},${x.description},${x.course||null},${date.toISOString()}::timestamptz,${x.capacity}::integer,${pub},${u.id}) AS ok
   FROM siliquanta.marketing_events e LEFT JOIN siliquanta.marketing_event_calendar_invites cal ON cal.event_id=e.id
   WHERE e.id=${x.id}::bigint AND (cal.ics_text IS NULL OR e.starts_at=${date.toISOString()}::timestamptz OR ${changeCalendar}::boolean)
  ), private_link AS (
   INSERT INTO siliquanta.marketing_event_meeting_links(event_id,meeting_url)
   SELECT id,${meetingUrl??null}::text FROM updated WHERE ok AND ${hasMeetingUrl}::boolean
   ON CONFLICT(event_id) DO UPDATE SET meeting_url=EXCLUDED.meeting_url
  ), calendar_invite AS (
   INSERT INTO siliquanta.marketing_event_calendar_invites(event_id,ics_text)
   SELECT id,${calendarText}::text FROM updated WHERE ok AND ${changeCalendar}::boolean
   ON CONFLICT(event_id) DO UPDATE SET ics_text=EXCLUDED.ics_text
  ) SELECT ok FROM updated`:await sql`WITH c AS (
   INSERT INTO siliquanta.marketing_events(kind,title,description,course_slug,starts_at,capacity,published)
   VALUES('webinar',${x.title},${x.description},${x.course||null},${date.toISOString()}::timestamptz,${x.capacity},${pub}) RETURNING id
  ), private_link AS (
   INSERT INTO siliquanta.marketing_event_meeting_links(event_id,meeting_url)
   SELECT id,${meetingUrl??null}::text FROM c WHERE ${meetingUrl??null}::text IS NOT NULL
  ), calendar_invite AS (
   INSERT INTO siliquanta.marketing_event_calendar_invites(event_id,ics_text)
   SELECT id,${calendarText}::text FROM c WHERE ${calendarText}::text IS NOT NULL
  ) INSERT INTO siliquanta.audit(actor,action,target) SELECT ${u.id},'marketing.event.created',id::text FROM c RETURNING target`;
  if(x.id&&!rows.length)return {ok:false,message:'Session unavailable, or replace or remove its calendar invite before changing the start time.'};
  if(!rows.length||(x.id&&!rows[0].ok))return {ok:false,message:'Record changed, capacity too low, or registered session identity is locked.'};
  revalidatePath('/events');revalidatePath('/admin/events');return {ok:true,message:'Session saved.'};
 }catch{return {ok:false,message:'Unable to save session.'}}
}
