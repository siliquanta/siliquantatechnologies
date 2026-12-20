import {saveBatch} from '../../app/admin/learning/batch-schedule-actions';
import PortalDialog from '../lms/portal-dialog';
import {ActionForm} from './action-form';

type Batch={id:string;course:string;title:string;startsOn:string;schedule?:string|null;published:boolean};
type CourseChoice={slug:string;title:string};
type Props={batch:Batch;courseTitle:string;courses?:never}|{batch?:never;courseTitle?:never;courses:CourseChoice[]};

export default function BatchScheduleDialog({batch,courseTitle,courses}:Props){
 return <PortalDialog primary={!batch} icon={batch?'settings':'plus'} label={batch?'Edit schedule & visibility':'Create batch'} title={batch?'Edit batch schedule':'Create a batch'} description={batch?'Update '+batch.title+' without changing its admissions status.':'Choose a course and schedule. Save privately or publish on the website.'}>
  <ActionForm action={saveBatch} label={batch?'Save batch':'Create batch'} disableAfterSave>
   <input type="hidden" name="id" value={batch?.id||''}/>
   <label>Course{batch?<><input readOnly value={courseTitle}/><input type="hidden" name="slug" value={batch.course}/></>:<select name="slug" required>{courses?.map(c=><option key={c.slug} value={c.slug}>{c.title}</option>)}</select>}</label>
   <label>Batch title<input name="title" required defaultValue={batch?.title||''} maxLength={150}/></label>
   <div className="business-form-grid">
    <label>Start date<input name="starts" type="date" required defaultValue={batch?.startsOn||''}/></label>
    <label>Schedule<input name="schedule" defaultValue={batch?.schedule||''} maxLength={300} placeholder="Weekdays, evening"/></label>
   </div>
   <label className="check"><input name="published" type="checkbox" value="yes" defaultChecked={!!batch?.published}/> Publish on website</label>
  </ActionForm>
 </PortalDialog>;
}
