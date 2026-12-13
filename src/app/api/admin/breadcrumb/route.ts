import {NextRequest,NextResponse} from 'next/server';
import {admin} from '../../../../lib/admin';
import {getAllCourses} from '../../../../lib/catalog';
import {db} from '../../../../lib/db';
import {recordId} from '../../../../lib/lms-shared';
export const dynamic='force-dynamic';
const headers={'Cache-Control':'private, no-store'};
export async function GET(req:NextRequest){
 if(!await admin())return NextResponse.json({}, {status:403,headers});
 const q=req.nextUrl.searchParams,course=q.get('course')||'',batch=q.get('batch'),student=q.get('student');
 const c=(await getAllCourses()).find(v=>v.slug===course);if(!c)return NextResponse.json({}, {status:404,headers});
 const data:{course:string;batch?:string;student?:string}={course:c.title};
 if(batch&&recordId.safeParse(batch).success){const rows=await db()`SELECT title FROM siliquanta.batches WHERE id=${batch}::bigint AND course_slug=${course}`;if(rows[0]){data.batch=rows[0].title;if(student&&recordId.safeParse(student).success){const r=await db()`SELECT s.display_name FROM siliquanta.enrollments e JOIN siliquanta.students s ON s.id=e.student_id WHERE e.id=${student}::bigint AND e.batch_id=${batch}::bigint AND e.course_slug=${course}`;if(r[0]?.display_name)data.student=r[0].display_name}}}
 return NextResponse.json(data,{headers})
}
