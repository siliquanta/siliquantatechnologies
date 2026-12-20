const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const {PGlite}=require('@electric-sql/pglite');
const source=fs.readFileSync('src/lib/finance-transactions.ts','utf8');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const moduleTest={exports:{}};
new Function('require','exports',js)(name=>{if(name==='server-only')return {};throw Error('Unexpected import: '+name)},moduleTest.exports);
const {readFinanceTransactions}=moduleTest.exports;
test('finance ledger merges payments and refunds in date order, preserves amounts and voids, and verifies attribution against the original audit',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(`CREATE SCHEMA siliquanta;
   CREATE TABLE siliquanta.offline_payments(id bigint,enrollment_id bigint,amount_paise bigint,receipt_no text,paid_on date,method text,recorded_by text,created_at timestamptz,voided_at timestamptz,void_reason text);
   CREATE TABLE siliquanta.payment_refunds(id bigint,payment_id bigint,amount_paise bigint,reference text,refunded_on date,reason text,recorded_by text,created_at timestamptz);
   CREATE TABLE siliquanta.audit(id bigint,actor text,action text,target text,created_at timestamptz,actor_name text);
   INSERT INTO siliquanta.offline_payments VALUES
    (40,30,25000,'RECEIPT-01','2026-01-01','cash','another-admin','2026-01-01 08:00+00',NULL,NULL),
    (41,30,45000,'VOIDED-01','2026-01-03','upi','unknown-admin','2026-01-03 08:00+00','2026-01-04 08:00+00','Entered twice'),
    (42,31,25000,'OTHER-LEAD','2026-01-04','cash','another-admin','2026-01-04 08:00+00',NULL,NULL);
   INSERT INTO siliquanta.payment_refunds VALUES
    (40,40,5000,'REFUND-01','2026-01-02','Refunded offline','viewer','2026-01-02 08:00+00'),
    (41,42,5000,'OTHER-REFUND','2026-01-05','Other enrolment','viewer','2026-01-05 08:00+00');
   INSERT INTO siliquanta.audit VALUES
    (1,'another-admin','payment.recorded','40','2026-01-01 08:00+00','  Finance Admin  '),
    (2,'another-admin','payment.refund.recorded','40','2026-01-01 08:00+00','Wrong action'),
    (3,'another-admin','payment.recorded','42','2026-01-01 08:00+00','Wrong payment'),
    (4,'another-admin','payment.recorded','40','2026-01-01 08:00:01+00','Wrong date');`);
  const query=async(parts,...values)=> (await pg.query(parts.map((p,i)=>i?'$'+i+p:p).join(''),values)).rows;
  const rows=await readFinanceTransactions(query,'30','viewer');
  assert.deepEqual(rows.map(x=>[x.kind,x.reference,x.amountPaise,x.recordedBy]),[['payment','VOIDED-01','45000',null],['refund','REFUND-01','5000','You'],['payment','RECEIPT-01','25000','Finance Admin']]);
  assert.equal(rows[0].reason,'Entered twice');
  assert.ok(rows[0].voidedAt);
  assert.equal(rows[1].method,null);
  assert.equal(rows[1].originalReceipt,'RECEIPT-01');
  assert.equal(rows[2].refundedPaise,'5000');
  assert.equal(rows[2].method,'cash');
  assert.deepEqual(await readFinanceTransactions(query,'99','viewer'),[]);
 }finally{await pg.close()}
});
