// Only source pairs whose application writer and row trigger use the same record key.
// Do not infer pairings for legacy rows or ambiguous transactions.
export const auditCorrelationRules=[
 {code:'marketing.event.created',family:'event.create',primary:true},
 {code:'marketing_events.insert',family:'event.create',primary:false},
 {code:'marketing.event.updated',family:'event.update',primary:true},
 {code:'marketing_events.update',family:'event.update',primary:false},
 {code:'batch.create',family:'batch.create',primary:true},
 {code:'batch.created',family:'batch.create',primary:true},
 {code:'batches.insert',family:'batch.create',primary:false},
 {code:'batch.update',family:'batch.update',primary:true},
 {code:'batches.update',family:'batch.update',primary:false},
 {code:'blog.draft',family:'blog.save',primary:true},
 {code:'blog.published',family:'blog.save',primary:true},
 {code:'blog.archived',family:'blog.save',primary:true},
 {code:'blog_posts.insert',family:'blog.save',primary:false},
 {code:'blog_posts.update',family:'blog.save',primary:false},
 {code:'payment.recorded',family:'payment.create',primary:true},
 {code:'offline_payments.insert',family:'payment.create',primary:false},
 {code:'payment.voided',family:'payment.void',primary:true},
 {code:'offline_payments.update',family:'payment.void',primary:false},
 {code:'payment.refund.recorded',family:'payment.refund',primary:true},
 {code:'payment_refunds.insert',family:'payment.refund',primary:false}
] as const;
