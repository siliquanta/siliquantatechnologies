const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const Module=require('node:module');
const old=Module._extensions['.ts'];
Module._extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const xlsx=require('xlsx');
const {openWorkbook}=require('../src/lib/campaign-drafts/audience-workbook.ts');
const {detectMapping,hasHeader,mapRows,inspectRows,validateImportRows,parsePasted}=require('../src/lib/campaign-drafts/audience-import.ts');
const data=[['Student Name','Email Address','Phone Number','College','Branch','Batch'],['Fictional A','A@example.test','0012345678','Example College','ECE','2023'],['Fictional B','a@example.test','','','',''],['Fictional C','invalid','','','',''],['','','','','',''],['Fictional D','b@example.test','','','','']];
function arr(buf){return buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength)}
function book(type,rows=data){
 const wb=xlsx.utils.book_new();xlsx.utils.book_append_sheet(wb,xlsx.utils.aoa_to_sheet([['Title'],['Not data']]),'Readme');xlsx.utils.book_append_sheet(wb,xlsx.utils.aoa_to_sheet(rows),'Students');
 return arr(xlsx.write(wb,{type:'buffer',bookType:type}));
}
for(const ext of ['csv','xlsx','xls']){
 test(ext+' imports mixed valid, duplicate, invalid, empty rows and optional fields',async()=>{
   const buffer=ext==='csv'?arr(Buffer.from(data.map(r=>r.join(',')).join('\n'))):book(ext);
   const wb=await openWorkbook('students.'+ext,buffer);
   if(ext!=='csv')assert.deepEqual(wb.names,['Readme','Students']);
   const rows=wb.sheet(ext==='csv'?'CSV':'Students');
   const header=hasHeader(rows);assert.equal(header,true);
   const mapping=detectMapping(rows,header), result=inspectRows(mapRows(rows,mapping,header));
   assert.deepEqual(result.stats,{total:4,valid:3,invalid:1,duplicates:1,imported:0,suppressed:0});
   assert.equal(result.unique[0].phone,'0012345678');assert.equal(result.unique[0].college,'Example College');
 });
 test(ext+' processes 5,000 records',async()=>{
   const rows=[data[0],...Array.from({length:5000},(_,i)=>['Synthetic '+i,'student'+i+'@example.test','00000'+i,'Example college','ECE','2023'])];
   const start=performance.now();
   const wb=await openWorkbook('large.'+ext,ext==='csv'?arr(Buffer.from(rows.map(r=>r.join(',')).join('\n'))):book(ext,rows));
   const raw=wb.sheet(ext==='csv'?'CSV':'Students');
   const result=inspectRows(mapRows(raw,detectMapping(raw,true),true));
   assert.equal(result.unique.length,5000);assert.equal(result.stats.invalid,0);
   console.log(ext+' 5000 rows parsed in '+Math.round(performance.now()-start)+' ms (fixture generation included)');
 });
}
test('no header, unknown header and manual mapping',async()=>{
 const rows=[['Fictional A','a@example.test'],['Fictional B','b@example.test']];
 assert.equal(hasHeader(rows),false);
 assert.equal(inspectRows(mapRows(rows,detectMapping(rows,false),false)).unique.length,2);
 const unknown=[['Contact','Address'],...rows];const m=detectMapping(unknown,true);m.name=0;m.email=1;assert.equal(mapRows(unknown,m,true)[0].name,'Fictional A');
 assert.equal(inspectRows(parsePasted('a@example.test; A@example.test\nbad')).stats.invalid,1);
});
test('rejects malformed uploads and unauthorized mapped columns',async()=>{
 await assert.rejects(openWorkbook('fake.xlsx',arr(Buffer.from('abc'))));
 await assert.rejects(openWorkbook('fake.xls',arr(Buffer.from('abc'))));
 await assert.rejects(openWorkbook('bad.csv',arr(Buffer.from('email\n"unclosed'))));
 await assert.rejects(openWorkbook('bad.xlsx',new ArrayBuffer(8*1024*1024+1)));
 assert.throws(()=>validateImportRows([{email:'a@example.test',consent_source:'forged'}]));
});
test('actual runtime SQL inserts 5000, preserves old consent and suppressed records, is idempotent, creates no queue',async()=>{
 const {PGlite}=require('@electric-sql/pglite');const db=new PGlite();
 const vm=require('node:vm');
 const source=fs.readFileSync('src/lib/campaign-drafts/runtime.ts','utf8');
 const exports={};
 try{
  for(const f of ['027_campaign_delivery.sql','028_campaign_scheduler.sql','030_campaign_admissions_drafts.sql','031_campaign_runtime.sql','040_campaign_audience_import.sql','040_campaign_audience_import.sql'])await db.exec(fs.readFileSync('db/'+f,'utf8'));
  await db.exec("INSERT INTO campaign_mail.recipients(email,consent_at,consent_source,unsubscribe_token_hash) VALUES ('existing@example.test',now()-interval '1 day','original consent',decode(repeat('ab',32),'hex')),('unsub@example.test',now(),'old',decode(repeat('cd',32),'hex')); SELECT campaign_mail.unsubscribe(decode(repeat('cd',32),'hex'))");
  vm.runInNewContext(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{
   exports,Buffer,URL,process:{env:{CAMPAIGN_RUNTIME_DATABASE_URL:'postgresql://campaign_runtime:dummy@fixture.neon.tech/neondb',CAMPAIGN_UNSUBSCRIBE_SECRET:'dummy'.repeat(10)}},
   require:(name)=>name==='server-only'?{}:name==='pg'?{Pool:class {query(...a){return db.query(...a)}}}:name.startsWith('./')?require('../src/lib/campaign-drafts/'+name.slice(2)+'.ts'):require(name)
  });
  const records=Array.from({length:5000},(_,i)=>({email:'student'+i+'@example.test',name:'Synthetic '+i,phone:'0012345678',college:'Example College',branch:'ECE',batch:'2023'}));
  const mk=email=>({...records[0],email});
  const start=performance.now();
  let stats=await exports.importMappedAudience([...records,mk('existing@example.test'),mk('unsub@example.test'),mk('bad'),mk('STUDENT0@example.test')],'fixture consent');
  assert.equal(stats.imported,5000);assert.equal(stats.duplicates,2);assert.equal(stats.invalid,1);assert.equal(stats.suppressed,1);
  console.log('5000 actual SQL inserts: '+Math.round(performance.now()-start)+' ms (local disposable database)');
  const imported=(await db.query("SELECT audience_profile FROM campaign_mail.recipients WHERE email='student0@example.test'")).rows[0];assert.equal(imported.audience_profile.phone,'0012345678');
  const old=(await db.query("SELECT consent_source,audience_profile FROM campaign_mail.recipients WHERE email='existing@example.test'")).rows[0];assert.equal(old.consent_source,'original consent');assert.equal(old.audience_profile,null);
  assert.ok((await db.query("SELECT unsubscribed_at FROM campaign_mail.recipients WHERE email='unsub@example.test'")).rows[0].unsubscribed_at);
  stats=await exports.importMappedAudience(records,'new consent');assert.equal(stats.imported,0);assert.equal(stats.duplicates,5000);
  assert.equal((await db.query('SELECT count(*)::int n FROM campaign_mail.queue')).rows[0].n,0);
  assert.equal((await db.query('SELECT count(*)::int n FROM campaign_mail.campaigns')).rows[0].n,0);
 }finally{await db.close();}
});
