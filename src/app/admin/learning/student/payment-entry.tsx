'use client';
import {useState,type ComponentProps} from 'react';
import FeePlanEditor from '../../../../components/admin/fee-plan-editor';
import PortalDialog from '../../../../components/lms/portal-dialog';
import SaveForm from '../../../../components/lms/save-form';
import {recordPayment} from './actions';

type PaymentScope={batch:string;course:string;enrollment:string;disabled:boolean};

export function OfflinePaymentForm({batch,course,enrollment,disabled,confirmation=true,onSaved}:PaymentScope&{confirmation?:boolean;onSaved?:(message:string)=>void}){
 return <SaveForm action={recordPayment} label="Record offline payment" disabled={disabled} confirmation={confirmation} onSaved={onSaved}>
  <input type="hidden" name="batch" value={batch}/>
  <input type="hidden" name="course" value={course}/>
  <input type="hidden" name="enrollment" value={enrollment}/>
  <label>Amount (INR)<input name="amount" inputMode="decimal" required/></label>
  <label>Unique receipt reference<input name="receipt" required maxLength={80} placeholder="SQ-0001"/></label>
  <label>Payment date<input name="date" type="date" required/></label>
  <label>Method<select name="method"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="upi">UPI (offline)</option><option value="other">Other</option></select></label>
 </SaveForm>;
}

export function FinancePaymentDialog({fee,...props}:PaymentScope&{fee?:ComponentProps<typeof FeePlanEditor>['fee']}){
 const [message,setMessage]=useState('');
 return <div className="sq-finance-payment-entry">
  <PortalDialog primary closeOnSave label="Record payment" title="Record payment" description="Record an offline payment or update this student’s fee agreement. These are separate actions." className="sq-finance-payment-dialog">
   <details className="sq-finance-agreement" open={props.disabled}>
    <summary>Fee agreement</summary>
    <p className="lms-note">Update the amount owed or the instalment schedule. Saving this section does not record a payment.</p>
    <FeePlanEditor batch={props.batch} course={props.course} enrollment={props.enrollment} fee={fee} confirmation={false} onSaved={setMessage}/>
   </details>
   <section aria-label="Offline payment" className="sq-finance-offline-payment">
    <h3>Offline payment</h3>
    <p className="lms-note">Record money already received. No online payment is initiated.</p>
    {props.disabled&&<p className="lms-note">Set a fee agreement before recording a payment.</p>}
    <OfflinePaymentForm {...props} confirmation={false} onSaved={setMessage}/>
   </section>
  </PortalDialog>
  <span role="status" className="sq-finance-payment-status">{message}</span>
 </div>;
}
