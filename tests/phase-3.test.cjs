const {test}=require('node:test');const assert=require('node:assert/strict');const {Pool}=require('pg');
test('trainer scope, immutable actor snapshots, manual lead duplicates, net fee/refunds and scoped notifications',async()=>{
 const url=process.env.DATABASE_URL;if(process.env.LOCAL_DB_TEST!=='1'||!url||new URL(url).hostname!=='127.0.0.1'||process.env.VERCEL)throw Error('Disposable DB only');
 const pool=new Pool({connectionString:url}),c=await pool.connect();
 const val=async(s,p=[])=> (await c.query(s,p)).rows[0]?.v;
 try{await c.query('BEGIN');
 await c.query("SELECT set_config('siliquanta.actor',$1,true)",[JSON.stringify({id:'qa-actor',email:'qa-actor@example.invalid',name:'QA Actor',role:'admin',reason:'Test emergency intervention'})]);
 const b=await val("INSERT INTO siliquanta.batches(course_slug,title,starts_on) VALUES('physical-design','Phase 3 QA',current_date) RETURNING id AS v");
 const b2=await val("INSERT INTO siliquanta.batches(course_slug,title,starts_on) VALUES('physical-design','Phase 3 foreign QA',current_date) RETURNING id AS v");
 const t=await val("INSERT INTO siliquanta.trainers(email,clerk_user_id) VALUES('qa-p3-trainer@example.invalid','qa-p3-trainer') RETURNING id AS v");
 await c.query("INSERT INTO siliquanta.batch_trainers(batch_id,trainer_id) VALUES($1,$2)",[b,t]);
 const init=(batch,uid,email)=>val("SELECT siliquanta.initialize_academic_modules($1,'physical-design','[[\"Module\",\"Detail\"]]'::jsonb,$2,false,$3) AS v",[batch,uid,email]);
 assert.equal(await init(b2,'qa-p3-trainer','qa-p3-trainer@example.invalid'),0);assert.equal(await init(b,'qa-p3-trainer','wrong@example.invalid'),0);assert.equal(await init(b,'qa-p3-trainer','qa-p3-trainer@example.invalid'),1);
 const audit=(await c.query("SELECT actor_name,actor_email,actor_role,override_reason,after_value FROM siliquanta.audit WHERE actor='qa-actor' AND action='batches.insert' AND target=$1",[String(b)])).rows[0];assert.equal(audit.actor_name,'QA Actor');assert.equal(audit.actor_email,'qa-actor@example.invalid');assert.equal(audit.actor_role,'admin');assert.equal(audit.override_reason,'Test emergency intervention');assert.equal(audit.after_value.title,'Phase 3 QA');
 const lead=()=>val("SELECT siliquanta.create_manual_lead('QA Lead','qa-p3-lead@example.invalid','+919999999999','physical-design','','manual','normal',NULL,'note','qa-actor') AS v");assert.ok(await lead());assert.equal(await lead(),null);
 const e=await val("SELECT siliquanta.grant_enrollment('qa-p3-student@example.invalid','QA Student',$1,'physical-design','qa-actor') AS v",[b]);
 await val("SELECT siliquanta.claim_student('qa-p3-student@example.invalid','qa-p3-student') AS v");
 assert.equal(await val("SELECT siliquanta.set_fee_plan($1,4000000,500000,500000,'[{\"amount\":1000000,\"due\":\"2027-01-01\"},{\"amount\":2000000,\"due\":\"2027-02-01\"}]','qa-actor') AS v",[e]),true);
 assert.equal(await val("SELECT siliquanta.set_fee_plan($1,4000000,0,0,'[{\"amount\":100,\"due\":\"2027-01-01\"}]','qa-actor') AS v",[e]),false);
 const pay=await val("SELECT siliquanta.record_offline_payment($1,1000000,'P3-QA-1',current_date,'cash','qa-actor') AS v",[e]);assert.ok(pay);
 const refund=(amount,ref)=>val("SELECT siliquanta.record_refund($1,$2,$3,$4,current_date,'QA offline refund','qa-actor') AS v",[e,pay,amount,ref]);assert.ok(await refund(200000,'P3-REFUND-1'));assert.equal(await refund(900000,'P3-REFUND-2'),null);assert.equal(Number(await val("SELECT siliquanta.net_paid($1) AS v",[e])),800000);assert.equal(await val("SELECT siliquanta.void_payment_record($1,$2,'QA correction','qa-actor') AS v",[e,pay]),false);
 const n=await val("INSERT INTO siliquanta.portal_notifications(audience,batch_id,enrollment_id,event_type,title) VALUES('student',$1,$2,'qa','QA notice') RETURNING id AS v",[b,e]);
 assert.equal(await val("SELECT siliquanta.notice_allowed($1,'qa-p3-student','qa-p3-student@example.invalid','student') AS v",[n]),true);
 assert.equal(await val("SELECT siliquanta.notice_allowed($1,'qa-p3-trainer','qa-p3-trainer@example.invalid','student') AS v",[n]),false);
 await c.query("UPDATE siliquanta.enrollments SET status='revoked' WHERE id=$1",[e]);assert.equal(await val("SELECT siliquanta.notice_allowed($1,'qa-p3-student','qa-p3-student@example.invalid','student') AS v",[n]),false);
 }finally{await c.query('ROLLBACK');c.release();await pool.end()}
});
