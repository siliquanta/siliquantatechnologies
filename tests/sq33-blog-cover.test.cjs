const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const ts=require('typescript');
const sharp=require('sharp');
function load(path,imports={}){
 const code=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const exports={};
 new Function('require','exports',code)(name=>imports[name]??require(name),exports);
 return exports;
}
const policy=load('src/lib/blog-cover-policy.ts');
const {normalizeBlogCover}=load('src/lib/blog-cover-image.ts',{'./blog-cover-policy':policy});
const pixels=()=>sharp({create:{width:60,height:40,channels:3,background:'#234789'}});
test('all four allowed raster formats decode and are saved as static WebP',async()=>{
 for(const format of ['jpeg','png','webp','gif']){
  const source=await pixels().toFormat(format).toBuffer();
  const normalized=await normalizeBlogCover(new File([source],'ok.'+format,{type:'image/'+format}));
  const meta=await sharp(Buffer.from(normalized,'base64')).metadata();
  assert.equal(meta.format,'webp');
  assert.equal(meta.width,60);
  assert.equal(meta.height,40);
  assert.equal(meta.exif,undefined);
 }
});
test('non-image bytes, unsupported vector and oversize bodies are rejected',async()=>{
 for(const content of ['not an image','<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>','X'.repeat(policy.BLOG_COVER_MAX_BYTES+1)])
  await assert.rejects(normalizeBlogCover(new File([content],'false.png',{type:'image/png'})));
});
