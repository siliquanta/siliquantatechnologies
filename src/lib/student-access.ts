import 'server-only';
import {cache} from 'react';
import {verifiedIdentity} from './verified-identity';
import {db} from './db';
export type StudentEnrollment={id:string;batchId:string;courseSlug:string;batchTitle:string;status:'active'|'completed'};
export type StudentAccess={userId:string;email:string;name?:string|null;studentId:string|null;enrollments:StudentEnrollment[]};
export async function studentAccess():Promise<StudentAccess|null>{
 const identity=await verifiedIdentity();
 if(!identity)return null;
 const userId=identity.id;
 const normalized=identity.email.trim().toLowerCase();
 const sql=db({...identity,role:'student'});
 const result=await sql`SELECT siliquanta.claim_student(${normalized},${userId})::text AS id`;
 const studentId: string|null=result[0]?.id??null;
 if(!studentId)return {userId,email:normalized,name:identity.name,studentId:null,enrollments:[]};
 // Recheck current identity and student status in the data query, not just the claim.
 const rows=await sql`SELECT e.id::text AS id,e.batch_id::text AS "batchId",e.course_slug AS "courseSlug",b.title AS "batchTitle",e.status
 FROM siliquanta.enrollments e JOIN siliquanta.students s ON s.id=e.student_id JOIN siliquanta.batches b ON b.id=e.batch_id AND b.course_slug=e.course_slug
 WHERE s.id=${studentId}::bigint AND s.clerk_user_id=${userId} AND s.email=${normalized} AND s.status='active' AND e.status IN ('active','completed')
 ORDER BY b.starts_on DESC,e.id DESC`;
 return {userId,email:normalized,name:identity.name,studentId,enrollments:rows as StudentEnrollment[]};
}

// Only the rendering layout/page use this memoized view. Actions keep the fresh access query.
export const studentPageAccess=cache(studentAccess);
