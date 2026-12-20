const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const jsx=(type,props)=>({type,props});
function load(path,imports={}){
 const s=fs.readFileSync(path,'utf8');
 const js=ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const mod={exports:{}};
 new Function('require','exports',js)(name=>name==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:name.endsWith('.css')?{}:imports[name],mod.exports);
 return mod.exports;
}
const model=load('src/lib/trainer-directory-search.ts');
const data=[{id:'1',display_name:'Asha Rao',email:'asha.qa@example.invalid'},{id:'2',display_name:'Vikram Sen',email:'vikram.vlsi@example.invalid'},{id:'3',display_name:'',email:'trainer@example.invalid'}];
const ids=x=>x.map(o=>o.id);
test('search matches name or email case-insensitively without creating new matches',()=>{
 assert.deepEqual(ids(model.filterTrainers(data,'  RAO asha  ')),['1']);
 assert.deepEqual(ids(model.filterTrainers(data,'VLSI@EXAMPLE')),['2']);
 assert.deepEqual(ids(model.filterTrainers(data,'  ')),['1','2','3']);
 assert.deepEqual(ids(model.filterTrainers(data,'trainer@')),['3']);
 assert.deepEqual(model.filterTrainers(data,'unknown@example.invalid'),[]);
 assert.deepEqual(model.filterTrainers([],'Rao'),[]);
});
test('keyboard indexes stay within the currently visible options',()=>{
 assert.equal(model.nextTrainerOption(-1,0,1),-1);
 assert.equal(model.nextTrainerOption(-1,3,1),0);
 assert.equal(model.nextTrainerOption(-1,3,-1),2);
 assert.equal(model.nextTrainerOption(2,3,1),2);
 assert.equal(model.nextTrainerOption(0,3,-1),0);
 assert.equal(model.nextTrainerOption(0,3,1),1);
});
const walk=(node,match)=>Array.isArray(node)?node.flatMap(n=>walk(n,match)):node&&typeof node==='object'?[...(match(node)?[node]:[]),...walk(node.props?.children,match)]:[];
test('the UI keeps typed text out of the submitted email field',()=>{
 const {default:Combobox}=load('src/components/admin/trainer-combobox.tsx',{
  react:{useEffect(){},useId:()=> 'fixture',useRef:value=>({current:value}),useState:value=>[value,()=>{}]},
  'lucide-react':{ChevronDown:'Icon'},'../../lib/trainer-directory-search':model,
 });
 for(const email of ['',data[0].email,'not-eligible@example.invalid']){
  const view=Combobox({trainers:data,email,onSelect(){}});
  const [input]=walk(view,x=>x.props?.role==='combobox');
  const [hidden]=walk(view,x=>x.props?.name==='email');
  assert.equal(input.props.name,undefined);
  assert.equal(input.props['aria-controls'],'fixture-options');
  assert.equal(input.props['aria-expanded'],false);
  assert.equal(hidden.props.value,email===data[0].email?data[0].email:'');
 }
});
