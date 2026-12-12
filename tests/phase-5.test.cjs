const {test}=require('node:test');const assert=require('node:assert/strict');const {Pool}=require('pg');
test('release integrity: academic history, invitation renewal, revocation and archived enquiry',async()=>{
 const url=process.env.DATABASE_URL;if(process.env.LOCAL_DB_TEST!=='1'||!url||new URL(url).hostname!=='127.0.0.1'||process.env.VERCEL)throw Error('Disposable DB only');
 const p=new Pool({connectionString:url}),c=await p.connect();
 const val=async(s,a=[])=> (await c.query(s,a)).rows[0]?.v;
 const rejected=async(s,a,code)=>{await c.query('SAVEPOINT p5_reject');await assert.rejects(()=>c.query(s,a),e=>e.code===code);await c.query('ROLLBACK TO SAVEPOINT p5_reject')};
 try{await c.query('BEGIN');
 const b=await val("INSERT INTO siliquanta.batches(course_slug,title,starts_on) VALUES('physical-design','P5 regression',current_date) RETURNING id AS v");
 const invite=(await c.query("SELECT * FROM siliquanta.enrol_and_invite('p5-student@example.invalid','QA Student',$1,'physical-design','qa','QA','qa@example.invalid',NULL,true)",[b])).rows[0];const e=invite.enrollment_id;
 const a=await val("INSERT INTO siliquanta.assignments(batch_id,title,instructions,due_at,max_score,published) VALUES($1,'P5 assignment','Work',now()+interval '1 day',100,true) RETURNING id AS v",[b]);
 await c.query("INSERT INTO siliquanta.assignment_submissions(assignment_id,enrollment_id,batch_id,answer) VALUES($1,$2,$3,'Answer')",[a,e,b]);
 await rejected("UPDATE siliquanta.assignments SET published=false WHERE id=$1",[a],'23514');
 const quiz=await val("INSERT INTO siliquanta.assessments(batch_id,title,opens_at,closes_at,questions,published) VALUES($1,'P5 assessment',now()-interval '1 minute',now()+interval '1 day',$2::jsonb,true) RETURNING id AS v",[b,JSON.stringify([{prompt:'Question',options:['A','B','C','D'],correct:1}])]);
 await val("SELECT siliquanta.claim_student('p5-student@example.invalid','p5-student') AS v");
 assert.ok(await val("SELECT siliquanta.submit_assessment($1,$2,'p5-student','p5-student@example.invalid','[1]'::jsonb) AS v",[quiz,e]));
 await rejected("UPDATE siliquanta.assessments SET published=false WHERE id=$1",[quiz],'23514');
 const assign=async()=> (await c.query("SELECT * FROM siliquanta.assign_or_invite_trainer('p5-trainer@example.invalid','QA Trainer',$1,'physical-design',true,'qa','QA','qa@example.invalid')",[b])).rows[0];
 const t=await assign(),id=t.invitation_id;const before=await val("SELECT token::text AS v FROM siliquanta.portal_invitations WHERE id=$1",[id]);
 await c.query("UPDATE siliquanta.portal_invitations SET state='revoked' WHERE id=$1",[id]);
 assert.equal((await assign()).invitation_id,id);
 assert.notEqual(await val("SELECT token::text AS v FROM siliquanta.portal_invitations WHERE id=$1",[id]),before);
 assert.equal(Number(await val("SELECT delivery_generation AS v FROM siliquanta.portal_invitations WHERE id=$1",[id])),2);
 await c.query("UPDATE siliquanta.enrollments SET status='revoked' WHERE id=$1",[e]);
 assert.equal(await val("SELECT state AS v FROM siliquanta.portal_invitations WHERE id=$1",[invite.invitation_id]),'revoked');
 const l=await val("INSERT INTO siliquanta.leads(kind,name,email,archived_at) VALUES('admission','Archived QA','p5-archive@example.invalid',now()) RETURNING id AS v");
 await rejected("SELECT siliquanta.grant_enrollment('p5-archive@example.invalid','QA',$1,'physical-design','qa',$2)",[b,l],'P0001');
 }finally{await c.query('ROLLBACK');c.release();await p.end()}
});
