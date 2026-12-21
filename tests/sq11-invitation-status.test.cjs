const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const ts=require('typescript');
const {PGlite}=require('@electric-sql/pglite');

function load(path,libs={},globals={}){
 const {outputText}=ts.transpileModule(readFileSync(path,'utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}
 });
 const cx={exports:{},URL,URLSearchParams,require(name){assert.ok(Object.hasOwn(libs,name),name);return libs[name];},...globals};
 vm.runInNewContext(outputText,cx,{filename:path});return cx.exports;
}
const {invitationStatus}=load('src/lib/portal-invitation-status.ts');
const now=Date.now(),at=(offset)=>new Date(now+offset).toISOString(),minute=60_000;
const base={state:'pending',attempts:0,expires_at:at(60*minute),sent_at:null,attempted_at:null,first_attempt_at:null,eligible:true,account_linked:false};
const status=(changes={},hold=null)=>invitationStatus({...base,...changes},hold,now);

test('SQ-11: separates expiry, linked accounts, and provider acceptance from delivery confirmation',()=>{
 assert.equal(status().delivery,'Not attempted');
 assert.equal(status().invitation,'Open');
 assert.equal(status({expires_at:at(0)}).invitation,'Expired');
 assert.equal(status({expires_at:at(0),state:'revoked'}).invitation,'Revoked');
 assert.equal(status({state:'revoked',sent_at:at(-minute),attempts:1}).delivery,'Provider accepted');
 assert.equal(status({state:'sent'}).invitation,'Awaiting acceptance');
 assert.equal(status({state:'sent'}).delivery,'Provider accepted');
 assert.match(status({state:'sent'}).deliveryDetail,/Inbox delivery is not confirmed/);
 assert.equal(status({state:'sent',account_linked:true}).invitation,'Account linked');
 assert.equal(status({eligible:false}).invitation,'Access unavailable');
 assert.equal(status({state:'failed',attempts:1}).delivery,'Send not confirmed');
});

test('SQ-11: only shows a retry when the existing sender can attempt it',()=>{
 for(const [row,hold,why] of [
  [{expires_at:at(0)},null,/expired/],
  [{state:'revoked'},null,/revoked/],
  [{eligible:false},null,/assignment/],
  [{state:'sent'},null,/already accepted/],
  [{state:'pending'},'Held because it predates delivery activation.',/activation/],
  [{state:'failed',attempts:5},null,/attempt limit/],
  [{state:'failed',attempts:2,first_attempt_at:at(-23*60*minute)},null,/window/],
  [{state:'sending',attempted_at:at(-5*minute)},null,/in progress/],
 ]){const view=status(row,hold);assert.equal(view.canRetry,false,why);assert.match(view.retryBlock,why);}
 assert.equal(status().canRetry,true);
 assert.equal(status({state:'failed',attempts:1}).canRetry,true);
 assert.equal(status({state:'sending',attempted_at:at(-5*minute-1)}).canRetry,true);
 assert.equal(status({},'Email delivery is disabled or not configured.').canRenew,false);
});

test('SQ-11: view honors SQ-09 production cutoff, fail-closed config and preview allowlist',()=>{
 const email='student@example.invalid',env={VERCEL_ENV:'production',PORTAL_INVITATIONS_ENABLED:'1',
  CLERK_SECRET_KEY:'sk_test_fixture',NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:'pk_test_fixture',PORTAL_CLERK_HOSTED_TEST:'1',PORTAL_INVITATION_ORIGIN:'https://www.siliquantatechnologies.com',PORTAL_CLERK_INVITATION_NOT_BEFORE:at(-minute)};
 const {portalInvitationDeliveryHold:hold}=load('src/lib/portal-invitations.ts',
  {'server-only':{},'./db':{db(){assert.fail('Status must never access the database or provider');}}},{process:{env}});
 assert.match(hold(email,at(-minute-1),now),/predates/);
 assert.equal(hold(email,at(-minute),now),null);
 env.PORTAL_CLERK_INVITATION_NOT_BEFORE=at(1);
 assert.match(hold(email,at(0),now),/disabled/);
 env.VERCEL_ENV='preview';env.PORTAL_CLERK_INVITATIONS_LOCAL='1';env.PORTAL_INVITATION_ORIGIN='http://localhost:3000';env.PORTAL_INVITATION_TEST_EMAILS='other@example.invalid';
 assert.match(hold(email,at(0),now),/test email list/);
 env.PORTAL_INVITATION_TEST_EMAILS=' STUDENT@example.invalid ';
 assert.equal(hold(email,at(0),now),null);
 env.NEXT_PUBLIC_DESIGN_PREVIEW='1';assert.match(hold(email,at(0),now),/disabled/);
});

