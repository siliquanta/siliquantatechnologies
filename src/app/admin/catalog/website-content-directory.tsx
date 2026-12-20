import {getContent} from '../../../lib/catalog';
import {ActionForm} from '../../../components/admin/action-form';
import {PageHeading,PublicLink} from '../../../components/admin/ui';
import PortalDialog from '../../../components/lms/portal-dialog';
import {saveContent} from './actions';
import './website-content-directory.css';

const entries=[
 {id:'home',title:'Homepage',page:'Home page',path:'/',fields:[['heroTitle','Homepage headline',2],['heroDescription','Homepage introduction',4]]},
 {id:'purpose',title:'Our purpose',page:'Home page section',path:'/',fields:[['purposeTitle','Our purpose headline',2],['purposeDescription','Our purpose description',4]]},
 {id:'about',title:'About the company',page:'About page',path:'/about',fields:[['aboutDescription','About company introduction',4]]},
 {id:'courses',title:'Courses',page:'Courses landing page',path:'/courses',fields:[['coursesHeading','Courses heading',2],['coursesIntroduction','Courses introduction',4]]},
 {id:'curriculum',title:'Curriculum',page:'Curriculum landing page',path:'/curriculum',fields:[['curriculumHeading','Curriculum heading',2],['curriculumIntroduction','Curriculum introduction',4]]},
 {id:'admissions',title:'Admissions',page:'Admissions page',path:'/admissions',fields:[['admissionsHeading','Admissions heading',2],['admissionsIntroduction','Admissions introduction',4]]},
 {id:'contact',title:'Contact',page:'Contact page',path:'/contact',fields:[['contactHeading','Contact heading',2],['contactIntroduction','Contact introduction',4]]},
 {id:'events',title:'Webinars & demos',page:'Events landing page',path:'/events',fields:[['eventsHeading','Events heading',2],['eventsIntroduction','Events introduction',4]]},
 {id:'blogs',title:'Blogs',page:'Blogs landing page',path:'/blogs',fields:[['blogsHeading','Blogs heading',2],['blogsIntroduction','Blogs introduction',4]]}
] as const;

export default async function WebsiteContentDirectory(){
 const content=await getContent();
 return <>
  <PageHeading title="Website content" description="Edit headings and introductions here. Use the dedicated tools for course, session and article records."/>
  <section className="aw-card sq-website-directory" aria-labelledby="sq-website-directory-heading">
   <h2 id="sq-website-directory-heading">Pages and sections</h2>
   <ul className="sq-website-directory-list">
    {entries.map(entry=><li className="sq-website-directory-row" key={entry.id}>
     <div className="sq-website-directory-name">
      <h3>{entry.title}</h3>
      <p>{entry.page} <code>{entry.path}</code></p>
     </div>
     <div className="sq-website-directory-actions" role="group" aria-label={entry.title+' actions'}>
      <PublicLink href={entry.path} label="Public preview"/>
      <PortalDialog label="Edit" title={'Edit '+entry.title} description="Changes go live on the public website when saved." className="sq-website-content-dialog">
       <ActionForm action={saveContent} label="Save website content" showCancel>
        <fieldset className="sq-website-editor-fields">
         <legend>{entry.title} content</legend>
         {entry.fields.map(([key,label,rows])=><label key={key}>{label}<textarea name={key} defaultValue={content[key]} rows={rows} maxLength={3000} required/></label>)}
        </fieldset>
       </ActionForm>
      </PortalDialog>
     </div>
    </li>)}
   </ul>
  </section>
 </>;
}
