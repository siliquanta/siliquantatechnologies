const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Pool}=require('pg');
test('audit permits inserts but rejects updates, deletes and truncation',async()=>{
 const url=process.env.DATABASE_URL;
 if(process.env.LOCAL_DB_TEST!=='1'||!url||new URL(url).hostname!=='127.0.0.1'||process.env.VERCEL)throw Error('Disposable DB only');
 const pool=new Pool({connectionString:url}),c=await pool.connect();
 try{
  await c.query('BEGIN');
  const {rows}=await c.query("INSERT INTO siliquanta.audit(actor,action,target,actor_name,actor_email,actor_role) VALUES('qa','qa.test','qa','QA User','qa@example.invalid','admin') RETURNING id");
  for(const sql of ['UPDATE siliquanta.audit SET action=$2 WHERE id=$1','DELETE FROM siliquanta.audit WHERE id=$1','TRUNCATE siliquanta.audit']){
   await c.query('SAVEPOINT audit_test');
   await assert.rejects(()=>c.query(sql,sql.startsWith('UPDATE')?[rows[0].id,'edited']:sql.startsWith('DELETE')?[rows[0].id]:[]),e=>e.code==='55000');
   await c.query('ROLLBACK TO SAVEPOINT audit_test');
  }
  const saved=await c.query('SELECT actor_name,actor_email,action FROM siliquanta.audit WHERE id=$1',[rows[0].id]);
  assert.deepEqual(saved.rows[0],{actor_name:'QA User',actor_email:'qa@example.invalid',action:'qa.test'});
 }finally{await c.query('ROLLBACK');c.release();await pool.end()}
});
