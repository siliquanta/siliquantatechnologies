'use client';
import {useRef,useState} from 'react';
import SaveForm from '../lms/save-form';
import {saveFeePlan} from '../../app/admin/learning/student/actions';
type Installment={amount:number;due:string};type Row={key:number;amount:string;due:string};
const rupees=(p:number|string|null|undefined)=>(Number(p||0)/100).toFixed(2);
export default function FeePlanEditor({batch,course,enrollment,fee}:{batch:string;course:string;enrollment:string;fee?:{amount_paise:string;base_paise:string|null;discount_paise:string;scholarship_paise:string;installments:Installment[]}}){
 const [schedule,setSchedule]=useState<Row[]>(()=> (fee?.installments||[]).map((r,i)=>({key:i,amount:rupees(r.amount),due:r.due})));
 const next=useRef(schedule.length);
 const update=(key:number,patch:Partial<Row>)=>setSchedule(v=>v.map(r=>r.key===key?{...r,...patch}:r));
 return <SaveForm action={saveFeePlan} label="Save fee plan"><input type="hidden" name="batch" value={batch}/><input type="hidden" name="course" value={course}/><input type="hidden" name="enrollment" value={enrollment}/><div className="business-form-grid"><label>Base course fee (INR)<input name="base" inputMode="decimal" required defaultValue={fee?rupees(fee.base_paise??fee.amount_paise):''}/></label><label>Discount (INR)<input name="discount" inputMode="decimal" required defaultValue={rupees(fee?.discount_paise)}/></label><label>Scholarship (INR)<input name="scholarship" inputMode="decimal" required defaultValue={rupees(fee?.scholarship_paise)}/></label></div><h3>Instalments</h3><p className="business-help">Optional schedule must total the net agreed fee. Payments are applied to earliest due instalments first. Access is managed independently.</p>{schedule.map(r=><div className="finance-installment" key={r.key}><label>Due date<input name="installmentDue" type="date" required value={r.due} onChange={e=>update(r.key,{due:e.target.value})}/></label><label>Amount (INR)<input name="installmentAmount" inputMode="decimal" required value={r.amount} onChange={e=>update(r.key,{amount:e.target.value})}/></label><button className="aw-secondary" type="button" onClick={()=>setSchedule(v=>v.filter(x=>x.key!==r.key))}>Remove</button></div>)}<button type="button" className="aw-secondary" disabled={schedule.length>=24} onClick={()=>{const key=next.current++;setSchedule(v=>[...v,{key,amount:'',due:''}])}}>+ Add instalment</button></SaveForm>
}
