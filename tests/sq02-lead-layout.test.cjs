const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const React=require('react');
const {renderToStaticMarkup}=require('react-dom/server');
const editor='src/components/admin/crm-dialogs.tsx';
const output=ts.transpileModule(fs.readFileSync(editor,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true,target:ts.ScriptTarget.ES2022}}).outputText;
const modules={};
const Link=({children,...props})=>React.createElement('a',props,children);
const Icons=new Proxy({},{get:(_,key)=>key==='__esModule'?false:()=>null});
const stubs={
 'next/navigation':{useRouter:()=>({refresh(){}})},'next/link':Link,'lucide-react':Icons,
 '../../app/lead-detail.css':{},'./business-dialogs':{BusinessDialog:({children})=>children},'../lms/save-form':({children})=>children,
 '../lms/form-confirmation':{confirmSaved(){}},'../../app/admin/enquiries/crm-actions':{saveLeadDetails(){},archiveLead(){},createManualLead(){}},'../../app/admin/actions':{retryNotification(){}},
};
const mod={exports:modules};
new Function('require','module','exports',output)(name=>Object.hasOwn(stubs,name)?stubs[name]:require(name),mod,modules);
const {LeadEditor,AddLeadDialog}=mod.exports;
const long='a'.repeat(56)+'@example.invalid';
const lead={id:'42',name:'Test Lead',email:long,phone:'9876543210',course_slug:'physical-design',qualification:'B.Tech',source:'manual',priority:'normal',pipeline_stage:'payment_pending',status:'contacted',local_due:'2026-12-26T11:30',updated_at:'2026-12-20T00:00:00Z',archived_at:null,message:'',campaign:'',notification_state:null};
const courses=[{slug:'physical-design',title:'VLSI Physical Design'}];
const markup=(overrides={},backHref='/admin/enquiries')=>renderToStaticMarkup(React.createElement(LeadEditor,{lead:{...lead,...overrides},courses,notes:[],backHref}));
const names=(s,name)=>[...s.matchAll(new RegExp(' name="'+name+'"','g'))].length;
test('dedicated page groups editable contact and course fields, and highlights the actual admission stage',()=>{
 const html=markup();
 assert.match(html,/<h1>Test Lead<\/h1>/);
 assert.match(html,/Admission status<\/span><strong>Payment pending<\/strong>/);
 assert.match(html,/<h3>Contact details<\/h3>/);
 assert.match(html,/<h3>Course details<\/h3>/);
 assert.match(html,/Show full saved email<\/summary><p>/);
 for(const name of ['name','email','phone','course','qualification','source','stage','priority','due','note'])assert.equal(names(html,name),1,name);
 assert.match(html,new RegExp('mailto:'+long));
 assert.match(html,/tel:9876543210/);
 assert.match(html,/https:\/\/wa.me\/919876543210/);
 assert.match(html,/\/admin\/learning\?lead=42/);
});
test('enrolled lead keeps the existing email and course edit locks',()=>{
 const html=markup({status:'enrolled',pipeline_stage:'enrolled'});
 assert.match(html,/<input[^>]*type="email"[^>]*readonly=""/i);
 assert.match(html,/<input[^>]*type="hidden"[^>]*name="course"/);
 assert.doesNotMatch(html,/Enrol student<\/a>/);
});
test('archived lead stays read-only but keeps contact and course information visible',()=>{
 const html=markup({archived_at:'2026-12-20T00:00:00Z'});
 assert.match(html,/This lead is archived/);
 assert.match(html,/<dt>Email<\/dt><dd>/);
 assert.match(html,/<dt>Phone<\/dt><dd>9876543210/);
 assert.match(html,/<dt>Course<\/dt><dd>VLSI Physical Design/);
 assert.doesNotMatch(html,/Save changes|Enrol student<\/a>/);
});
test('the legacy editor and Add lead remain ungrouped',()=>{
 const html=markup({},'');
 const add=renderToStaticMarkup(React.createElement(AddLeadDialog,{courses}));
 for(const output of [html,add]){
  assert.doesNotMatch(output,/Show full saved email|sq-lead-admission-status|sq-lead-grouped-fields/);
  for(const name of ['name','email','course','priority','due','note'])assert.equal(names(output,name),1,name);
 }
});
