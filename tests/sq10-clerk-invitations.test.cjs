const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const {PGlite}=require('@electric-sql/pglite');

const transpile=(file)=>ts.transpileModule(readFileSync(file,'utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText;

test('SQ-10: test-only Clerk invitations preserve local access and fail closed',async()=>{
 const pg=new PGlite(), requests=[], revoked=[];
 let providerError=false, revokeError=false, lookupError=false;
 const env={PORTAL_CLERK_INVITATIONS_LOCAL:'1',PORTAL_INVITATIONS_ENABLED:'1',
  CLERK_SECRET_KEY:'sk_test_fixture',PORTAL_INVITATION_ORIGIN:'http://localhost:3000',
  PORTAL_INVITATION_TEST_EMAILS:['student','trainer','existing','uncertain','inactive'].map(s=>s+'@example.invalid').join(',')};
 const clerk={
  users:{async getUserList({emailAddress}){if(lookupError)throw Error('mock lookup error');return {totalCount:emailAddress[0].startsWith('existing')?1:0};}},
  invitations:{
   async createInvitation(options){requests.push(options);if(providerError)throw Error('mock timeout');return {id:'inv_mock_'+requests.length};},
   async revokeInvitation(id){revoked.push(id);if(revokeError)throw Error('mock refusal');}
  }
 };
 const db=()=>async(strings,...params)=>(await pg.query(strings.reduce((out,s,i)=>out+(i?'$'+i:'')+s,''),params)).rows;
 const libs={'server-only':{},'./db':{db},'@clerk/nextjs/server':{clerkClient:async()=>clerk}};
 const run=(file)=>{
  const cx={exports:{},require(name){assert.ok(Object.hasOwn(libs,name),name);return libs[name];},process:{env},URL,AbortSignal,
   fetch:async()=>{throw new Error('Unexpected real transport')}};
  vm.runInNewContext(transpile(file),cx);return cx.exports;
 };
 try{
  await pg.exec(`CREATE SCHEMA siliquanta;
   CREATE TABLE siliquanta.batches(id bigint primary key,title text,course_slug text,starts_on date,schedule text);
   CREATE TABLE siliquanta.students(id bigint,email text,status text);
   CREATE TABLE siliquanta.enrollments(student_id bigint,batch_id bigint,status text);
   CREATE TABLE siliquanta.trainers(id bigint,email text,active bool);
   CREATE TABLE siliquanta.batch_trainers(batch_id bigint,trainer_id bigint,active bool);
   CREATE TABLE siliquanta.portal_invitations(id bigint primary key,role text,email text,batch_id bigint,
   state text default 'pending',attempts integer default 0,attempted_at timestamptz,first_attempt_at timestamptz,
   sent_at timestamptz,delivery_generation integer default 1,token uuid default gen_random_uuid(),
   created_at timestamptz not null default now(),expires_at timestamptz default now()+interval '14 days');
   INSERT INTO siliquanta.batches VALUES (1,'Fixture','physical-design','2027-01-04','10 am');
   INSERT INTO siliquanta.students VALUES (1,'student@example.invalid','active'),(2,'existing@example.invalid','active'),
     (3,'uncertain@example.invalid','active'),(4,'inactive@example.invalid','inactive');
   INSERT INTO siliquanta.enrollments VALUES (1,1,'active'),(2,1,'active'),(3,1,'active'),(4,1,'active');
   INSERT INTO siliquanta.trainers VALUES(1,'trainer@example.invalid',true);
   INSERT INTO siliquanta.batch_trainers VALUES(1,1,true);
   INSERT INTO siliquanta.portal_invitations(id,role,email,batch_id) VALUES
     (1,'student','student@example.invalid',1),(2,'trainer','trainer@example.invalid',1),
     (3,'student','existing@example.invalid',1),(4,'student','uncertain@example.invalid',1),
     (5,'student','inactive@example.invalid',1);`);
  for(let i=0;i<2;i++)await pg.exec(readFileSync('db/033_portal_clerk_invitations.sql','utf8'));
  libs['./portal-clerk-invitations']=run('src/lib/portal-clerk-invitations.ts');
  const {deliverPortalInvitation:deliver}=run('src/lib/portal-invitations.ts');
  const {isClerkPortalInvitationAvailable:available,revokeClerkPortalInvitation:revoke}=libs['./portal-clerk-invitations'];
  env.VERCEL='1';assert.equal(await deliver('1'),'pending');delete env.VERCEL;
  env.VERCEL_ENV='production';assert.equal(await deliver('1'),'pending');delete env.VERCEL_ENV;
  env.CLERK_SECRET_KEY='sk_live_fixture';assert.equal(await deliver('1'),'pending');env.CLERK_SECRET_KEY='sk_test_fixture';
  env.PORTAL_INVITATION_ORIGIN='https://example.invalid';assert.equal(await deliver('1'),'pending');env.PORTAL_INVITATION_ORIGIN='http://localhost:3000';
  delete env.PORTAL_CLERK_INVITATIONS_LOCAL;assert.equal(await deliver('1'),'pending');env.PORTAL_CLERK_INVITATIONS_LOCAL='1';
  assert.equal(await deliver('3'),'existing_account');assert.equal(await deliver('5'),'not_pending');
  lookupError=true;assert.equal(await deliver('1'),'provider_unavailable');lookupError=false;
  assert.equal(requests.length,0);
  assert.deepEqual((await Promise.all([deliver('1'),deliver('1')])).sort(),['not_pending','prepared_without_email']);
  assert.equal(await deliver('2'),'prepared_without_email');
  assert.equal(requests.length,2);
  for(const [i,role] of ['student','trainer'].entries()){
   const opts=requests[i], link=new URL(opts.redirectUrl), token=link.searchParams.get('invite');
   assert.equal(link.pathname,'/'+role+'/register');assert.equal(link.searchParams.get('account_invitation'),'1');
   assert.equal(opts.emailAddress,role+'@example.invalid');assert.equal(opts.notify,false);
   assert.equal(opts.ignoreExisting,false);assert.ok(!opts.publicMetadata);
   assert.equal(await available(role,token,undefined),false);
   assert.equal(await available(role,token,'synthetic-ticket'),true,'portal gate only; Clerk validates the ticket');
   assert.equal(await available(role==='trainer'?'student':'trainer',token,'synthetic-ticket'),false);
  }
  const trainerToken=new URL(requests[1].redirectUrl).searchParams.get('invite');
  await pg.exec('UPDATE siliquanta.batch_trainers SET active=false');
  assert.equal(await available('trainer',trainerToken,'synthetic-ticket'),false);
  await pg.exec("UPDATE siliquanta.portal_invitations SET state='revoked' WHERE id=2");
  revokeError=true;assert.equal(await revoke('2'),'unconfirmed');revokeError=false;
  assert.equal(await revoke('2'),'revoked');assert.equal(await revoke('2'),'legacy');
  assert.deepEqual(revoked,['inv_mock_2','inv_mock_2']);
  const studentToken=new URL(requests[0].redirectUrl).searchParams.get('invite');
  await pg.exec("UPDATE siliquanta.portal_invitations SET expires_at=now()-interval '1 second' WHERE id=1");
  assert.equal(await available('student',studentToken,'synthetic-ticket'),false);
  providerError=true;assert.equal(await deliver('4'),'failed');providerError=false;
  assert.equal(await deliver('4'),'not_pending');assert.equal(requests.length,3);
  await pg.exec("UPDATE siliquanta.portal_invitations SET state='pending',delivery_generation=2 WHERE id=4");
  assert.equal(await deliver('4'),'not_pending','unconfirmed previous generation is held');
  const {rows}=await pg.query('SELECT state,sent_at,attempts FROM siliquanta.portal_invitations WHERE id IN (1,2,3) ORDER BY id');
  assert.deepEqual(rows.map(r=>[r.state,r.sent_at,r.attempts]),[['pending',null,1],['revoked',null,1],['pending',null,0]]);
  // Hosted mode must leave all older rows alone and permit only explicit admin sends.
  delete env.PORTAL_CLERK_INVITATIONS_LOCAL;
  env.VERCEL='1';env.VERCEL_ENV='production';env.CLERK_SECRET_KEY='sk_test_fixture';env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY='pk_test_fixture';
  env.PORTAL_INVITATION_ORIGIN='https://www.siliquantatechnologies.com';
  env.PORTAL_CLERK_INVITATION_NOT_BEFORE=new Date(Date.now()-60_000).toISOString();
  await pg.exec(`
    INSERT INTO siliquanta.students VALUES(11,'new-student@example.invalid','active'),(12,'old-student@example.invalid','active');
    INSERT INTO siliquanta.enrollments VALUES(11,1,'active'),(12,1,'active');
    INSERT INTO siliquanta.trainers VALUES(13,'new-trainer@example.invalid',true);
    INSERT INTO siliquanta.batch_trainers VALUES(1,13,true);
    INSERT INTO siliquanta.portal_invitations(id,role,email,batch_id,created_at) VALUES
     (11,'student','new-student@example.invalid',1,now()),(12,'student','old-student@example.invalid',1,now()-interval '2 days'),
     (13,'trainer','new-trainer@example.invalid',1,now());`);
  assert.equal(await deliver('11'),'pending','hosted development keys need explicit opt-in');
  env.PORTAL_CLERK_HOSTED_TEST='1';
  env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY='pk_live_fixture';assert.equal(await deliver('11'),'pending','mismatched key prefixes are blocked');
  env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY='pk_test_fixture';
  assert.equal(await deliver('12'),'pending','older invitation stays untouched');
  assert.equal(await deliver('11','scheduled'),'pending','scheduler cannot send Clerk invitations');
  assert.equal(requests.length,3);
  assert.deepEqual((await Promise.all([deliver('11'),deliver('11')])).sort(),['not_pending','sent']);
  assert.equal(await deliver('13'),'sent');
  assert.equal(requests.length,5);
  for(const [i,role] of ['student','trainer'].entries()){
   const opts=requests[i+3], link=new URL(opts.redirectUrl);
   assert.equal(opts.notify,true);assert.equal(link.pathname,'/'+role+'/register');
   assert.equal(link.origin,'https://www.siliquantatechnologies.com');
   assert.equal(await available(role,link.searchParams.get('invite'),'fixture-ticket'),true);
  }
  assert.deepEqual((await pg.query('SELECT state,attempts FROM siliquanta.portal_invitations WHERE id IN (11,12,13) ORDER BY id')).rows,
   [{state:'sent',attempts:1},{state:'pending',attempts:0},{state:'sent',attempts:1}]);
 }finally{await pg.close();}
});
