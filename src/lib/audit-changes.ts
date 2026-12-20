const fields={
 title:'Title',kind:'Session type',course_slug:'Course',starts_at:'Start time',capacity:'Student capacity',
 published:'Published',active:'Active',status:'Status',lifecycle:'Lifecycle',state:'State',
 results_released:'Results released',priority:'Priority',follow_up_at:'Follow-up time',
 duration_minutes:'Duration (minutes)',due_at:'Due time',opens_at:'Opening time',closes_at:'Closing time',
 score:'Score',max_score:'Maximum score',amount_paise:'Amount',paid_on:'Payment date',method:'Payment method',
 voided_at:'Voided at',revoked_at:'Revoked at',cancelled_at:'Cancelled at',position:'Position',
} as const;
type Field=keyof typeof fields;
const clockFields=new Set<Field>(['starts_at','follow_up_at','due_at','opens_at','closes_at','voided_at','revoked_at','cancelled_at']);
const fmtTime=new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
const fmtMoney=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const captions:Record<string,string>={demo:'Demo class',webinar:'Webinar',upi:'UPI',neft:'NEFT',imps:'IMPS'};
const snapshot=(value:unknown):Record<string,unknown>|null=>
 value!==null&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:null;

export function auditSafeText(value:string){
 return value.replace(/\b(?:https?:\/\/|www\.)\S+/gi,'[link hidden]').replace(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi,'[email hidden]').slice(0,180);
}

function print(field:Field,value:unknown){
 if(value===null||value==='')return 'Not set';
 if(field==='title')return typeof value==='string'?auditSafeText(value):'Value hidden';
 if(clockFields.has(field)){
  const iso=typeof value==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value)?Date.parse(value):NaN;
  return Number.isFinite(iso)?fmtTime.format(iso)+' IST':'Value hidden';
 }
 if(field==='paid_on')return typeof value==='string'&&/^\d{4}-\d\d-\d\d$/.test(value)?value:'Value hidden';
 if(field==='amount_paise'){
  return typeof value==='number'&&Number.isSafeInteger(value)?fmtMoney.format(value/100):'Value hidden';
 }
 if(typeof value==='boolean')return value?'Yes':'No';
 if(typeof value==='number'&&Number.isFinite(value))return String(value);
 if(typeof value==='string'&&/^[a-z0-9]+(?:[-_][a-z0-9]+)*$/i.test(value)&&value.length<=100){
  if(field==='course_slug')return value.split('-').map(word=>word[0].toUpperCase()+word.slice(1)).join(' ');
  if(Object.hasOwn(captions,value))return captions[value];
  const label=value.replaceAll(/[_-]/g,' ');
  return label[0].toUpperCase()+label.slice(1);
 }
 return 'Value hidden';
}

export function summarizeAuditChanges(action:string,before:unknown,after:unknown){
 const previous=snapshot(before),updated=snapshot(after);
 const mode=/(?:^|\.)(?:insert|created)$/.test(action)?'created':/(?:^|\.)(?:delete|deleted)$/.test(action)?'deleted':'comparison';
 const rows=(Object.keys(fields) as Field[]).flatMap(field=>{
  const hasBefore=previous!==null&&Object.hasOwn(previous,field),hasAfter=updated!==null&&Object.hasOwn(updated,field);
  if(hasBefore&&hasAfter){
   if(Object.is(previous[field],updated[field]))return [];
   return [{label:fields[field],before:print(field,previous[field]),after:print(field,updated[field])}];
  }
  if(mode==='created'&&hasAfter)return [{label:fields[field],before:'Not applicable',after:print(field,updated[field])}];
  if(mode==='deleted'&&hasBefore)return [{label:fields[field],before:print(field,previous[field]),after:'Not applicable'}];
  return [];
 });
 const incomplete=mode==='comparison'&&(!previous||!updated||(Object.keys(fields) as Field[]).some(field=>
  Object.hasOwn(previous,field)!==Object.hasOwn(updated,field)));
 return {rows,incomplete,descriptionChanged:action==='marketing.event.updated'&&updated?.description_changed===true};
}
