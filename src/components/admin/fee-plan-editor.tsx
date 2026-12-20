'use client';
import {useRef,useState} from 'react';
import SaveForm from '../lms/save-form';
import {saveFeePlan} from '../../app/admin/learning/student/actions';
type Installment={amount:number;due:string};type Row={key:number;amount:string;due:string};
const rupees=(p:number|string|null|undefined)=>(Number(p||0)/100).toFixed(2);
const parseVal=(v:string)=>{const n=Number(v);return Number.isFinite(n)&&n>=0?Math.round(n*100):0};
const fmt=(paise:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(paise/100);
export default function FeePlanEditor({batch,course,enrollment,fee,confirmation=true,onSaved}:{batch:string;course:string;enrollment:string;fee?:{amount_paise:string;base_paise:string|null;discount_paise:string;scholarship_paise:string;installments:Installment[]};confirmation?:boolean;onSaved?:(message:string)=>void}){
 const [base,setBase]=useState(fee?rupees(fee.base_paise??fee.amount_paise):'');
 const [discount,setDiscount]=useState(rupees(fee?.discount_paise));
 const [scholarship,setScholarship]=useState(rupees(fee?.scholarship_paise));
 const [schedule,setSchedule]=useState<Row[]>(()=>(fee?.installments||[]).map((r,i)=>({key:i,amount:rupees(r.amount),due:r.due})));
 const next=useRef(schedule.length);
 const update=(key:number,patch:Partial<Row>)=>setSchedule(v=>v.map(r=>r.key===key?{...r,...patch}:r));
 const netPaise=parseVal(base)-parseVal(discount)-parseVal(scholarship);
 const plannedPaise=schedule.reduce((sum,r)=>sum+parseVal(r.amount),0);
 const diff=netPaise-plannedPaise;
 return <SaveForm action={saveFeePlan} label="Save fee plan" confirmation={confirmation} onSaved={onSaved}><input type="hidden" name="batch" value={batch}/><input type="hidden" name="course" value={course}/><input type="hidden" name="enrollment" value={enrollment}/><div className="business-form-grid"><label>Base course fee (INR)<input name="base" inputMode="decimal" required value={base} onChange={e=>setBase(e.target.value)}/></label><label>Discount (INR)<input name="discount" inputMode="decimal" required value={discount} onChange={e=>setDiscount(e.target.value)}/></label><label>Scholarship (INR)<input name="scholarship" inputMode="decimal" required value={scholarship} onChange={e=>setScholarship(e.target.value)}/></label></div><div className="sq-fee-live"><span>Net agreed fee: <strong>{netPaise<0?'Invalid':fmt(netPaise)}</strong></span>{schedule.length>0&&<span>Instalments total: <strong>{fmt(plannedPaise)}</strong> · <span className={diff===0?'is-ok':'is-warn'}>{diff===0?'Matches net fee':diff>0?fmt(diff)+' unallocated':fmt(Math.abs(diff))+' over net fee'}</span></span>}</div><h3>Instalments</h3><p className="business-help">Optional schedule must total the net agreed fee. Payments are applied to earliest due instalments first. Access is managed independently.</p>{schedule.map(r=><div className="finance-installment" key={r.key}><label>Due date<input name="installmentDue" type="date" required value={r.due} onChange={e=>update(r.key,{due:e.target.value})}/></label><label>Amount (INR)<input name="installmentAmount" inputMode="decimal" required value={r.amount} onChange={e=>update(r.key,{amount:e.target.value})}/></label><button className="aw-secondary" type="button" onClick={()=>setSchedule(v=>v.filter(x=>x.key!==r.key))}>Remove</button></div>)}<button type="button" className="aw-secondary" disabled={schedule.length>=24} onClick={()=>{const key=next.current++;setSchedule(v=>[...v,{key,amount:'',due:''}])}}>+ Add instalment</button></SaveForm>
}
