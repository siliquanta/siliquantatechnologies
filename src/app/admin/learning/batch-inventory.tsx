import Link from 'next/link';
import {getCourses} from '../../../lib/catalog';
import {readPortalList} from '../../../lib/portal-list-query';
import {listFilters,type ListColumn,type ListParams} from '../../../lib/portal-list-model';
import ListPageHeading from '../../../components/lms/list-page-heading';
import PortalList from '../../../components/lms/portal-list';
import {Status} from '../../../components/admin/ui';
import BatchScheduleDialog from '../../../components/admin/batch-schedule-dialog';
import {LifecycleDialog} from '../../../components/admin/business-dialogs';

export default async function BatchInventory({params:p}:{params:ListParams}){
 const courses=await getCourses();
 const columns:ListColumn[]=[{key:'title',label:'Batch'},{key:'course_slug',label:'Course',exact:true},{key:'starts_on',label:'Start date'},{key:'schedule',label:'Schedule',defaultHidden:true},{key:'students',label:'Enrolled',numeric:true},{key:'lifecycle',label:'Batch status',exact:true},{key:'visibility',label:'Website visibility',exact:true},{key:'actions',label:'Actions',action:true}];
 const {rows,state}=await readPortalList(p,columns,'starts_on','desc')`SELECT b.id::text,b.course_slug,b.title,b.starts_on::text,b.schedule,b.published,b.lifecycle,CASE WHEN b.published THEN 'published' ELSE 'private' END visibility,count(e.id)::int students FROM siliquanta.batches b LEFT JOIN siliquanta.enrollments e ON e.batch_id=b.id GROUP BY b.id`;

 return <><ListPageHeading title="Training batches" count={state.total} description="Learning management · Manage training schedules, admissions status, and website visibility across courses."><Link className="aw-secondary" href="/admin/learning">All courses</Link><BatchScheduleDialog courses={courses}/></ListPageHeading><PortalList listKey="admin-website-batches" title="All batches" columns={columns} server={state} filters={listFilters(columns,[{key:'lf_title',label:'Batch name',defaultVisible:true},{key:'lf_course_slug',label:'Course',kind:'select',defaultVisible:true,options:courses.map(c=>({value:c.slug,label:c.title}))},{key:'lf_visibility',label:'Website visibility',kind:'select',defaultVisible:true,options:[{value:'published',label:'Published'},{value:'private',label:'Private'}]},{key:'lf_starts_on',label:'Start date',kind:'date',defaultVisible:true}])} rows={rows.map(b=>{const href='/admin/learning?'+new URLSearchParams({course:b.course_slug,batch:b.id});return {id:b.id,actionLabel:b.title,cells:[<Link className="aw-textlink" href={href}>{b.title}</Link>,courses.find(c=>c.slug===b.course_slug)?.title||b.course_slug,b.starts_on,b.schedule||'—',b.students,<Status value={b.lifecycle}/>,<Status value={b.visibility}/>,<><BatchScheduleDialog batch={{id:b.id,course:b.course_slug,title:b.title,startsOn:b.starts_on,schedule:b.schedule,published:b.published}} courseTitle={courses.find(c=>c.slug===b.course_slug)?.title||b.course_slug}/><LifecycleDialog course={b.course_slug} batch={b.id} status={b.lifecycle}/><Link className="aw-secondary" href={href}>View students</Link></>]}})} emptyTitle="No matching batches" emptyDescription="Create a batch or adjust the filters."/></>
}
