const assert=require('node:assert/strict');
const {test}=require('node:test');
const {auditDescription,auditRecord}=require('../src/lib/audit-display.ts');

test('semantic and table audit actions use the same readable activity groups',()=>{
 assert.equal(auditDescription('marketing.event.updated').label,'Session updated');
 assert.equal(auditDescription('marketing_events.update').activity.value,'events');
 assert.equal(auditDescription('blog.published').activity.value,'blogs');
 assert.equal(auditDescription('payment.refund.recorded').entity,'refund');
 assert.equal(auditDescription('auth.session.created').label,'Signed in');
 assert.equal(auditDescription('unmapped.operation').label,'Activity recorded');
});
test('record lookup keys are type-specific and invalid identifiers are not guessed',()=>{
 assert.deepEqual(auditRecord({action:'trainer.batch.assigned',target:'2:9'}).lookup,{type:'trainer',ref:'2'});
 assert.deepEqual(auditRecord({action:'payment.recorded',target:'2'}).lookup,{type:'payment',ref:'2'});
 assert.equal(auditRecord({action:'unknown.operation',target:'2'}).lookup,undefined);
 assert.equal(auditRecord({action:'marketing.event.created',target:'unchanged'}).lookup,undefined);
 assert.equal(auditRecord({action:'marketing_events.update',target:'2',after_value:{title:'Historical name'}}).display,'Historical name');
});
