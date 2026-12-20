const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
const {summarizeAuditChanges}=require('../src/lib/audit-changes.ts');

test('shows changed safe values, formats local times and never displays confidential metadata',()=>{
 const shared={id:17,published:false,description:'secret notes',meeting_url:'https://example.invalid/private',api_key:'secret',email:'private@example.invalid'};
 const result=summarizeAuditChanges('marketing.event.updated',
  {...shared,title:'First session',capacity:20,starts_at:'2030-04-01T01:00:00+00:00'},
  {...shared,title:'Second session private@example.invalid',capacity:40,starts_at:'2030-04-01T02:00:00+00:00',description_changed:true});
 assert.deepEqual(result.rows.map(x=>x.label),['Title','Start time','Student capacity']);
 assert.deepEqual(result.rows[0],{label:'Title',before:'First session',after:'Second session [email hidden]'});
 assert.match(result.rows[1].before,/6:30\s*am IST/i);
 assert.equal(result.descriptionChanged,true);
 assert.equal(result.incomplete,false);
 assert.doesNotMatch(JSON.stringify(result),/secret|private@example|example\.invalid/);
});

test('distinguishes uncaptured values, explicit empty values, and creation or deletion',()=>{
 const partial=summarizeAuditChanges('marketing_events.update',null,{title:'New title'});
 assert.equal(partial.incomplete,true);assert.deepEqual(partial.rows,[]);
 const historical=summarizeAuditChanges('marketing.event.updated',null,null);
 assert.equal(historical.incomplete,true);assert.deepEqual(historical.rows,[]);
 const missingField=summarizeAuditChanges('marketing_events.update',{title:'Old'},{title:'New',capacity:2});
 assert.equal(missingField.incomplete,true);assert.deepEqual(missingField.rows.map(x=>x.label),['Title']);
 assert.deepEqual(summarizeAuditChanges('marketing_events.update',{course_slug:null},{course_slug:'physical-design'}).rows,
  [{label:'Course',before:'Not set',after:'Physical Design'}]);
 assert.deepEqual(summarizeAuditChanges('marketing.event.created',null,{title:'New'}).rows,
  [{label:'Title',before:'Not applicable',after:'New'}]);
 assert.deepEqual(summarizeAuditChanges('marketing_events.delete',{title:'Removed'},null).rows,
  [{label:'Title',before:'Removed',after:'Not applicable'}]);
});

test('session update captures real before/after values without touching history or storing description text',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(`CREATE SCHEMA siliquanta;
   CREATE TABLE siliquanta.audit (actor text,action text,target text,before_value jsonb,after_value jsonb);
   CREATE TABLE siliquanta.marketing_events (id bigint,version integer,kind text,title text,description text,course_slug text,starts_at timestamptz,capacity integer,published boolean);
   CREATE TABLE siliquanta.event_registrations(event_id bigint);
   INSERT INTO siliquanta.marketing_events VALUES (1,1,'demo','Old title','private old notes',null,'2030-04-01 01:00Z',20,false);
   INSERT INTO siliquanta.audit(actor,action,target) VALUES ('legacy','marketing.event.updated','1');`);
  const migration=fs.readFileSync('db/038_event_audit_changes.sql','utf8');
  await pg.exec(migration);await pg.exec(migration);
  const save=`SELECT siliquanta.update_marketing_event(1,$1::integer,'demo','New title','private new notes','physical-design','2030-04-01 02:00Z',30,true,'tester') AS saved`;
  assert.equal((await pg.query(save,[0])).rows[0].saved,false);
  assert.equal((await pg.query(save,[1])).rows[0].saved,true);
  assert.equal((await pg.query(save,[2])).rows[0].saved,true);
  const {rows}=await pg.query('SELECT * FROM siliquanta.audit ORDER BY actor,after_value');
  const [legacy,...recent]=rows;
  assert.equal(legacy.before_value,null);assert.equal(legacy.after_value,null);assert.equal(recent.length,2);
  const changed=recent.find(r=>r.after_value.description_changed);
  assert.equal(changed.before_value.capacity,20);
  assert.equal(changed.after_value.capacity,30);
  assert.equal(changed.before_value.published,false);
  assert.equal(changed.after_value.published,true);
  assert.equal(changed.after_value.course_slug,'physical-design');
  const same=recent.find(r=>!r.after_value.description_changed);
  assert.deepEqual(summarizeAuditChanges(same.action,same.before_value,same.after_value).rows,[]);
  assert.doesNotMatch(JSON.stringify(rows),/private old|private new/);
 }finally{await pg.close()}
});
