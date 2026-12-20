import 'server-only';
import type {db} from './db';

export type CertificateCompletion={
 resources:number;completedResources:number;assignments:number;submitted:number;graded:number;
 assessments:number;attempted:number;attendance:number;present:number;
};
export async function readCertificateCompletion(sql:ReturnType<typeof db>,scope:{enrollment:string;batch:string;course:string}){
 const [row]=await sql`WITH scoped AS (
  SELECT id,batch_id FROM siliquanta.enrollments WHERE id=${scope.enrollment}::bigint AND batch_id=${scope.batch}::bigint AND course_slug=${scope.course}
 ), resources AS (
  SELECT i.id FROM siliquanta.learning_items i JOIN scoped e ON e.batch_id=i.batch_id
  WHERE i.published AND i.kind IN ('materials','labs','recordings')
 ), assignments AS (
  SELECT a.id FROM siliquanta.assignments a JOIN scoped e ON e.batch_id=a.batch_id WHERE a.published
 ), assessments AS (
  SELECT a.id FROM siliquanta.assessments a JOIN scoped e ON e.batch_id=a.batch_id WHERE a.published
 ), submissions AS (
  SELECT a.score FROM siliquanta.assignment_submissions a
   JOIN scoped e ON e.id=a.enrollment_id AND e.batch_id=a.batch_id JOIN assignments published ON published.id=a.assignment_id
 ), marked AS (
  SELECT a.status FROM siliquanta.attendance a JOIN scoped e ON e.id=a.enrollment_id AND e.batch_id=a.batch_id
  JOIN siliquanta.learning_items i ON i.id=a.class_id AND i.batch_id=e.batch_id AND i.kind='classes' AND i.published AND i.cancelled_at IS NULL
  WHERE a.status IN ('present','absent')
 )
 SELECT
 (SELECT count(*)::int FROM resources) AS resources,
 (SELECT count(DISTINCT l.item_id)::int FROM siliquanta.learning_progress l JOIN scoped e ON e.id=l.enrollment_id JOIN resources r ON r.id=l.item_id) AS "completedResources",
 (SELECT count(*)::int FROM assignments) AS assignments,
 (SELECT count(*)::int FROM submissions) AS submitted,
 (SELECT count(*)::int FROM submissions WHERE score IS NOT NULL) AS graded,
 (SELECT count(*)::int FROM assessments) AS assessments,
 (SELECT count(*)::int FROM siliquanta.assessment_attempts a JOIN scoped e ON e.id=a.enrollment_id AND e.batch_id=a.batch_id JOIN assessments published ON published.id=a.assessment_id) AS attempted,
 (SELECT count(*)::int FROM marked) AS attendance,
 (SELECT count(*)::int FROM marked WHERE status='present') AS present`;
 return row as CertificateCompletion;
}
