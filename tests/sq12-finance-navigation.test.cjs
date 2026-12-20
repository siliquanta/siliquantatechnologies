const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const {z}=require('zod');
const jsx=(type,props)=>({type,props});
const walk=(node,match)=>Array.isArray(node)?node.flatMap(n=>walk(n,match)):node&&typeof node==='object'?[...(match(node)?[node]:[]),...walk(node.props?.children,match)]:[];
const url='src/app/admin/learning/student/student-record.tsx';
const identity={course:'physical-design',batch:'20',student:'30',tab:'fees'};
function load(path,imports,all=false){
 const source=fs.readFileSync(path,'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const mod={exports:{}};
 new Function('require','module','exports',js)(name=>{
  if(name==='react/jsx-runtime')return {jsx,jsxs:jsx,Fragment:'fragment'};
  if(Object.hasOwn(imports,name))return imports[name];
  if(name.endsWith('.css'))return {};
  throw Error('Unexpected import: '+name);
 },mod,mod.exports);
 return all?mod.exports:mod.exports.default;
}
const navigation=load('src/lib/finance-list-navigation.ts',{},true);
function record({scope={batch:{title:'Dummy cohort'},actor:{id:'fixture-admin'}},rows=[{id:'30',status:'active',display_name:'Dummy Student',email:'dummy@example.invalid'}],reads=[]}={}){
 const ui={PageHeading:'PageHeading',Empty:'Empty',Status:'Status'};
 const actions={recordPayment:()=>{},voidPayment:()=>{},issueCertificate:()=>{},revokeCertificate:()=>{},recordRefund:()=>{}};
 const component=load(url,{
  '../../../../components/admin/fee-plan-editor':'FeePlanEditor','../../../../lib/finance-list-navigation':navigation,'lucide-react':{ArrowLeft:'ArrowLeft'},'next/link':'Link','next/navigation':{notFound:()=>{throw Error('not found')}},
  '../../../../lib/lms-access':{requireAdminBatch:async(batch,course)=>{assert.equal(batch,'20');assert.equal(course,'physical-design');return scope}},
  '../../../../lib/db':{db:()=>async(sql,...args)=>{const q=sql.join('?');reads.push({q,args});if(q.includes('FROM siliquanta.enrollments e JOIN'))return rows;if(q.includes('learning_progress'))return [{n:0}];return []}},
  '../../../../lib/lms-shared':{recordId:z.string().regex(/^[1-9]\d{0,17}$/),istDate:String},'../../../../lib/fee-format':{money:n=>String(n)},'../../../../components/admin/ui':ui,'../../../../components/lms/save-form':'SaveForm','./actions':actions,'./payment-entry':{FinancePaymentDialog:'FinancePaymentDialog',OfflinePaymentForm:'OfflinePaymentForm'},'./certificates-panel':'CertificatesPanel','../../../../lib/catalog':{getAllCourses:async()=>[]},'../../../../lib/certificate-completion':{readCertificateCompletion:async()=>null},'./finance-transaction-history':{__esModule:true,default:'FinanceTransactionHistory',PaymentRecordDetails:'PaymentRecordDetails'},'../../../../lib/finance-transactions':{readFinanceTransactions:async(_,enrollment,viewer)=>{assert.equal(enrollment,'30');assert.equal(viewer,'fixture-admin');return []}},
 });
 return {component,actions};
}
test('Finance and Learning wrappers reuse the same record with distinct navigation contexts',()=>{
 const staged={searchParams:Promise.resolve(identity)};
 const finance=load('src/app/admin/finance/student/page.tsx',{'../../learning/student/student-record':'Shared'});
 const learning=load('src/app/admin/learning/student/page.tsx',{'./student-record':'Shared'});
 assert.deepEqual(finance(staged),jsx('Shared',{...staged,section:'finance'}));
 assert.deepEqual(learning(staged),jsx('Shared',{...staged,section:'learning'}));
});
test('Finance roster links straight to the Finance student route with the correct scope',async()=>{
 const page=load('src/app/admin/finance/page.tsx',{
  '../../../components/lms/list-page-heading':'ListPageHeading','../../../components/lms/portal-list':'PortalList',
  '../../../lib/portal-list-query':{readPortalList:()=>async()=>({rows:[{id:'30',batch_id:'20',course_slug:'physical-design',display_name:'Dummy Student',email:'dummy@example.invalid',title:'Dummy cohort',amount_paise:null,paid:0}],state:{total:20,page:2,params:{q:'Dummy + cohort',state:'paid',size:'10',listSort:'title',listDir:'desc',page:'999'}}})},
  'next/link':'Link','next/navigation':{},'../../../lib/admin':{admin:async()=>true},'../../../lib/db':{db:()=>async()=>[{agreed:0,received:0,balance:0}]},
  '../../../lib/finance-list-navigation':navigation,'../../../lib/fee-format':{money:String},'../../../components/admin/ui':{Status:'Status'},
 });
 const [list]=walk(await page({searchParams:Promise.resolve({})}),x=>x.type==='PortalList');
 const [link]=walk(list.props.rows[0].cells,x=>x.type==='Link');
 const destination=new URL(link.props.href,'http://localhost');
 assert.equal(destination.pathname,'/admin/finance/student');
 assert.deepEqual(Object.fromEntries(destination.searchParams),{q:'Dummy + cohort',state:'paid',size:'10',listSort:'title',listDir:'desc',page:'2',course:'physical-design',batch:'20',student:'30'});
});
test('both contexts render Finance and Certificates tabs and the appropriate payment UI, keeping tabs and payment entry under their originating section',async()=>{
 const {component,actions}=record();
 for(const section of ['finance','learning']){
  const tree=await component({searchParams:Promise.resolve({...identity,q:'Dummy cohort',state:'pending',page:'2',size:'10'}),section});
  const [tabs]=walk(tree,x=>x.type==='nav'&&x.props['aria-label']==='Student record sections');
  const links=walk(tabs,x=>x.type==='Link');
  assert.deepEqual(links.map(x=>x.props.children),['Fees & payments','Certificates']);
  for(const link of links){
   const u=new URL(link.props.href,'http://localhost');
   assert.equal(u.pathname,'/admin/'+section+'/student');
   assert.equal(u.searchParams.get('student'),'30');
   assert.equal(u.searchParams.get('page'),section==='finance'?'2':null);
  }
  const back=walk(tree,x=>x.type==='Link'&&(x.props.className?.includes('sq-finance-back')||x.props.children==='Back to roster'));
  assert.equal(back.length,1);
  assert.equal(back[0].props.href,section==='finance'?'/admin/finance?q=Dummy+cohort&state=pending&size=10&page=2':'/admin/learning?course=physical-design&batch=20');
  const modal=walk(tree,x=>x.type==='FinancePaymentDialog'),inline=walk(tree,x=>x.type==='OfflinePaymentForm');
  assert.equal(modal.length,section==='finance'?1:0);
  assert.equal(inline.length,section==='learning'?1:0);
  assert.deepEqual((modal[0]??inline[0]).props,{batch:'20',course:'physical-design',enrollment:'30',disabled:true,...(section==='finance'?{fee:undefined}:{})});
  assert.equal(walk(tree,x=>x.type==='FeePlanEditor').length,section==='finance'?0:1);
  assert.equal(walk(tree,x=>x.type==='FinanceTransactionHistory').length,section==='finance'?1:0);
 }
});
test('the shared record still denies unavailable scope and wrong enrolment before related queries',async()=>{
 const reads=[];
 const props={searchParams:Promise.resolve(identity),section:'finance'};
 await assert.rejects(record({scope:null,reads}).component(props),/not found/);
 assert.equal(reads.length,0);
 await assert.rejects(record({rows:[],reads}).component(props),/not found/);
 assert.deepEqual(reads.map(x=>x.args),[['30','20','physical-design']]);
});

test('direct Finance records fall back to the list and only known list state is carried back',()=>{
 assert.equal(navigation.financeListHref({}),'\/admin\/finance');
 assert.equal(navigation.financeListHref({returnTo:'https://example.invalid',state:'unknown',size:'1000',page:'999999',q:['a','b']}),'/admin/finance');
 assert.equal(navigation.financeListHref({q:'A + B',lf_paid_rupees:'250',page:'3'}),'/admin/finance?q=A+%2B+B&lf_paid_rupees=250&page=3');
});

test('the Finance payment dialog uses the original server action and form fields',()=>{
 const action=()=>{};
 const ui=load('src/app/admin/learning/student/payment-entry.tsx',{react:{useState:value=>[value,()=>{}]},'../../../../components/admin/fee-plan-editor':'FeePlanEditor','../../../../components/lms/portal-dialog':'PortalDialog','../../../../components/lms/save-form':'SaveForm','./actions':{recordPayment:action}},true);
 const scope={batch:'20',course:'physical-design',enrollment:'30',disabled:false};
 const popup=walk(ui.FinancePaymentDialog(scope),x=>x.type==='PortalDialog')[0];
 assert.equal(popup.props.label,'Record payment');
 assert.equal(popup.props.closeOnSave,true);
 const form=ui.OfflinePaymentForm({...scope,confirmation:false});
 assert.equal(form.props.action,action);
 assert.equal(form.props.confirmation,false);
 assert.deepEqual(walk(form,x=>x.props?.name).map(x=>x.props.name),['batch','course','enrollment','amount','receipt','date','method']);
 assert.equal(ui.OfflinePaymentForm({...scope,disabled:true}).props.disabled,true);
 assert.equal(ui.OfflinePaymentForm(scope).props.confirmation,true);
});

test('agreement and payment sections still submit different actions and report their own success',()=>{
 const action=()=>{},saveFeePlan=()=>{},messages=[];
 const mocks={useState:value=>[typeof value==='function'?value():value,msg=>messages.push(msg)],useRef:value=>({current:value})};
 const ui=load('src/app/admin/learning/student/payment-entry.tsx',{react:mocks,'../../../../components/admin/fee-plan-editor':'FeePlanEditor','../../../../components/lms/portal-dialog':'PortalDialog','../../../../components/lms/save-form':'SaveForm','./actions':{recordPayment:action}},true);
 const editor=load('src/components/admin/fee-plan-editor.tsx',{react:mocks,'../lms/save-form':'SaveForm','../../app/admin/learning/student/actions':{saveFeePlan}});
 const scope={batch:'20',course:'physical-design',enrollment:'30',disabled:false};
 const popup=ui.FinancePaymentDialog(scope);
 const [agreement]=walk(popup,x=>x.type==='details'&&x.props.className==='sq-finance-agreement');
 assert.equal(agreement.props.open,false);
 assert.equal(walk(ui.FinancePaymentDialog({...scope,disabled:true}),x=>x.type==='details')[0].props.open,true);
 const [fee]=walk(agreement,x=>x.type==='FeePlanEditor');
 const [payment]=walk(popup,x=>x.type===ui.OfflinePaymentForm);
 const feeForm=editor(fee.props),paymentForm=ui.OfflinePaymentForm(payment.props);
 assert.equal(feeForm.props.action,saveFeePlan);
 assert.equal(paymentForm.props.action,action);
 assert.equal(feeForm.props.confirmation,false);
 assert.equal(paymentForm.props.confirmation,false);
 feeForm.props.onSaved('Fee plan saved.');
 paymentForm.props.onSaved('Offline payment recorded.');
 assert.deepEqual(messages,['Fee plan saved.','Offline payment recorded.']);
});

test('old Admin academic URLs open Fees & payments without loading academic details',async()=>{
 const reads=[];
 const tree=await record({reads}).component({searchParams:Promise.resolve({...identity,tab:'academic'}),section:'finance'});
 assert.equal(walk(tree,x=>x.type==='Link'&&x.props.children==='Academic record').length,0);
 assert.equal(walk(tree,x=>x.type==='FinanceTransactionHistory').length,1);
 assert.ok(!reads.some(x=>/assignment_submission|assessment_attempt|siliquanta.attendance/.test(x.q)));
});
