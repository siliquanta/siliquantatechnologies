const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const {PGlite}=require('@electric-sql/pglite');

const source=ts.transpileModule(readFileSync('src/lib/portal-invitations.ts','utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;

test('SQ-09: production only claims new eligible invitations, with no real transport',async()=>{
 const pg=new PGlite();const requests=[];let dbOpens=0;let providerOk=true;
 const boundary=new Date(Date.now()-60_000).toISOString();
 const env={VERCEL_ENV:'production',PORTAL_INVITATIONS_ENABLED:'1',PORTAL_INVITATION_NOT_BEFORE:boundary,
   RESEND_API_KEY:'fixture',PORTAL_INVITATION_FROM:'Fixture <sender@example.invalid>',
   PORTAL_INVITATION_ORIGIN:'https://example.invalid'};
 const ctx={exports:{},process:{env},URL,AbortSignal,require(name){
   if(name==='server-only')return {};
   if(name!=='./db')throw Error(name);
   return {db(){dbOpens++;return async(strings,...params)=>{
     const q=strings.map((s,i)=>s+(i<params.length?'$'+(i+1):'')).join('');
     return (await pg.query(q,params)).rows;
   };}};
 },fetch:async(url,opts)=>{requests.push({url,opts,body:JSON.parse(opts.body)});return {ok:providerOk};}};
 vm.runInNewContext(source,ctx);
 const deliver=ctx.exports.deliverPortalInvitation;
 try {
  await pg.exec(`CREATE SCHEMA siliquanta;
   CREATE TABLE siliquanta.batches(id bigint primary key,title text,course_slug text,starts_on date,schedule text);
   CREATE TABLE siliquanta.students(id bigint,email text,status text);
   CREATE TABLE siliquanta.enrollments(student_id bigint,batch_id bigint,status text);
   CREATE TABLE siliquanta.trainers(id bigint,email text,active bool);
   CREATE TABLE siliquanta.batch_trainers(trainer_id bigint,batch_id bigint,active bool);
   CREATE TABLE siliquanta.portal_invitations(id bigint primary key,role text,email text,batch_id bigint,
   state text default 'pending',attempts integer default 0,attempted_at timestamptz,first_attempt_at timestamptz,
   sent_at timestamptz,delivery_generation integer default 1,token uuid default gen_random_uuid(),
   created_at timestamptz not null,expires_at timestamptz default now()+interval '14 days');
   INSERT INTO siliquanta.batches VALUES (1,'Fixture batch','physical-design','2027-01-04','10 am');
   INSERT INTO siliquanta.students VALUES (1,'oldstudent@example.invalid','active'),(2,'student@example.invalid','active'),(3,'fail@example.invalid','active');
   INSERT INTO siliquanta.enrollments VALUES (1,1,'active'),(2,1,'active'),(3,1,'active');
   INSERT INTO siliquanta.trainers VALUES(1,'oldtrainer@example.invalid',true),(2,'trainer@example.invalid',true);
   INSERT INTO siliquanta.batch_trainers VALUES(1,1,true),(2,1,true);`);
  await pg.query(`INSERT INTO siliquanta.portal_invitations(id,role,email,batch_id,created_at,delivery_generation) VALUES
   (1,'student','oldstudent@example.invalid',1,$1::timestamptz-interval '1 microsecond',1),
   (2,'trainer','oldtrainer@example.invalid',1,$1::timestamptz-interval '1 second',3),
   (3,'student','student@example.invalid',1,$1,1),(4,'trainer','trainer@example.invalid',1,now(),1),
   (5,'student','unassigned@example.invalid',1,now(),1),(6,'student','fail@example.invalid',1,now(),1)`,[boundary]);
  for(const val of [undefined,'bad','2025-02-30T00:00:00.000Z',new Date(Date.now()+3_600_000).toISOString()]){
   if(val===undefined)delete env.PORTAL_INVITATION_NOT_BEFORE;else env.PORTAL_INVITATION_NOT_BEFORE=val;
   assert.equal(await deliver('3'),'pending');assert.equal(dbOpens,0);
  }
  env.PORTAL_INVITATION_NOT_BEFORE=boundary;
  env.NEXT_PUBLIC_DESIGN_PREVIEW='1';assert.equal(await deliver('3'),'pending');delete env.NEXT_PUBLIC_DESIGN_PREVIEW;
  assert.equal(await deliver('1'),'not_pending');assert.equal(await deliver('2'),'not_pending');
  assert.equal(await deliver('5'),'not_pending');assert.equal(requests.length,0);
  assert.deepEqual((await Promise.all([deliver('3'),deliver('3')])).sort(),['not_pending','sent']);
  assert.equal(await deliver('4'),'sent');assert.equal(requests.length,2);
  assert.ok(requests[0].body.text.includes('https://example.invalid/student/register'));
  assert.match(requests[1].body.text,/https:\/\/example\.invalid\/trainer\/register\?invite=/);
  assert.ok(requests.every(r=>r.body.from===env.PORTAL_INVITATION_FROM));
  providerOk=false;assert.equal(await deliver('6'),'failed');
  providerOk=true;assert.equal(await deliver('6'),'sent');
  assert.equal(requests[2].opts.headers['Idempotency-Key'],requests[3].opts.headers['Idempotency-Key']);
  const {rows}=await pg.query('SELECT id::int,state,attempts FROM siliquanta.portal_invitations ORDER BY id');
  assert.deepEqual(rows.map(r=>[r.id,r.state,r.attempts]), [[1,'pending',0],[2,'pending',0],[3,'sent',1],[4,'sent',1],[5,'pending',0],[6,'sent',2]]);
  env.VERCEL_ENV='preview';
  assert.equal(await deliver('1'),'pending');
  assert.equal(requests.length,4);
 }finally {await pg.close();}
});
