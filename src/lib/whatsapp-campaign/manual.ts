import {normalizePhone,parseRows,inspectRows,type Row} from './import';
import {eligible,website,enquiry,type Contact} from './model';
export type ManualStatus='pending'|'opened'|'sent'|'skipped'|'opted-out';
export type ManualProgress={status:ManualStatus;at:string|null;sentAt?:string|null};
export function manualMessage(body:string,contact:Pick<Contact,'name'>){
 const msg=body.trim().replaceAll('{{name}}',()=>contact.name.trim()||'Student').replaceAll('{{website}}',()=>website).replaceAll('{{enquiry}}',()=>enquiry);
 return msg+'\n\nReply STOP if you no longer want WhatsApp updates from SiliQuanta Technologies.';
}
export function manualLink(contact:Contact,body:string){
 if(!eligible(contact))throw Error('Documented WhatsApp opt-in required; opted-out contacts cannot be contacted.');
 const phone=normalizePhone(contact.phone);
 if(!phone||!body.trim()||body.length>3500||body.includes('\0'))throw Error('Enter one valid mobile number and a short message.');
 const text=manualMessage(body,contact);
 const url=new URL('https://wa.me/'+phone.slice(1));url.searchParams.set('text',text);
 return url.href;
}
export function manualTransition(current:ManualProgress,to:ManualStatus,confirmed:boolean,consented:boolean,now=new Date().toISOString()):ManualProgress{
 if(to==='opted-out'){return {...current,status:to,at:now}}
 if(!consented)throw Error('Consent missing or withdrawn.');
 if(to==='opened'&&['pending','opened'].includes(current.status))return {...current,status:to,at:now};
 if(to==='sent'&&current.status==='opened'&&confirmed===true)return {status:to,at:now,sentAt:now};
 if(to==='skipped'&&['pending','opened'].includes(current.status))return {...current,status:to,at:now};
 throw Error('Invalid status transition. Open the chat first and explicitly confirm that you pressed Send.');
}
// Queue navigation is local only. Preparing the next contact never opens a chat.
export function pendingManualContacts(contacts:Contact[],progress:Record<string,ManualProgress>){
 return contacts.filter(c=>eligible(c)&&['pending','opened'].includes(progress[c.phone]?.status??'pending'));
}
export function currentManualContact(contacts:Contact[],progress:Record<string,ManualProgress>,preferred=''){
 const pending=pendingManualContacts(contacts,progress);
 return pending.find(c=>c.phone===preferred)??pending.find(c=>progress[c.phone]?.status==='opened')??pending[0];
}
export function lastManualResult(contacts:Contact[],progress:Record<string,ManualProgress>){
 let latest:{contact:Contact;result:ManualProgress}|undefined;
 for(const contact of contacts){
   const result=progress[contact.phone];
   if(result?.at&&['sent','skipped','opted-out'].includes(result.status)&&(!latest||Date.parse(result.at)>=Date.parse(latest.result.at!)))latest={contact,result};
 }
 return latest;
}
export function validateManualCheckpoint(raw:unknown,demo:boolean){
 if(!raw||typeof raw!=='object')throw Error('Invalid progress file.');
 const x=raw as {version?:unknown;demo?:unknown;contacts?:unknown;progress?:unknown;body?:unknown};
 if(x.version!==1||x.demo!==demo||!Array.isArray(x.contacts)||x.contacts.length>100000||typeof x.body!=='string'||x.body.length>3500||!x.progress||typeof x.progress!=='object'||Array.isArray(x.progress))throw Error('Incorrect progress file or mode.');
 const contacts:Contact[]=x.contacts.map(u=>{
 if(!u||typeof u!=='object')throw Error('Invalid contact.');
 const r=parseRows([Object.fromEntries(['phone','name','college','branch','year'].map(f=>[f,u[f]]))])[0],phone=normalizePhone(r.phone);
 if(!phone||phone!==r.phone)throw Error('Invalid stored mobile.');
 const validDate=(v:unknown):v is string=>typeof v==='string'&&Number.isFinite(Date.parse(v));
 const consent=u.consent===null?null:u.consent&&validDate(u.consent.at)&&typeof u.consent.source==='string'&&u.consent.source.length>=3&&u.consent.source.length<=200?{at:u.consent.at,source:u.consent.source}:undefined;
 if(consent===undefined||u.optOut!==null&&!validDate(u.optOut))throw Error('Invalid stored consent or opt-out.');
 return {...r,consent,optOut:u.optOut,lastInbound:null,status:'new',remindAt:null};
 });
 const numbers=new Set(contacts.map(c=>c.phone));if(numbers.size!==contacts.length)throw Error('Duplicate stored contacts.');
 const progress:Record<string,ManualProgress>={};for(const [phone,p] of Object.entries(x.progress)){
 if(!numbers.has(phone)||!p||typeof p!=='object'||!['pending','opened','sent','skipped','opted-out'].includes(p.status)||p.at!==null&&(typeof p.at!=='string'||!Number.isFinite(Date.parse(p.at)))||p.sentAt!=null&&(typeof p.sentAt!=='string'||!Number.isFinite(Date.parse(p.sentAt))))throw Error('Invalid stored progress.');
 if(p.status==='sent'&&!p.sentAt||p.sentAt&&!['sent','opted-out'].includes(p.status))throw Error('Invalid sent confirmation.');
 progress[phone]={status:p.status,at:p.at,sentAt:p.sentAt??null};
 }
 // Suppression wins on restore even for old progress.
 for(const c of contacts)if(progress[c.phone]?.status==='opted-out')c.optOut??=progress[c.phone].at??new Date().toISOString();
 return {contacts,progress,body:x.body};
}

// A chat opening consumes one navigation step, not a send confirmation.
// Explicit retry can revisit an opened contact; normal navigation never does.
export function nextManualContact(contacts:Contact[],progress:Record<string,ManualProgress>,retryPhone=''){
 const retry=contacts.find(c=>c.phone===retryPhone&&eligible(c)&&['pending','opened'].includes(progress[c.phone]?.status??'pending'));
 return retry??contacts.find(c=>eligible(c)&&(progress[c.phone]?.status??'pending')==='pending');
}
export function lastManualActivity(contacts:Contact[],progress:Record<string,ManualProgress>){
 let latest:{contact:Contact;result:ManualProgress}|undefined;
 for(const contact of contacts){const result=progress[contact.phone];if(result?.at&&result.status!=='pending'&&(!latest||Date.parse(result.at)>=Date.parse(latest.result.at!)))latest={contact,result}}
 return latest;
}
