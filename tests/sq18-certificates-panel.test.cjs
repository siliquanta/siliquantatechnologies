const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const {PGlite}=require('@electric-sql/pglite');
const jsx=(type,props)=>({type,props});
function load(path,imports){
 const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const mod={exports:{}};
 new Function('require','exports','module',code)(name=>name==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:name.endsWith('.css')?{}:imports[name],mod.exports,mod);
 return mod.exports;
}
const flatten=(x)=>Array.isArray(x)?x.flatMap(flatten):x&&typeof x==='object'?[x,...flatten(x.props?.children)]:[x];
const issueCertificate=()=>{},revokeCertificate=()=>{};
const {default:Panel}=load('src/app/admin/learning/student/certificates-panel.tsx',{
 'next/link':'Link','lucide-react':{Award:'Award',CheckCircle2:'CheckCircle'},
 '../../../../components/admin/ui':{Status:'Status'},'../../../../components/lms/portal-dialog':'PortalDialog',
 '../../../../components/lms/save-form':'SaveForm','../../../../lib/lms-shared':{istDate:String},'./actions':{issueCertificate,revokeCertificate}
});
const sample={student:{name:'Dummy Learner',email:'student@example.invalid',status:'active'},courseTitle:'Dummy Course',batchTitle:'Dummy Batch',scope:{batch:'20',course:'physical-design',enrollment:'30'},completion:{resources:2,completedResources:1,assignments:1,submitted:1,graded:1,assessments:1,attempted:0,attendance:2,present:1},certificates:[]};
const issued={id:'9',verification_code:'12345678-1234-4321-8765-123456789abc',student_name:'Dummy Learner',course_title:'Original Course',issued_at:'2026-01-01',revoked_at:null,revocation_reason:null};
const view=(extra={})=>flatten(Panel({...sample,...extra}));
test('unissued certificate requires explicit completion confirmation and uses existing issue action',()=>{
 const nodes=view();
 assert.ok(nodes.includes('Not issued'));
 const [dialog]=nodes.filter(n=>n?.type==='PortalDialog');
 assert.equal(dialog.props.label,'Issue certificate');
 const form=nodes.find(n=>n?.type==='SaveForm');
 assert.equal(form.props.action,issueCertificate);
 const checkbox=nodes.find(n=>n?.props?.name==='confirmed');
 assert.deepEqual(checkbox.props,{type:'checkbox',name:'confirmed',value:'yes',required:true});
 assert.ok(nodes.includes('1 / 2'));
 const noName=view({student:{...sample.student,name:''}});
 assert.ok(noName.includes('Name not recorded'));
 assert.equal(noName.find(n=>n?.props?.name==='name').props.defaultValue,'');
});
test('issued, revoked and inactive states expose only existing permitted actions',()=>{
 let nodes=view({certificates:[issued]});
 assert.ok(nodes.includes('Issued'));
 assert.ok(nodes.includes('Original Course'));
 assert.equal(nodes.filter(n=>n?.type==='PortalDialog').length,0);
 assert.equal(nodes.find(n=>n?.type==='SaveForm').props.action,revokeCertificate);
 assert.equal(nodes.find(n=>n?.type==='Link').props.href,'/verify-certificate?code='+issued.verification_code);
 nodes=view({certificates:[{...issued,revoked_at:'2026-01-03',revocation_reason:'Dummy correction'}]});
 assert.ok(nodes.includes('Revoked · no valid certificate'));
 assert.equal(nodes.find(n=>n?.type==='PortalDialog').props.label,'Issue replacement');
 assert.ok(nodes.includes('Dummy correction'));
 assert.equal(view({student:{...sample.student,status:'suspended'}}).filter(n=>n?.type==='PortalDialog').length,0);
});
test('completion snapshot uses only published, enrolment-scoped activity and reports no grades',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(`CREATE SCHEMA siliquanta;
   CREATE TABLE siliquanta.enrollments(id bigint,batch_id bigint,course_slug text);
   CREATE TABLE siliquanta.learning_items(id bigint,batch_id bigint,kind text,published boolean,cancelled_at timestamptz);
   CREATE TABLE siliquanta.learning_progress(enrollment_id bigint,item_id bigint);
   CREATE TABLE siliquanta.assignments(id bigint,batch_id bigint,published boolean);
   CREATE TABLE siliquanta.assignment_submissions(enrollment_id bigint,batch_id bigint,assignment_id bigint,score int);
   CREATE TABLE siliquanta.assessments(id bigint,batch_id bigint,published boolean);
   CREATE TABLE siliquanta.assessment_attempts(enrollment_id bigint,batch_id bigint,assessment_id bigint);
   CREATE TABLE siliquanta.attendance(enrollment_id bigint,batch_id bigint,class_id bigint,status text);
   INSERT INTO siliquanta.enrollments VALUES(30,20,'physical-design');
   INSERT INTO siliquanta.learning_items VALUES(1,20,'materials',true,NULL),(2,20,'labs',false,NULL),(3,21,'materials',true,NULL),(4,20,'classes',true,NULL),(5,20,'classes',true,now()),(6,20,'classes',true,NULL);
   INSERT INTO siliquanta.learning_progress VALUES(30,1),(30,2),(30,3),(31,1);
   INSERT INTO siliquanta.assignments VALUES(1,20,true),(2,20,false),(3,21,true),(4,20,true);
   INSERT INTO siliquanta.assignment_submissions VALUES(30,20,1,80),(30,20,2,99),(30,21,3,20),(30,20,4,NULL);
   INSERT INTO siliquanta.assessments VALUES(1,20,true),(2,20,false);
   INSERT INTO siliquanta.assessment_attempts VALUES(30,20,1),(30,20,2),(31,20,1);
   INSERT INTO siliquanta.attendance VALUES(30,20,4,'present'),(30,20,5,'absent'),(30,20,6,'excused'),(31,20,4,'absent');`);
  const sql=async(parts,...v)=>(await pg.query(parts.map((p,i)=>i?'$'+i+p:p).join(''),v)).rows;
  const {readCertificateCompletion}=load('src/lib/certificate-completion.ts',{'server-only':{}});
  assert.deepEqual(await readCertificateCompletion(sql,{enrollment:'30',batch:'20',course:'physical-design'}),{resources:1,completedResources:1,assignments:2,submitted:2,graded:1,assessments:1,attempted:1,attendance:1,present:1});
 }finally{await pg.close()}
});
