const assert=require('node:assert/strict');
const {test}=require('node:test');
const {blogSlugCandidates}=require('../src/lib/blog-slug.ts');
const spare='a1b2c3d4';
test('generates a readable base and numbered alternatives',()=>{
 const choices=blogSlugCandidates('  Café: VLSI & Layout  ',spare);
 assert.deepEqual(choices.slice(0,3),['cafe-vlsi-layout','cafe-vlsi-layout-2','cafe-vlsi-layout-3']);
 assert.equal(new Set(choices).size,choices.length);
});
test('URL candidates stay valid and within 120 characters',()=>{
 for(const title of ['తెలుగు','!!!','length-'.repeat(30)])for(const candidate of blogSlugCandidates(title,spare)){
  assert.ok(candidate.length<=120);
  assert.match(candidate,/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
 }
 assert.equal(blogSlugCandidates('తెలుగు',spare)[0],'article');
});
