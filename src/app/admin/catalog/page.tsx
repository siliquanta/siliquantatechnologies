import './course-detail.css';
import CourseListReturn from '../../../components/admin/course-list-return';
import LinkPending from '../../../components/lms/link-pending';
import WebsiteContentDirectory from './website-content-directory';
import {adminBatchInventoryHref} from '../../../lib/admin-batch-navigation';
import Link from 'next/link';import {redirect} from 'next/navigation';import {admin} from '../../../lib/admin';import {getAllCourses} from '../../../lib/catalog';import {archiveCourse,restoreCourse} from './actions';import CourseEditor from '../../../components/admin/course-editor';import {ActionForm} from '../../../components/admin/action-form';import {PageHeading,PublicLink} from '../../../components/admin/ui';import PortalDialog from '../../../components/lms/portal-dialog';import type {ListParams} from '../../../lib/portal-list-model';import {GraduationCap,ChevronDown,ChevronRight} from 'lucide-react';
export const dynamic='force-dynamic';
function CoursePageHeading({title,description,children}:{title:string;description:string;children:React.ReactNode}){
 return <header className="aw-heading sq-course-page-heading">
  <div className="sq-course-heading-copy"><h1>{title}</h1><p>{description}</p></div>
  <div className="sq-course-admin-actions" role="group" aria-label="Course actions">{children}</div>
 </header>;
}
export default async function Page({searchParams}:{searchParams:Promise<ListParams>}){if(!await admin())redirect('/admin');const p=await searchParams;const view=p.view||'courses';if(view==='batches')redirect(adminBatchInventoryHref(p));if(view==='website')return <WebsiteContentDirectory/>;
 const allCourses=await getAllCourses(),selected=allCourses.find(c=>c.slug===p.course);
 if(selected)return <div className="sq-admin-course-detail">
  <nav className="sq-course-back" aria-label="Course navigation">
   <CourseListReturn/>
  </nav>
  <CoursePageHeading title={selected.title} description={selected.archived?"Archived training course":"Course information and curriculum"}>
   {!selected.archived&&<PublicLink href={'/courses/'+selected.slug} label="View public course"/>}
   {selected.archived?<ActionForm action={restoreCourse} label="Restore course"><input type="hidden" name="slug" value={selected.slug}/></ActionForm>:<><PortalDialog label="Edit course" title={"Edit "+selected.title} description="Update public course information and curriculum." className="sq-course-editor-dialog" wide><CourseEditor key={selected.slug} course={selected}/></PortalDialog><PortalDialog icon="archive" label="Archive course" title={"Archive "+selected.title+"?"} description="This hides the course from the website and new enquiries. Courses with linked batches, leads or sessions cannot be archived."><ActionForm action={archiveCourse} label="Archive course"><input type="hidden" name="slug" value={selected.slug}/><label className="check"><input type="checkbox" name="confirmed" value="yes" required/> I understand that the course will no longer be offered.</label></ActionForm></PortalDialog></>}
  </CoursePageHeading>
  <section className="aw-card sq-catalog-editor sq-course-overview" aria-labelledby="course-overview-heading">
   <div className="sq-course-section-head"><h2 id="course-overview-heading">Course overview</h2></div>
   <dl className="sq-course-facts">
    <div><dt>Duration</dt><dd>{selected.duration?.trim()||'Not specified'}</dd></div>
    <div><dt>Delivery mode</dt><dd>{selected.mode?.trim()||'Not specified'}</dd></div>
    <div><dt>Curriculum modules</dt><dd>{selected.modules.length}</dd></div>
   </dl>
   <div className="sq-course-description">
    <div><h3>About this course</h3><p>{selected.summary}</p></div>
    <div><h3>Eligibility</h3><p>{selected.eligibility?.trim()||'Contact admissions for eligibility.'}</p></div>
   </div>
  </section>
  <section className="aw-card sq-course-curriculum" aria-labelledby="course-curriculum-heading">
   <h2 id="course-curriculum-heading">Curriculum</h2>
   {selected.modules.length>0?<ol className="sq-course-module-list">{selected.modules.map(([title,detail],i)=>
    <li key={i}><details>
     <summary><span aria-hidden="true" className="sq-course-module-number">{String(i+1).padStart(2,'0')}</span><strong>{title}</strong><ChevronDown aria-hidden="true" size={18}/></summary>
     <p>{detail}</p>
    </details></li>
   )}</ol>:<p className="sq-course-curriculum-empty">No curriculum modules have been added.</p>}
  </section>
 </div>;
 const courses=allCourses.filter(c=>!c.archived);
 return <><CoursePageHeading title="Courses & curriculum" description="Manage courses and curriculum information displayed on your public website."><PublicLink href="/courses" label="View courses"/><PortalDialog primary label="Add course" title="Add a training course" description="Create the course information and curriculum. Saved courses appear on the public website." className="sq-course-editor-dialog" wide><CourseEditor/></PortalDialog></CoursePageHeading><section className="aw-card"><div className="aw-card-head"><div><h2>Training programs</h2><p>{courses.length} courses · {courses.reduce((sum,c)=>sum+c.modules.length,0)} modules</p></div></div><div className="sq-catalog-links">{allCourses.map(c=><Link className="sq-catalog-link" key={c.slug} href={'/admin/catalog?'+new URLSearchParams({view:'courses',course:c.slug})}><span className="aw-short-icon"><GraduationCap size={22}/></span><div><strong>{c.title}</strong><small>{c.archived?'Archived · ':''}{c.modules.length} modules · {c.mode}{c.duration?' · '+c.duration:''}</small></div><LinkPending/><ChevronRight size={18}/></Link>)}</div></section></>
}
