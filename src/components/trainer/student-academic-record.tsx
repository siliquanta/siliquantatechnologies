import Link from 'next/link';
import {ArrowLeft} from 'lucide-react';
import {Empty,PageHeading,Status} from '../admin/ui';
import {db} from '../../lib/db';
import {istDate} from '../../lib/lms-shared';
import {readTrainerAcademicRecord} from '../../lib/trainer-academic-record';

export default async function StudentAcademicRecord({batch,course,student,trainer,backHref,batchTitle}:{batch:string;course:string;student:string;trainer:{id:string;email:string};backHref:string;batchTitle:string}){
 const record=await readTrainerAcademicRecord(db(),{batch,course,student},trainer);
 const back=<Link className="aw-secondary" href={backHref}><ArrowLeft size={16} aria-hidden="true"/> Back to academic reports</Link>;
 if(!record)return <><PageHeading title="Academic record" description={batchTitle}>{back}</PageHeading><Empty title="Student record unavailable" description="Only active students in your assigned batch are shown."/></>;
 return <><PageHeading title={record.displayName} description={batchTitle+' · Academic record'}>{back}</PageHeading>
  <section className="aw-card"><h2>Assignments</h2>{record.assignments.length?record.assignments.map((row,i)=><p key={i}>{row.title} · {row.score===null?'Awaiting grade':row.score+'/'+row.maxScore} · {istDate(row.submittedAt)} IST</p>):<p>No assignment submissions.</p>}</section>
  <section className="aw-card"><h2>Assessments</h2>{record.assessments.length?record.assessments.map((row,i)=><p key={i}>{row.title} · {row.score}/{row.maxScore} · {istDate(row.submittedAt)} IST</p>):<p>No assessment attempts.</p>}</section>
  <section className="aw-card"><h2>Attendance</h2>{record.attendance.length?record.attendance.map((row,i)=><p key={i}>{row.title} · {istDate(row.startsAt)} IST · <Status value={row.status}/></p>):<p>No attendance records.</p>}</section>
 </>
}
