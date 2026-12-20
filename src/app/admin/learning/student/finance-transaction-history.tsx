import type {ReactNode} from 'react';
import {Empty,Status} from '../../../../components/admin/ui';
import SaveForm from '../../../../components/lms/save-form';
import {money} from '../../../../lib/fee-format';
import {istDate} from '../../../../lib/lms-shared';
import type {FinanceTransaction} from '../../../../lib/finance-transactions';
import {voidPayment,recordRefund} from './actions';
import '../../../finance-transactions.css';

type PaymentDetails={id:string;amount_paise:string;refunded:string;voided_at:string|null;void_reason:string|null};

export function PaymentRecordDetails({payment:x,hidden}:{payment:PaymentDetails;hidden:ReactNode}){
 return <>{Number(x.refunded)>0&&<p>Refunds recorded: {money(x.refunded)}</p>}{x.voided_at?<p>{x.void_reason}</p>:<><SaveForm action={voidPayment} label="Void record" disabled={Number(x.refunded)>0}>{hidden}<input type="hidden" name="id" value={x.id}/><label>Correction reason<input name="reason" required minLength={5} maxLength={500}/></label></SaveForm><SaveForm action={recordRefund} label="Record offline refund" disabled={Number(x.refunded)>=Number(x.amount_paise)}>{hidden}<input type="hidden" name="payment" value={x.id}/><label>Refund amount (INR)<input name="amount" inputMode="decimal" required/></label><label>Unique refund reference<input name="reference" required maxLength={80}/></label><label>Refund date<input name="date" type="date" required/></label><label>Reason<textarea name="reason" required minLength={5} maxLength={500}/></label><label className="check"><input name="confirmed" type="checkbox" value="yes" required/> I confirm the refund was actually made offline.</label></SaveForm></>}</>;
}

const methods:Record<string,string>={cash:'Cash',bank_transfer:'Bank transfer',upi:'UPI (offline)',other:'Other'};
const columns=['Date','Reference','Type','Amount','Method','Recorded by','Details'];
function Cell({label,children}:{label:string;children:ReactNode}){
 return <td role="cell"><span className="sq-ledger-mobile-label" aria-hidden="true">{label}</span><div>{children}</div></td>;
}
export default function FinanceTransactionHistory({rows,hidden}:{rows:FinanceTransaction[];hidden:ReactNode}){
 if(!rows.length)return <Empty title="No payments or refunds" description="Recorded offline payments and refunds will appear here."/>;
 return <div className="sq-finance-ledger">
  <table role="table" className="sq-finance-ledger-table" aria-label="Payments and refunds">
   <thead role="rowgroup"><tr role="row">{columns.map(label=><th key={label} role="columnheader" scope="col">{label}</th>)}</tr></thead>
   <tbody role="rowgroup">{rows.map(r=><tr role="row" key={r.kind+'-'+r.id}>
    <Cell label="Date"><time dateTime={r.date}>{r.date}</time></Cell>
    <Cell label="Reference"><strong>{r.reference}</strong></Cell>
    <Cell label="Type">{r.kind==='refund'?'Refund':'Payment'}{r.kind==='payment'&&r.voidedAt&&<div><Status value="voided"/></div>}</Cell>
    <Cell label="Amount"><strong>{money(r.kind==='refund'?-Number(r.amountPaise):r.amountPaise)}</strong></Cell>
    <Cell label="Method">{r.method?(methods[r.method]||r.method):'Not recorded'}</Cell>
    <Cell label="Recorded by">{r.recordedBy||'Not recorded'}</Cell>
    <Cell label="Details">{r.kind==='refund'?<><span>Original receipt: {r.originalReceipt}</span>{r.reason&&<p>{r.reason}</p>}</>:r.voidedAt?<><span>Voided {istDate(r.voidedAt)} IST</span>{r.reason&&<p>{r.reason}</p>}</>:<details className="sq-finance-transaction-actions"><summary aria-label={'Manage payment '+r.reference}>Manage</summary><PaymentRecordDetails payment={{id:r.id,amount_paise:r.amountPaise,refunded:r.refundedPaise,voided_at:r.voidedAt,void_reason:r.reason}} hidden={hidden}/></details>}</Cell>
   </tr>)}</tbody>
  </table>
 </div>;
}
