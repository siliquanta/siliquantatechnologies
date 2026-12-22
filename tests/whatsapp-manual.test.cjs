const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),Module=require('node:module');
Module._extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const xlsx=require('xlsx');
const {openWorkbook,normalizePhone,inspectRows,mappedRows,detectMapping,parseRows}=require('../src/lib/whatsapp-campaign/import.ts');
const {manualLink,manualTransition,validateManualCheckpoint}=require('../src/lib/whatsapp-campaign/manual.ts');
const c={phone:'+919000000001',name:'Synthetic',college:'Example',branch:'ECE',year:'2023',consent:{at:'2026-12-21T00:00:00Z',source:'Synthetic consent'},optOut:null,lastInbound:null,status:'new',remindAt:null};
const arr=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
for(const ext of ['csv','xlsx','xls'])test(ext+' 5,000 records, duplicates and invalid numbers',async()=>{
 const rows=[['Student Name','Mobile Number'],...Array.from({length:5000},(_,i)=>['Synthetic '+i,String(9000000000+i)]),['Dup','+919000000000'],['Bad','not a phone']];
 let buf;if(ext==='csv')buf=arr(Buffer.from(rows.map(r=>r.join(',')).join('\n')));else{const w=xlsx.utils.book_new();xlsx.utils.book_append_sheet(w,xlsx.utils.aoa_to_sheet([['Readme']]),'Readme');xlsx.utils.book_append_sheet(w,xlsx.utils.aoa_to_sheet(rows),'Contacts');buf=arr(xlsx.write(w,{type:'buffer',bookType:ext}));}
 const wb=await openWorkbook('test.'+ext,buf),r=wb.sheet(ext==='csv'?'CSV':'Contacts');const out=inspectRows(parseRows(mappedRows(r,detectMapping(r,true),true)));assert.equal(out.accepted.length,5000);assert.equal(out.invalid,1);assert.equal(out.duplicates,1);
});
test('single official click-to-chat URL, explicit consent and no sends from code',()=>{assert.equal(normalizePhone('9000000001'),c.phone);const u=new URL(manualLink(c,'Hello {{name}}'));assert.equal(u.origin,'https://wa.me');assert.equal(u.pathname,'/919000000001');assert.match(u.searchParams.get('text'),/Hello Synthetic/);assert.match(u.searchParams.get('text'),/Reply STOP/);assert.throws(()=>manualLink({...c,consent:null},'Hello'));assert.throws(()=>manualLink({...c,optOut:new Date().toISOString()},'Hello'));});
test('manual mark sent requires opened and explicit user confirmation; opt-out preserved on restore',()=>{const pending={status:'pending',at:null};assert.throws(()=>manualTransition(pending,'sent',true,true));const opened=manualTransition(pending,'opened',false,true);assert.throws(()=>manualTransition(opened,'sent',false,true));const sent=manualTransition(opened,'sent',true,true);assert.ok(sent.sentAt);assert.throws(()=>manualTransition(sent,'opened',false,true));const opt=manualTransition(sent,'opted-out',false,true);const checkpoint={version:1,demo:false,contacts:[c],progress:{[c.phone]:opt},body:'Hello'};const restored=validateManualCheckpoint(checkpoint,false);assert.ok(restored.contacts[0].optOut);assert.equal(restored.progress[c.phone].sentAt,sent.sentAt);assert.throws(()=>validateManualCheckpoint(checkpoint,true));});
test('production release contains only protected manual page, no automated endpoints or preview route',()=>{const page=fs.readFileSync('src/app/admin/whatsapp-campaigns/page.tsx','utf8'),ui=fs.readFileSync('src/app/admin/whatsapp-campaigns/dashboard.tsx','utf8');assert.ok(page.includes('await admin()'));assert.ok(!ui.includes('New campaign'));assert.ok(ui.includes('Send via WhatsApp'));assert.ok(ui.includes("window.open('about:blank','_blank')"));for(const p of ['src/app/api/jobs/whatsapp-delivery/route.ts','src/app/api/whatsapp/webhook/route.ts','src/app/qa-whatsapp-campaign/page.tsx','db/041_whatsapp_campaigns.sql','src/lib/whatsapp-campaign/cloud.ts','src/lib/whatsapp-campaign/runtime.ts'])assert.equal(fs.existsSync(p),false,p)});

test('mobile mapping combines valid cells with recognized headings and demands manual choice if ambiguous',()=>{
 const {phoneColumnCandidates}=require('../src/lib/whatsapp-campaign/import.ts');
 const r=[['Phone number','Name','Unlabelled Contact XYZ'],['not a mobile','Synthetic A','9000000001'],['not a mobile','Synthetic B','+919000000002']];
 assert.equal(detectMapping(r,true).phone,2);assert.deepEqual(phoneColumnCandidates(r,true),[{column:2,valid:2}]);assert.equal(detectMapping([['Synthetic A','9000000001']],false).phone,1);
 const late=[['Notes','Data'],...Array.from({length:100},()=>['note','']),['note','9000000001']];assert.equal(detectMapping(late,true).phone,1);
 assert.equal(detectMapping([['Phone','Alternate'],['9000000001','9000000002']],true).phone,0);assert.equal(detectMapping([['Phone','Mobile'],['9000000001','9000000002']],true).phone,-1);
 assert.equal(detectMapping([['Phone'],['invalid']],true).phone,-1);
 const m=detectMapping([['Name','Student ID'],['Synthetic A','9000000001']],true);assert.equal(m.phone,-1);assert.equal(m.name,0);assert.equal(detectMapping([['Name','Contact data X'],['Synthetic A','9000000001']],true).phone,1);
});

test('bulk manual queue advances on confirmed sent, skip and opt-out without opening chats',()=>{
 const {pendingManualContacts,currentManualContact,lastManualResult}=require('../src/lib/whatsapp-campaign/manual.ts');
 const list=[c,{...c,phone:'+919000000002',name:'Synthetic B'},{...c,phone:'+919000000003',name:'Synthetic C'},{...c,phone:'+919000000004',consent:null},{...c,phone:'+919000000005',optOut:'2026-12-21T00:00:00Z'}],progress={};
 assert.equal(pendingManualContacts(list,progress).length,3);
 assert.equal(currentManualContact(list,progress).phone,c.phone);
 progress[c.phone]=manualTransition({status:'pending',at:null},'opened',false,true);
 assert.equal(currentManualContact(list,progress).phone,c.phone);assert.equal(lastManualResult(list,progress),undefined);
 assert.throws(()=>manualTransition(progress[c.phone],'sent',false,true));
 progress[c.phone]=manualTransition(progress[c.phone],'sent',true,true,'2026-12-21T01:00:00Z');
 assert.equal(lastManualResult(list,progress).contact.phone,c.phone);
 assert.equal(currentManualContact(list,progress,c.phone).phone,list[1].phone);
 assert.equal(progress[list[1].phone],undefined);
 progress[list[1].phone]=manualTransition({status:'pending',at:null},'skipped',false,true,'2026-12-21T01:01:00Z');
 assert.equal(currentManualContact(list,progress).phone,list[2].phone);
 progress[list[2].phone]=manualTransition({status:'pending',at:null},'opted-out',false,true,'2026-12-21T01:02:00Z');
 assert.equal(currentManualContact(list,progress),undefined);
 assert.equal(lastManualResult(list,progress).result.status,'opted-out');
 assert.equal(pendingManualContacts(list,progress).length,0);
});
