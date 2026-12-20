const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const {PGlite}=require('@electric-sql/pglite');
const jsx=(type,props)=>({type,props});
const visit=(node,predicate)=>!node?[]:Array.isArray(node)?node.flatMap(x=>visit(x,predicate)):typeof node==='object'?[...(predicate(node)?[node]:[]),...visit(node.props?.children,predicate)]:[];
function load(path,imports={}){
 const source=fs.readFileSync(path,'utf8');
 const out=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2022}});
 const mod={exports:{}};
 new Function('require','module','exports',out.outputText)(name=>{if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};if(name in imports)return imports[name];if(name.endsWith('.css'))return {};throw new Error('Unexpected import: '+name)},mod,mod.exports);
 return mod.exports;
}
const routes=load('src/lib/crm-lead-route.ts');
test('round trips filters, sort, archive and actual page, or returns to the unfiltered list',()=>{
 const q={q:'Learner + Co',stage:'interested',course:'physical-design',due:'today',archive:'yes',listSort:'follow_up_at',listDir:'asc',size:'50',page:'200'};
 const url=new URL(routes.leadDetailHref('42',q,2),'http://localhost');
 assert.equal(url.pathname,'/admin/enquiries/42');
 assert.deepEqual(Object.fromEntries(url.searchParams),{...q,page:'2'});
 assert.equal(routes.leadListHref(Object.fromEntries(url.searchParams)),'/admin/enquiries'+url.search);
 assert.equal(routes.leadListHref({q:['a','b'],unrelated:'ignore'}),'/admin/enquiries');
 assert.equal(routes.leadDetailHref('1',{},1),'/admin/enquiries/1');
});
test('validates IDs without losing bigint precision',()=>{
 for(const value of ['1','9007199254740993','9223372036854775807'])assert.equal(routes.validLeadId(value),true);
 for(const value of ['0','-1','abc','01','9223372036854775808'])assert.equal(routes.validLeadId(value),false);
});
test('both lead-list entry points are links to the same lead page; Add lead stays a dialog',async()=>{
 const list=load('src/app/admin/enquiries/page.tsx',{
  '../../../components/lms/list-page-heading':'ListPageHeading','../../../components/lms/portal-list':'PortalList',
  '../../../lib/portal-list-query':{readPortalList:()=>async()=>({state:{total:30,page:2},rows:[{id:'7',name:'Test Learner',course_slug:'test',pipeline_stage:'contacted',created_at:'2026-01-01'}]})},
  '../../../lib/crm-lead-route':routes,
  '../../../components/admin/crm-bulk':{ImportLeads:'ImportLeads',BulkLeads:'BulkLeads'},'../../../lib/crm-csv':{isoDay:()=>null},'next/link':'Link','next/navigation':{},
  '../../../lib/admin':{admin:async()=>true},'../../../lib/catalog':{getAllCourses:async()=>[]},'../../../components/admin/ui':{Status:'Status'},'../../../components/admin/crm-dialogs':{AddLeadDialog:'AddLeadDialog'},'lucide-react':{Download:'Download'},
 });
 const output=await list.default({searchParams:Promise.resolve({stage:'contacted',page:'3'})});
 const [table]=visit(output,x=>x.type==='PortalList');
 const links=visit(table.props.rows[0].cells,x=>x.type==='Link');
 assert.deepEqual(links.map(x=>x.props.children),['Test Learner','View / edit lead']);
 assert.ok(links.every(x=>x.props.href==='/admin/enquiries/7?stage=contacted&page=2'));
 assert.equal(visit(output,x=>x.type==='AddLeadDialog').length,1);
});
function detail({admin=async()=>({id:'current-admin'}),db,courses=async()=>[]}){return load('src/app/admin/enquiries/[id]/page.tsx',{
 'next/navigation':{redirect:to=>{throw Error('redirect '+to)},notFound:()=>{throw Error('not found')}},
 '../../../../components/admin/crm-dialogs':{LeadEditor:'LeadEditor'},
 '../../../../components/admin/lead-followup-history':'LeadFollowUpHistory',
 '../../../../lib/crm-followup-history':load('src/lib/crm-followup-history.ts',{'server-only':{}}),
 '../../../../lib/admin':{admin},'../../../../lib/db':{db},'../../../../lib/catalog':{getAllCourses:courses},'../../../../lib/crm-lead-route':routes,
 }).default}
