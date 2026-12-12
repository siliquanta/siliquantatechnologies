const {test}=require('node:test');const assert=require('node:assert/strict');const {Pool}=require('pg');
test('CSV import is deduplicated; fee reminders respect net payment and deduplicate each stage',async()=>{
 const url=process.env.DATABASE_URL;if(process.env.LOCAL_DB_TEST!=='1'||!url||new URL(url).hostname!=='127.0.0.1'||process.env.VERCEL)throw Error('Disposable database only');
 const p=new Pool({connectionString:url}),c=await p.connect();const val=async(s,a=[])=> (await c.query(s,a)).rows[0]?.v;
 try{await c.query('BEGIN');const lead={name:'CSV QA',email:'qa-csv@example.invalid',phone:'',course:'physical-design',qualification:'',source:'manual',priority:'normal',followup:null,note:''};assert.equal(await val('SELECT siliquanta.import_manual_leads($1::jsonb,$2) AS v',[JSON.stringify([lead,lead]),'qa']),1);assert.equal(await val('SELECT siliquanta.import_manual_leads($1::jsonb,$2) AS v',[JSON.stringify([lead]),'qa']),0);
 const b=await val("INSERT INTO siliquanta.batches(course_slug,title,starts_on) VALUES('physical-design','Fee reminder QA',current_date) RETURNING id AS v");
 const e=await val("SELECT siliquanta.grant_enrollment('qa-reminder@example.invalid','QA',$1,'physical-design','qa') AS v",[b]);assert.ok(e);
 assert.equal(await val("SELECT siliquanta.set_fee_plan($1,20000,0,0,$2::jsonb,'qa') AS v",[e,JSON.stringify([{amount:10000,due:'2099-01-01'},{amount:10000,due:'2099-02-01'}])]),true);
 assert.equal(Number(await val("SELECT siliquanta.fee_due_balance($1,'2099-01-01') AS v",[e])),10000);
 await val("SELECT siliquanta.queue_fee_reminders('2098-12-30',500) AS v");await val("SELECT siliquanta.queue_fee_reminders('2098-12-30',500) AS v");
 assert.equal(await val("SELECT count(*)::int AS v FROM siliquanta.fee_reminder_events WHERE enrollment_id=$1 AND stage='upcoming'",[e]),1);
 assert.ok(await val("SELECT siliquanta.record_offline_payment($1,10000,'QA-REMINDER-PAY',current_date,'cash','qa') AS v",[e]));assert.equal(Number(await val("SELECT siliquanta.fee_due_balance($1,'2099-01-01') AS v",[e])),0);
 await val("SELECT siliquanta.queue_fee_reminders('2099-01-01',500) AS v");assert.equal(await val("SELECT count(*)::int AS v FROM siliquanta.fee_reminder_events WHERE enrollment_id=$1 AND stage='due'",[e]),0);
 }finally{await c.query('ROLLBACK');c.release();await p.end()}
});
