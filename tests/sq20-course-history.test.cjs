const assert=require('node:assert/strict');
const {test}=require('node:test');
const {wasImmediatelyAtCourseList:valid}=require('../src/lib/course-history.ts');
test('the list can only be restored from the exact previous same-origin course list',()=>{
 const root='https://www.siliquantatechnologies.com',url=root+'/admin/catalog';
 for(const p of [url,url+'?view=courses'])assert.equal(valid(p,root),true);
 for(const p of [undefined,'not a url',url+'?view=website',url+'?view=courses&course=physical-design',url+'?view=courses&view=website',url+'#other',root+'/admin/learning','https://example.invalid/admin/catalog?view=courses'])assert.equal(valid(p,root),false);
});
