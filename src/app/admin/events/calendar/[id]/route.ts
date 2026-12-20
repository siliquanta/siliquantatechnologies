import {admin} from '../../../../../lib/admin';
import {db} from '../../../../../lib/db';
import {recordId} from '../../../../../lib/lms-shared';

export const dynamic='force-dynamic';
export const runtime='nodejs';

export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 const actor=await admin(),{id}=await params;
 if(!actor||!recordId.safeParse(id).success)return new Response(null,{status:404,headers});
 const [row]=await db()`SELECT ics_text FROM siliquanta.marketing_event_calendar_invites WHERE event_id=${id}::bigint`;
 if(!row?.ics_text)return new Response(null,{status:404,headers});
 return new Response(row.ics_text,{headers:{...headers,'Content-Type':'text/calendar; charset=utf-8','Content-Disposition':'attachment; filename="session-'+id+'.ics"','X-Robots-Tag':'noindex'}});
}
