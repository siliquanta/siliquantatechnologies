const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Pool}=require('pg');
test('LMS identity claim, batch isolation, constraints and suspension on disposable PostgreSQL',async()=>{
 const url=process.env.DATABASE_URL;
 if(process.env.LOCAL_DB_TEST!=='1'||!url||new URL(url).hostname!=='127.0.0.1'||process.env.VERCEL)throw Error('Disposable local database required');
 const pool=new Pool({connectionString:url});
 const c=await pool.connect();
 try{
 await c.query('BEGIN');
 const query=async(sql,args=[]) => (await c.query(sql,args)).rows;
 const id=async(sql,args=[]) => (await query(sql,args))[0].id;
 const student=await id("INSERT INTO siliquanta.students(email) VALUES('lms-qa@example.invalid') RETURNING id");
 const other=await id("INSERT INTO siliquanta.students(email) VALUES('lms-other@example.invalid') RETURNING id");
 const batch=await id("INSERT INTO siliquanta.batches(course_slug,title,starts_on) VALUES('physical-design','LMS QA batch',current_date) RETURNING id");
 const second=await id("INSERT INTO siliquanta.batches(course_slug,title,starts_on) VALUES('design-verification','LMS QA second batch',current_date) RETURNING id");
 const claim=(email,uid)=>id("SELECT siliquanta.claim_student($1,$2) AS id",[email,uid]);
 assert.equal(await claim('lms-qa@example.invalid','qa-account'),null);
 await query("INSERT INTO siliquanta.enrollments(student_id,batch_id,course_slug,granted_by) VALUES($1,$2,'physical-design','qa-admin')",[student,batch]);
 assert.equal(await claim(' LMS-QA@example.invalid ','qa-account'),student);
 assert.equal(await claim('lms-qa@example.invalid','qa-account'),student);
 assert.equal(await claim('lms-qa@example.invalid','different-account'),null);
 assert.equal(await claim('wrong@example.invalid','qa-account'),null);
 await query("INSERT INTO siliquanta.enrollments(student_id,batch_id,course_slug,granted_by) VALUES($1,$2,'design-verification','qa-admin')",[other,second]);
 assert.equal(await claim('lms-other@example.invalid','qa-account'),null);
 assert.equal(await claim('lms-other@example.invalid','other-account'),other);
 async function rejects(sql,args,code){await query('SAVEPOINT constraint_check');try{await assert.rejects(()=>query(sql,args),e=>e.code===code)}finally{await query('ROLLBACK TO SAVEPOINT constraint_check');await query('RELEASE SAVEPOINT constraint_check')}}
 await rejects("INSERT INTO siliquanta.enrollments(student_id,batch_id,course_slug,granted_by) VALUES($1,$2,'design-verification','qa-admin')",[student,batch],'23503');
 await rejects("INSERT INTO siliquanta.enrollments(student_id,batch_id,course_slug,granted_by) VALUES($1,$2,'physical-design','qa-admin')",[student,batch],'23505');
 await rejects("UPDATE siliquanta.batches SET course_slug='design-verification' WHERE id=$1",[batch],'23503');
 await query("UPDATE siliquanta.students SET status='suspended' WHERE id=$1",[student]);
 assert.equal(await claim('lms-qa@example.invalid','qa-account'),null);
 assert.equal((await query("SELECT count(*)::int AS n FROM siliquanta.audit WHERE actor='qa-account' AND action='student.identity_bound' AND target=$1",[student]))[0].n,1);
 await query("UPDATE siliquanta.students SET status='active' WHERE id=$1",[student]);
 await query("UPDATE siliquanta.enrollments SET status='revoked' WHERE student_id=$1",[student]);
 const eligible=await query("SELECT e.id FROM siliquanta.enrollments e JOIN siliquanta.students s ON s.id=e.student_id WHERE s.clerk_user_id=$1 AND s.status='active' AND e.status IN ('active','completed')",['qa-account']);
 assert.equal(eligible.length,0);
 }finally{await c.query('ROLLBACK');c.release();await pool.end()}
});
