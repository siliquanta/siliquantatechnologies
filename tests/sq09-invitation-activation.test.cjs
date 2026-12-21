const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const source=ts.transpileModule(readFileSync('src/lib/portal-invitations.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;

test('SQ-09: Clerk-only activation fails closed without valid config; no legacy provider fallback',async()=>{
 const boundary=new Date(Date.now()-60_000).toISOString();
 const env={VERCEL_ENV:'production',PORTAL_INVITATIONS_ENABLED:'1',PORTAL_INVITATION_NOT_BEFORE:boundary,
  RESEND_API_KEY:'unused-fixture',PORTAL_INVITATION_FROM:'unused@example.invalid',
  PORTAL_INVITATION_ORIGIN:'https://www.siliquantatechnologies.com',
  CLERK_SECRET_KEY:'sk_test_fixture',NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:'pk_test_fixture'};
 const ctx={exports:{},process:{env},URL,require(name){if(name==='server-only')return {};if(name==='./db')return {db(){assert.fail('No database access for disabled or scheduled delivery');}};assert.fail('No provider access: '+name);},fetch(){assert.fail('No legacy transport');}};
 vm.runInNewContext(source,ctx);
 const {deliverPortalInvitation:deliver,portalInvitationDeliveryHold:hold}=ctx.exports;
 assert.equal(await deliver('1'),'pending');
 env.PORTAL_CLERK_HOSTED_TEST='1';
 for(const value of [undefined,'bad','2025-02-30T00:00:00.000Z',new Date(Date.now()+3_600_000).toISOString()]){
  if(value===undefined)delete env.PORTAL_CLERK_INVITATION_NOT_BEFORE;else env.PORTAL_CLERK_INVITATION_NOT_BEFORE=value;
  assert.equal(await deliver('1'),'pending');
 }
 env.PORTAL_CLERK_INVITATION_NOT_BEFORE=boundary;
 assert.equal(await deliver('1','scheduled'),'pending');
 assert.match(hold('x@example.invalid',new Date(Date.parse(boundary)-1).toISOString()),/predates/);
 assert.equal(hold('x@example.invalid',boundary),null);
 env.NEXT_PUBLIC_DESIGN_PREVIEW='1';assert.equal(await deliver('1'),'pending');delete env.NEXT_PUBLIC_DESIGN_PREVIEW;
 env.VERCEL_ENV='preview';assert.equal(await deliver('1'),'pending');
});
