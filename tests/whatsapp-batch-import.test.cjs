const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),Module=require('node:module');
Module._extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const xlsx=require('xlsx');
const {openWorkbook,normalizePhone,inspectRows,detectMapping,headerGuess,mappedRows}=require('../src/lib/whatsapp-campaign/import.ts');
const {appendBatch,contactsInBatch,emptySession,restoreLegacy,validateBatchSession}=require('../src/lib/whatsapp-campaign/batches.ts');
const {currentManualContact,manualLink,manualTransition,lastManualResult}=require('../src/lib/whatsapp-campaign/manual.ts');
const arr=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),stamp='2026-12-22T00:00:00.000Z';
const make=(ext,rows)=>{if(ext==='csv')return arr(Buffer.from(rows.map(r=>r.join(',')).join('\n')));const w=xlsx.utils.book_new();xlsx.utils.book_append_sheet(w,xlsx.utils.aoa_to_sheet([['Readme']]),'Readme');const s=xlsx.utils.aoa_to_sheet(rows);if(rows.length>1&&typeof rows[1][0]==='number')s.A2.z='0.00E+00';xlsx.utils.book_append_sheet(w,s,'Contacts');return arr(xlsx.write(w,{type:'buffer',bookType:ext}))};
for(const ext of ['xlsx','xls','csv'])for(const n of [10,100,500,1000,5000])test(ext+' '+n+' contacts: workbook → mapping → normalized preview → separate batch',async()=>{
 const values=Array.from({length:n},(_,i)=>[i%2?'+91 '+(9000000000+i):9000000000+i]);
 const rows=[['Student Mobile Number'],...values,['+919000000000'],['invalid mobile']];
 const wb=await openWorkbook('synthetic.'+ext,make(ext,rows));assert.equal(wb.names.length,ext==='csv'?1:2);const r=wb.sheet(ext==='csv'?'CSV':'Contacts');
 const header=headerGuess(r),map=detectMapping(r,header);assert.equal(header,true);assert.equal(map.phone,0);
 const data=mappedRows(r,map,header),preview=inspectRows(data);assert.equal(preview.total,n+2);assert.equal(preview.valid,n+1);assert.equal(preview.invalid,1);assert.equal(preview.duplicates,1);assert.equal(preview.accepted.length,n);assert.equal(preview.accepted[0].phone,'+919000000000');assert.equal(preview.accepted[n-1].phone,'+91'+(9000000000+n-1));
 const added=appendBatch(emptySession(true),data,'Synthetic '+ext,'batch-1',stamp);
 assert.equal(added.batch.accepted,n);assert.equal(contactsInBatch(added.session,'batch-1').length,n);assert.equal(contactsInBatch(added.session,'').length,0);assert.ok(added.session.contacts.every(c=>!c.consent&&!c.optOut));assert.equal(currentManualContact(added.session.contacts,{}),undefined);assert.equal(validateBatchSession(JSON.parse(JSON.stringify(added.session)),true).contacts.length,n);
});
test('numeric and formatted Excel cells preserve exact digits; phone-only sheet without headers',async()=>{
 const rows=[[9000012345],[9000012346],['+91 (90000) 12347']];
 for(const ext of ['xlsx','xls']){const wb=await openWorkbook('numeric.'+ext,make(ext,rows));const r=wb.sheet('Contacts');assert.equal(headerGuess(r),false);assert.equal(detectMapping(r,false).phone,0);assert.deepEqual(inspectRows(mappedRows(r,detectMapping(r,false),false)).accepted.map(r=>r.phone),['+919000012345','+919000012346','+919000012347']);}
});
test('header recognition plus value scan, optional fields, ambiguous columns and unknown headers',()=>{
 for(const heading of ['Phone Number','Mobile Number','Phone','Mobile','Contact Number','WhatsApp Number','Student Mobile Number']){
   const rows=[['Student Name',heading,'College Name','Branch','Graduation Year','Roll Number'],['Synthetic','9000000001','Example','ECE','2023','9000000002']];
   const m=detectMapping(rows,true);assert.equal(m.phone,1,heading);const [r]=mappedRows(rows,m,true);assert.equal(r.name,'Synthetic');assert.equal(r.college,'Example');assert.equal(r.year,'2023');
 }
 assert.equal(detectMapping([['Phone','Mobile'],['9000000001','9000000002']],true).phone,-1);
 assert.equal(detectMapping([['Mystery','Alt'],['9000000001','9000000002']],true).phone,-1);
 assert.equal(detectMapping([['Anything'],['bad'],['9000000001']],true).phone,0);
 assert.equal(detectMapping([['Phone'],['bad']],true).phone,-1);
 assert.equal(normalizePhone('not a mobile'),null);
});
test('one upload never includes earlier contacts, duplicates cannot reactivate opt-outs and previous results persist',()=>{
 const row=(phone)=>({phone,name:'',college:'',branch:'',year:''});
 let a=appendBatch(emptySession(false),[row('9000000001'),row('9000000002')],'First','one',stamp).session;
 const p=a.contacts[0].phone;a.contacts[0].consent={source:'synthetic opt-in',at:stamp};let status=manualTransition({status:'pending',at:null},'opened',false,true,stamp);a.progress[p]=manualTransition(status,'sent',true,true,stamp);
 const q=a.contacts[1].phone;a.contacts[1].optOut=stamp;a.progress[q]=manualTransition({status:'pending',at:null},'opted-out',false,false,stamp);
 const b=appendBatch(a,[row('9000000001'),row('9000000002'),row('9000000003')],'Second','two',stamp);assert.equal(b.batch.duplicates,2);assert.equal(b.batch.accepted,1);
 const restored=validateBatchSession(JSON.parse(JSON.stringify(b.session)),false);
 assert.equal(restored.contacts.length,3);assert.ok(restored.contacts[1].optOut);assert.equal(restored.progress[p].status,'sent');assert.equal(contactsInBatch(restored,'two').length,1);assert.equal(lastManualResult(contactsInBatch(restored,'two'),restored.progress),undefined);assert.equal(currentManualContact(contactsInBatch(restored,'two'),restored.progress),undefined);assert.throws(()=>manualLink(contactsInBatch(restored,'two')[0],'Hello'));assert.throws(()=>manualLink(restored.contacts[1],'Hello'));
 const legacy=restoreLegacy({version:1,demo:false,contacts:a.contacts,progress:a.progress,body:'Old draft'},false,'legacy',stamp);
 assert.equal(legacy.batches.length,1);assert.equal(legacy.progress[p].status,'sent');assert.ok(legacy.contacts[1].optOut);assert.throws(()=>validateBatchSession(legacy,true));
});
test('all-invalid and duplicate-only uploads leave old batch data unchanged',()=>{const r={phone:'9000000001',name:'',college:'',branch:'',year:''};const a=appendBatch(emptySession(true),[r],'A','one',stamp).session;const b=appendBatch(a,[r,{...r,phone:'bad'}],'B','two',stamp);assert.equal(b.batch.accepted,0);assert.equal(b.session,a);assert.equal(b.session.batches.length,1);});
test('JSON rejected as audience upload; explicit consent and confirmation still required',async()=>{await assert.rejects(openWorkbook('audience.json',arr(Buffer.from('{}'))));assert.throws(()=>manualTransition({status:'pending',at:null},'sent',true,true));assert.throws(()=>manualTransition({status:'pending',at:null},'opened',false,false));});

