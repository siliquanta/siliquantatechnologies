import 'server-only';
import type {db} from './db';

export type TrainerAcademicRecord={
 id:string;displayName:string;
 assignments:{title:string;score:number|null;maxScore:number;submittedAt:string}[];
 assessments:{title:string;score:number;maxScore:number;submittedAt:string}[];
 attendance:{title:string;status:string;startsAt:string}[];
};

export async function readTrainerAcademicRecord(sql:ReturnType<typeof db>,scope:{batch:string;course:string;student:string},trainer:{id:string;email:string}){
 const [record]=await sql`WITH scoped_student AS (
  SELECT e.id,e.batch_id,coalesce(nullif(s.display_name,''),s.email) AS display_name
  FROM siliquanta.enrollments e JOIN siliquanta.students s ON s.id=e.student_id
  WHERE e.id=${scope.student}::bigint AND e.batch_id=${scope.batch}::bigint AND e.course_slug=${scope.course}
  AND e.status IN ('active','completed') AND s.status='active'
  AND EXISTS (
   SELECT 1 FROM siliquanta.batch_trainers bt JOIN siliquanta.trainers t ON t.id=bt.trainer_id
   WHERE bt.batch_id=e.batch_id AND bt.active AND t.active
   AND t.clerk_user_id=${trainer.id} AND t.email=${trainer.email}
  )
 )
 SELECT e.id::text,e.display_name AS "displayName",
  coalesce((SELECT jsonb_agg(jsonb_build_object('title',x.title,'score',x.score,'maxScore',x.max_score,'submittedAt',x.submitted_at) ORDER BY x.submitted_at DESC,x.id DESC) FROM (
   SELECT a.title,t.score,a.max_score,t.submitted_at,t.id FROM siliquanta.assignment_submissions t
   JOIN siliquanta.assignments a ON a.id=t.assignment_id AND a.batch_id=t.batch_id AND a.published
   WHERE t.enrollment_id=e.id AND t.batch_id=e.batch_id ORDER BY t.submitted_at DESC,t.id DESC LIMIT 100
  ) x),'[]'::jsonb) AS assignments,
  coalesce((SELECT jsonb_agg(jsonb_build_object('title',x.title,'score',x.score,'maxScore',x.max_score,'submittedAt',x.submitted_at) ORDER BY x.submitted_at DESC,x.id DESC) FROM (
   SELECT a.title,t.score,t.max_score,t.submitted_at,t.id FROM siliquanta.assessment_attempts t
   JOIN siliquanta.assessments a ON a.id=t.assessment_id AND a.batch_id=t.batch_id AND a.published
   WHERE t.enrollment_id=e.id AND t.batch_id=e.batch_id ORDER BY t.submitted_at DESC,t.id DESC LIMIT 100
  ) x),'[]'::jsonb) AS assessments,
  coalesce((SELECT jsonb_agg(jsonb_build_object('title',x.title,'status',x.status,'startsAt',x.starts_at) ORDER BY x.starts_at DESC,x.id DESC) FROM (
   SELECT i.title,a.status,i.starts_at,i.id FROM siliquanta.attendance a
   JOIN siliquanta.learning_items i ON i.id=a.class_id AND i.batch_id=a.batch_id AND i.kind='classes' AND i.published AND i.cancelled_at IS NULL
   WHERE a.enrollment_id=e.id AND a.batch_id=e.batch_id ORDER BY i.starts_at DESC,i.id DESC LIMIT 100
  ) x),'[]'::jsonb) AS attendance
 FROM scoped_student e`;
 return (record as TrainerAcademicRecord|undefined)??null;
}
