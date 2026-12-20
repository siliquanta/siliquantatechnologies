import {notFound,redirect} from 'next/navigation';
import {LeadEditor,type Lead} from '../../../../components/admin/crm-dialogs';
import {admin} from '../../../../lib/admin';
import {db} from '../../../../lib/db';
import {getAllCourses} from '../../../../lib/catalog';
import LeadFollowUpHistory from '../../../../components/admin/lead-followup-history';
import {readLeadFollowUpHistory} from '../../../../lib/crm-followup-history';
import {leadDetailHref,leadListHref,validLeadId} from '../../../../lib/crm-lead-route';

export const dynamic='force-dynamic';

type Props={
 params:Promise<{id:string}>;
 searchParams:Promise<Record<string,string|string[]|undefined>>;
};

export default async function Page({params,searchParams}:Props){
 const actor=await admin();if(!actor)redirect('/admin');
 const [{id},search]=await Promise.all([params,searchParams]);
 if(!validLeadId(id))notFound();
 const sql=db();
 const [lead]=await sql`SELECT l.id::text,l.name,l.email,l.phone,l.course_slug,l.qualification,l.source,l.priority,l.pipeline_stage,l.status,l.updated_at::text,l.archived_at::text,l.message,l.campaign,
  to_char(l.follow_up_at AT TIME ZONE 'Asia/Kolkata','YYYY-MM-DD"T"HH24:MI') AS local_due,
  n.state AS notification_state,n.id::text AS notification_id
  FROM siliquanta.leads l
  LEFT JOIN LATERAL (SELECT id,state FROM siliquanta.notifications WHERE lead_id=l.id ORDER BY id DESC LIMIT 1) n ON true
  WHERE l.id=${id}::bigint` as Lead[];
 if(!lead)notFound();
 const [courses,history]=await Promise.all([getAllCourses(),readLeadFollowUpHistory(sql,id,actor.id,search.historyPage)]);
 const detailHref=leadDetailHref(id,search,Number(search.page)||1);
 const pageHref=(page:number)=>detailHref+(page>1?(detailHref.includes('?')?'&':'?')+'historyPage='+page:'')+'#follow-up-history';
 const links={newer:history.page>1?pageHref(history.page-1):undefined,older:history.page*history.pageSize<history.total?pageHref(history.page+1):undefined};
 return <>
  <LeadEditor key={id} lead={lead} courses={courses} notes={[]} backHref={leadListHref(search)} latestHistoryHref={search.historyPage?detailHref:undefined}/>
  <LeadFollowUpHistory history={history} links={links} archived={!!lead.archived_at}/>
 </>;
}