test('239 previous and 202 new remain isolated; return advances exactly once without false sent, resume preserves pause',()=>{
 const {nextManualContact,lastManualActivity}=require('../src/lib/whatsapp-campaign/manual.ts');
 const rows=(start,count)=>Array.from({length:count},(_,i)=>({phone:String(start+i),name:'',college:'',branch:'',year:''}));
 const a=appendBatch(emptySession(true),rows(9100000000,239),'Yesterday.xlsx','old',stamp).session;
 const b=appendBatch(a,rows(9200000000,202),'Today.xlsx','new',stamp).session;
 assert.equal(contactsInBatch(b,'old').length,239);const today=contactsInBatch(b,'new');assert.equal(today.length,202);assert.equal(b.contacts.length,441);
 for(const c of today)c.consent={source:'Synthetic consent',at:stamp};
 const first=nextManualContact(today,b.progress);assert.equal(first.phone,today[0].phone);
 b.progress[first.phone]=manualTransition({status:'pending',at:null},'opened',false,true,stamp);
 const next=nextManualContact(today,b.progress);assert.equal(next.phone,today[1].phone);assert.equal(nextManualContact(today,b.progress).phone,next.phone,'Repeated navigation does not skip another record');assert.equal(lastManualActivity(today,b.progress).result.status,'opened');assert.equal(b.progress[first.phone].sentAt,undefined);
 assert.equal(nextManualContact(today,b.progress,first.phone).phone,first.phone,'Retry explicitly revisits unconfirmed chat');
 b.progress[first.phone]=manualTransition(b.progress[first.phone],'sent',true,true,stamp);
 assert.equal(nextManualContact(today,b.progress,first.phone).phone,next.phone,'Completed recipient cannot be accidentally repeated');
 b.batches[1].paused=true;const resumed=validateBatchSession(JSON.parse(JSON.stringify(b)),true);assert.equal(resumed.batches[1].paused,true);assert.equal(resumed.progress[first.phone].status,'sent');assert.equal(contactsInBatch(resumed,'old').length,239);assert.equal(nextManualContact(contactsInBatch(resumed,'new'),resumed.progress).phone,next.phone);
});