test('SQ-11: actual Invitations page renders real local SQL fixtures without dispatching a send',async()=>{
 const pg=new PGlite();
 const db=()=>async(parts,...params)=>(await pg.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),params)).rows;
 const jsx=(type,props)=>({type,props});
 const roleRows={};
 const read=()=>async(strings,...values)=>{const rows=await db()(strings,...values);return {rows,state:{total:rows.length}};};
 const SaveForm='SaveForm',redirectError=new Error('expected admin redirect');let authorized=true;
 const page=load('src/app/admin/people/page.tsx',{
  'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'fragment'},
  '../../../components/lms/list-page-heading':{default:'Heading'},
  '../../../components/lms/portal-list':{default:'PortalList'},'../../../lib/portal-list-query':{readPortalList:read},
  'next/link':{default:'Link'},'next/navigation':{redirect(path){assert.equal(path,'/admin');throw redirectError;}},
  '../../../lib/admin':{admin:async()=>authorized},'../../../lib/db':{db},
  '../../../components/admin/ui':{Status:'Status'},'../../../components/lms/save-form':{default:SaveForm},
  '../../../lib/portal-invitation-status':{invitationStatus},
  '../../../lib/portal-invitations':{portalInvitationDeliveryHold:(email)=>email.startsWith('old')?'Held because it predates delivery activation.':null},
  '../learning/business-actions':{retryPortalInvitation(){assert.fail('The page must not send email');}}
 }).default;
 const elements=(item,visit)=>{if(Array.isArray(item))return item.forEach(i=>elements(i,visit));if(item&&typeof item==='object'){visit(item);elements(item.props?.children,visit);}};
 const text=(item)=>{if(Array.isArray(item))return item.map(text).join(' ');return typeof item==='string'||typeof item==='number'?String(item):item?text(item.props?.children):'';};
 const run=async()=>await page({searchParams:Promise.resolve({view:'invitations'})});
 try{
  await pg.exec(`CREATE SCHEMA siliquanta;
   CREATE TABLE siliquanta.batches(id bigint,title text,course_slug text);
   CREATE TABLE siliquanta.students(id bigint,email text,status text,clerk_user_id text);
   CREATE TABLE siliquanta.enrollments(student_id bigint,batch_id bigint,status text);
   CREATE TABLE siliquanta.trainers(id bigint,email text,active boolean,clerk_user_id text);
   CREATE TABLE siliquanta.batch_trainers(trainer_id bigint,batch_id bigint,active boolean);
   CREATE TABLE siliquanta.portal_invitations(id bigint,email text,role text,state text,attempts int,created_at timestamptz default now(),expires_at timestamptz default now()+interval '1 day',attempted_at timestamptz,first_attempt_at timestamptz,sent_at timestamptz,batch_id bigint);
   INSERT INTO siliquanta.batches VALUES(1,'Fixture batch','physical-design');
   INSERT INTO siliquanta.students VALUES (1,'old@example.invalid','active',NULL),(2,'expired@example.invalid','active',NULL),(3,'normal@example.invalid','active',NULL),(4,'failed@example.invalid','active',NULL);
   INSERT INTO siliquanta.enrollments VALUES (1,1,'active'),(2,1,'active'),(3,1,'active'),(4,1,'active');
   INSERT INTO siliquanta.trainers VALUES (1,'trainer@example.invalid',true,'user_dummy'),(2,'unassigned@example.invalid',true,NULL);
   INSERT INTO siliquanta.batch_trainers VALUES (1,1,true),(2,1,false);
   INSERT INTO siliquanta.portal_invitations(id,email,role,state,attempts,batch_id) VALUES
    (1,'old@example.invalid','student','pending',0,1),(2,'expired@example.invalid','student','pending',0,1),
    (3,'normal@example.invalid','student','pending',0,1),(4,'failed@example.invalid','student','failed',5,1),
    (5,'trainer@example.invalid','trainer','sent',1,1),(6,'unassigned@example.invalid','trainer','pending',0,1);
   UPDATE siliquanta.portal_invitations SET expires_at=now()-interval '1 hour' WHERE id=2;
   UPDATE siliquanta.portal_invitations SET attempted_at=now()-interval '1 hour' WHERE id IN (4,5);`);
  authorized=false;await assert.rejects(run,err=>err===redirectError);authorized=true;
  const tree=await run();
  elements(tree,node=>{if(node.type==='PortalList')for(const row of node.props.rows)roleRows[row.id]=row.cells;});
  assert.equal(Object.keys(roleRows).length,6);
  const labels=(id)=>{const rows=[];elements(roleRows[id],node=>{if(node.type===SaveForm)rows.push(node.props.label)});return rows;};
  for(const id of ['1','2','4','5','6'])assert.ok(!labels(id).includes('Retry delivery')&&!labels(id).includes('Send invitation'));
  assert.ok(labels('3').includes('Send invitation'));
  assert.match(text(roleRows['1']),/predates delivery activation/);
  assert.match(text(roleRows['2']),/Expired/);
  assert.match(text(roleRows['4']),/Send not confirmed.*Attempts:\s*5.*Last attempt:.*attempt limit/);
  assert.match(text(roleRows['5']),/Account linked.*Provider accepted.*Inbox delivery is not confirmed/);
  assert.match(text(roleRows['6']),/Access unavailable/);
  assert.equal(text(roleRows['5']).match(/trainer@example\.invalid/g).length,1);
  assert.doesNotMatch(text(roleRows['5']),/user_dummy/);
 }finally{await pg.close();}
});

