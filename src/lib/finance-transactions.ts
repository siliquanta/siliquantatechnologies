import 'server-only';
import type {db} from './db';

type Common={id:string;date:string;reference:string;amountPaise:string;recordedBy:string|null;reason:string|null};
export type PaymentTransaction=Common&{kind:'payment';method:string;voidedAt:string|null;refundedPaise:string};
export type RefundTransaction=Common&{kind:'refund';method:null;originalReceipt:string};
export type FinanceTransaction=PaymentTransaction|RefundTransaction;

export async function readFinanceTransactions(sql:ReturnType<typeof db>,enrollment:string,viewer:string){
 const rows=await sql`WITH payments AS (
  SELECT p.* FROM siliquanta.offline_payments p WHERE p.enrollment_id=${enrollment}::bigint
 ), refunds AS (
  SELECT r.*,p.receipt_no AS original_receipt FROM siliquanta.payment_refunds r JOIN payments p ON p.id=r.payment_id
 ), refunded AS (
  SELECT payment_id,sum(amount_paise) AS amount_paise FROM refunds GROUP BY payment_id
 ), transactions AS (
  SELECT p.id,'payment'::text AS kind,p.paid_on AS occurred_on,p.receipt_no AS reference,p.amount_paise,p.method,p.recorded_by,p.created_at,
   p.voided_at,p.void_reason AS reason,coalesce(r.amount_paise,0)::text AS refunded_paise,NULL::text AS original_receipt,'payment.recorded'::text AS audit_action
  FROM payments p LEFT JOIN refunded r ON r.payment_id=p.id
  UNION ALL
  SELECT r.id,'refund',r.refunded_on,r.reference,r.amount_paise,NULL,r.recorded_by,r.created_at,NULL,r.reason,NULL,r.original_receipt,'payment.refund.recorded'
  FROM refunds r
 )
 SELECT t.id::text,t.kind,t.occurred_on::text AS date,t.reference,t.amount_paise::text AS "amountPaise",t.method,t.voided_at::text AS "voidedAt",
  t.reason,t.refunded_paise AS "refundedPaise",t.original_receipt AS "originalReceipt",
  CASE WHEN t.recorded_by=${viewer} THEN 'You' ELSE audit.actor_name END AS "recordedBy"
 FROM transactions t LEFT JOIN LATERAL (
  SELECT btrim(a.actor_name) AS actor_name FROM siliquanta.audit a
  WHERE a.actor=t.recorded_by AND a.created_at=t.created_at AND a.action=t.audit_action AND a.target=t.id::text
  AND nullif(btrim(a.actor_name),'') IS NOT NULL
  ORDER BY a.id DESC LIMIT 1
 ) audit ON true
 ORDER BY t.occurred_on DESC,t.created_at DESC,t.kind ASC,t.id DESC`;
 return rows as FinanceTransaction[];
}
