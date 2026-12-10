import 'server-only';
import {studentAccess} from './student-access';
import {admin} from './admin';
import {db} from './db';
import {recordId} from './lms-shared';
export async function requireAdminBatch(batch:string,course:string){const actor=await admin();if(!actor||!recordId.safeParse(batch).success)return null;const rows=await db()`SELECT id::text,title,course_slug FROM siliquanta.batches WHERE id=${batch}::bigint AND course_slug=${course}`;return rows[0]?{actor,batch:rows[0]}:null}
export async function learningContext(){const access=await studentAccess();return access?.studentId?access:null}
