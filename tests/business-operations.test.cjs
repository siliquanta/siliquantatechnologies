const {test}=require('node:test');const assert=require('node:assert/strict');const {Pool}=require('pg');
test('business workflows queue one invitation, preserve access scoping and audit identity',async()=>{
 const url=process.env.DATABASE_URL;if(process.env.LOCAL_DB_TEST!=='1'||!url||new URL(url).hostname!=='127.0.0.1'||process.env.VERCEL)throw Error('Disposable DB only');
 const pool=new Pool({connectionString:url}),c=await pool.connect();try{await c.query('BEGIN');
 const batch=(await c.query("INSERT INTO siliquanta.batches(course_slug,title,starts_on,lifecycle) VALUES('physical-design','Business QA',current_date,'upcoming') RETURNING id")).rows[0].id;
 const args=['qa-business-student@example.invalid','QA Student',batch,'physical-design','qa-admin','QA Admin','qa-admin@example.invalid',null,true];
 const enrol=()=>c.query('SELECT * FROM siliquanta.enrol_and_invite($1,$2,$3,$4,$5,$6,$7,$8,$9)',args);
 const first=(await enrol()).rows[0];assert.ok(first.enrollment_id);assert.ok(first.invitation_id);assert.equal((await enrol()).rows.length,0);
 const targs=['qa-business-trainer@example.invalid','QA Trainer',batch,'physical-design',false,'qa-admin','QA Admin','qa-admin@example.invalid'];
 const assign=()=>c.query('SELECT * FROM siliquanta.assign_or_invite_trainer($1,$2,$3,$4,$5,$6,$7,$8)',targs);
 assert.equal((await assign()).rows.length,0);targs[4]=true;const assigned=(await assign()).rows[0];assert.ok(assigned.trainer_id);assert.ok(assigned.invitation_id);assert.equal((await assign()).rows[0].invitation_id,null);
 assert.equal((await c.query('SELECT count(*)::int AS n FROM siliquanta.portal_invitations WHERE batch_id=$1',[batch])).rows[0].n,2);
 assert.equal((await c.query("SELECT count(*)::int AS n FROM siliquanta.audit WHERE actor='qa-admin' AND actor_email='qa-admin@example.invalid' AND actor_role='admin'")).rows[0].n>=4,true);
 targs[3]='design-verification';assert.equal((await assign()).rows.length,0);
 }finally{await c.query('ROLLBACK');c.release();await pool.end()}
});