function args(id,search={}){return {params:Promise.resolve({id}),searchParams:Promise.resolve(search)}}
test('admin permission and invalid identifier are checked before reading the database',async()=>{
 const db=()=>assert.fail('Database must not be read');
 await assert.rejects(detail({admin:async()=>false,db})(args('1')),/redirect \/admin/);
 await assert.rejects(detail({db})(args('bad')),/not found/);
});
test('real local SQL pages newest-first, keeps lead filters and verifies attribution only on matching actor, lead and time',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(`CREATE SCHEMA siliquanta;
 CREATE TABLE siliquanta.leads (id bigint primary key,name text,email text,phone text,course_slug text,qualification text,source text,priority text,pipeline_stage text,status text,updated_at timestamptz,archived_at timestamptz,message text,campaign text,follow_up_at timestamptz);
 CREATE TABLE siliquanta.notifications (id bigint,lead_id bigint,state text);
 CREATE TABLE siliquanta.lead_notes (id bigint,lead_id bigint,body text,created_at timestamptz,actor text);
 CREATE TABLE siliquanta.audit (id bigint,actor text,action text,target text,actor_name text,created_at timestamptz);
 INSERT INTO siliquanta.leads VALUES (9007199254740993,'Active','demo@example.invalid','','test',NULL,'manual','normal','new','new',now(),NULL,'Dummy enquiry',NULL,'2026-01-01 00:00+00'),(2,'Archived','','9999999999',NULL,NULL,'manual','normal','closed','closed',now(),now(),NULL,NULL,NULL);
 INSERT INTO siliquanta.notifications VALUES (1,9007199254740993,'failed'),(2,9007199254740993,'sent');
 INSERT INTO siliquanta.lead_notes SELECT i,9007199254740993,'Note '||i,CASE WHEN i=1 THEN now()+interval '1 day' ELSE now() END,CASE WHEN i=12 THEN 'current-admin' WHEN i=11 THEN 'known-admin' ELSE 'unknown-admin' END FROM generate_series(1,12) i;
 INSERT INTO siliquanta.audit VALUES (1,'known-admin','lead.followup.updated','9007199254740993','Fixture Advisor',now()),(2,'unknown-admin','lead.followup.updated','2','Wrong lead name',now());
 INSERT INTO siliquanta.lead_notes VALUES (13,2,'Other lead only',now(),'other-admin');`);
  const queries=[];
  const router=detail({db:()=>async(parts,...values)=>{queries.push(values);const q=parts.map((part,i)=>i?'$'+i+part:part).join('');return (await pg.query(q,values)).rows}});
  const result=await router(args('9007199254740993',{stage:'new',page:'2'}));
  const [page]=visit(result,x=>x.type==='LeadEditor'),[history]=visit(result,x=>x.type==='LeadFollowUpHistory');
  assert.equal(page.props.lead.id,'9007199254740993');
  assert.equal(page.props.lead.local_due,'2026-01-01T05:30');
  assert.equal(page.props.lead.notification_state,'sent');
  assert.equal(page.props.backHref,'/admin/enquiries?stage=new&page=2');
  assert.equal(history.props.history.total,12);
  assert.deepEqual(history.props.history.entries.map(n=>n.body),['Note 1','Note 12','Note 11','Note 10','Note 9','Note 8','Note 7','Note 6','Note 5','Note 4']);
  assert.deepEqual(history.props.history.entries.slice(0,3).map(n=>n.recordedBy),[null,'You','Fixture Advisor']);
  assert.equal(history.props.links.older,'/admin/enquiries/9007199254740993?stage=new&page=2&historyPage=2#follow-up-history');
  const second=await router(args('9007199254740993',{stage:'new',page:'2',historyPage:'99'}));
  const [older]=visit(second,x=>x.type==='LeadFollowUpHistory');
  assert.deepEqual(older.props.history.entries.map(n=>n.body),['Note 3','Note 2']);
  assert.equal(older.props.history.page,2);
  assert.equal(older.props.links.older,undefined);
  assert.equal(older.props.links.newer,'/admin/enquiries/9007199254740993?stage=new&page=2#follow-up-history');
  const archived=await router(args('2',{archive:'yes'}));
  const [archivedPage]=visit(archived,x=>x.type==='LeadEditor'),[archivedHistory]=visit(archived,x=>x.type==='LeadFollowUpHistory');
  assert.ok(archivedPage.props.lead.archived_at);
  assert.deepEqual(archivedHistory.props.history.entries.map(n=>n.body),['Other lead only']);
  const before=queries.length;
  await assert.rejects(router(args('3')),/not found/);
  assert.equal(queries.length,before+1);
 }finally{await pg.close()}
});
