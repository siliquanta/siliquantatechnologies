const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const {z}=require('zod');
const {PGlite}=require('@electric-sql/pglite');

function load({admin,db,revalidatePath=()=>{}}){
 const s=fs.readFileSync('src/app/admin/enquiries/crm-actions.ts','utf8');
 const js=ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const module={exports:{}};
 const imports={'../../../lib/admin':{admin},'../../../lib/db':{db},zod:{z},'../../../lib/lms-shared':{recordId:z.string().regex(/^[1-9]\d{0,17}$/)},'next/cache':{revalidatePath},'../../../lib/catalog':{isActiveCourse:async()=>true},'../../../lib/crm-csv':{}};
 new Function('require','exports','module',js)(name=>{if(!(name in imports))throw new Error('Unexpected import '+name);return imports[name]},module.exports,module);
 return module.exports;
}
function form(values){const out=new FormData();for(const [key,value] of Object.entries(values))out.set(key,value);return out}
const actor={id:'fixture-admin',email:'admin@example.invalid',name:'Fixture'};
const initial='2026-01-01T00:00:00Z';
const fixture={id:'1',expected:initial,due:'2026-12-26T11:30',note:'Requested a syllabus',priority:'high'};

test('administrator permission, required revision, and follow-up field validation happen before database access',async()=>{
 const noDb=()=>assert.fail('Database must not be read');
 const denied=load({admin:async()=>null,db:noDb});
 assert.equal((await denied.saveFollowUp(form(fixture))).message,'Access denied.');
 assert.equal((await denied.saveLeadProfile(form({}))).message,'Access denied.');
 const {saveFollowUp}=load({admin:async()=>actor,db:noDb});
 for(const input of [{expected:''},{due:'2026-02-30T11:00'},{due:'2026-12-26T24:30'},{priority:'urgent'},{note:'x'.repeat(2001)}])assert.equal((await saveFollowUp(form({...fixture,...input}))).ok,false);
});

test('follow-up writes one note and audit, rejects duplicate/stale and archived changes, and profile edits leave follow-up intact',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(`CREATE SCHEMA siliquanta;
   CREATE TABLE siliquanta.leads (id bigint primary key,name text,email text,phone text,course_slug text,qualification text,source text,priority text,pipeline_stage text,status text,updated_at timestamptz,archived_at timestamptz,follow_up_at timestamptz);
   CREATE TABLE siliquanta.lead_notes (id bigint GENERATED ALWAYS AS IDENTITY,lead_id bigint,actor text,body text);
   CREATE TABLE siliquanta.audit (actor text,action text,target text);
   INSERT INTO siliquanta.leads VALUES
    (1,'Fixture Lead','fixture@example.invalid','9876543210',NULL,'B.Tech','manual','normal','new','new','2026-01-01',NULL,NULL),
    (2,'Archived Lead','','9999999999',NULL,NULL,'manual','normal','closed','closed','2026-01-01','2026-02-01',NULL);`);
  const invalidated=[];
  const actions=load({admin:async()=>actor,db:who=>async(parts,...values)=>{
   assert.equal(who.id,actor.id);assert.equal(who.role,'admin');
   return (await pg.query(parts.map((part,i)=>i?'$'+i+part:part).join(''),values)).rows;
  },revalidatePath:(...a)=>invalidated.push(a)});
  assert.deepEqual(await actions.saveFollowUp(form(fixture)),{ok:true,message:'Follow-up saved.'});
  assert.equal((await actions.saveFollowUp(form(fixture))).ok,false);
  assert.equal((await actions.saveFollowUp(form({...fixture,id:'2'}))).ok,false);
  assert.ok(invalidated.some(([p,t])=>p==='/admin/enquiries/[id]'&&t==='page'));
  const read=async()=> (await pg.query("SELECT name,pipeline_stage,priority,follow_up_at,updated_at::text FROM siliquanta.leads WHERE id=1")).rows[0];
  const lead=await read();
  assert.equal(lead.priority,'high');
  assert.equal(lead.follow_up_at.toISOString(),'2026-12-26T06:00:00.000Z');
  assert.equal(lead.pipeline_stage,'new');
  const profile={id:'1',expected:lead.updated_at,name:'Updated Fixture',email:'fixture@example.invalid',phone:'9876543210',stage:'counselling',course:'',qualification:'B.Tech',source:'manual',priority:'low',due:'',note:'Do not save this in profile mode'};
  assert.deepEqual(await actions.saveLeadProfile(form(profile)),{ok:true,message:'Lead details saved.'});
  const changed=await read();
  assert.equal(changed.name,'Updated Fixture');
  assert.equal(changed.pipeline_stage,'counselling');
  assert.equal(changed.priority,lead.priority);
  assert.equal(+changed.follow_up_at,+lead.follow_up_at);
  assert.deepEqual((await pg.query('SELECT actor,body FROM siliquanta.lead_notes')).rows,[{actor:actor.id,body:fixture.note}]);
  assert.deepEqual((await pg.query('SELECT action FROM siliquanta.audit ORDER BY action')).rows,[{action:'lead.details.updated'},{action:'lead.followup.updated'}]);
  assert.equal((await actions.saveFollowUp(form({...fixture,expected:changed.updated_at,due:'',note:''}))).ok,true);
  assert.equal((await read()).follow_up_at,null);
  assert.equal((await pg.query('SELECT count(*)::int AS count FROM siliquanta.lead_notes')).rows[0].count,1);
 }finally{await pg.close()}
});