test('SQ-11: retry action reports provider acceptance, an unconfirmed send, or a blocked attempt accurately',async()=>{
 const {z}=require('zod');let result='sent',sends=0,authorized=true;
 const {retryPortalInvitation:retry}=load('src/app/admin/learning/business-actions.ts',{
  zod:{z},'../../../lib/admin':{admin:async()=>authorized},'../../../lib/db':{},
  'next/cache':{revalidatePath(){}},'../../../lib/catalog':{},'../../../lib/lms-shared':{recordId:z.string().regex(/^\d+$/)},
  '../../../lib/portal-invitations':{async tryPortalInvitation(id){assert.equal(id,'7');sends++;return result;}}
 });
 const f=new FormData();f.set('id','7');authorized=false;assert.equal((await retry(f)).ok,false);assert.equal(sends,0);
 authorized=true;
 assert.match((await retry(f)).message,/accepted by the provider.*Inbox delivery is not confirmed/);
 result='failed';assert.match((await retry(f)).message,/did not confirm the send/);
 result='pending';assert.match((await retry(f)).message,/No new send was confirmed/);
 result='not_pending';assert.match((await retry(f)).message,/No delivery attempt was started/);
 assert.equal(sends,4);
});

test('SQ-11: ambiguous Clerk send is held rather than offered for retry or renewal',()=>{
 const row=status({state:'failed',attempts:1,clerk_attempt_open:true});
 assert.match(row.retryBlock,/Clerk may have processed/);
 assert.equal(row.canRetry,false);assert.equal(row.canRenew,false);
});
