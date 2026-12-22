import {inspectRows,type Row} from './import';
import {validateManualCheckpoint,type ManualProgress} from './manual';
import type {Contact} from './model';

export type Batch={id:string;label:string;at:string;total:number;valid:number;invalid:number;duplicates:number;accepted:number;originalFilename?:string;paused?:boolean};
export type BatchContact=Contact&{batchId:string};
export type BatchSession={version:2;demo:boolean;revision:number;contacts:BatchContact[];batches:Batch[];progress:Record<string,ManualProgress>;body:string};
export const MAX_SAVED_CONTACTS=100000;
export const defaultBody='Hello {{name}}, this is SiliQuanta Technologies. Explore our online VLSI training programmes in Physical Design, Design Verification and Analog & Custom IC Layout Design.\n\nWebsite: {{website}}\nFor course enquiries: {{enquiry}}';
export function emptySession(demo:boolean):BatchSession{return {version:2,demo,revision:0,contacts:[],batches:[],progress:{},body:defaultBody}}
export function contactsInBatch(session:BatchSession,batchId:string){return batchId?session.contacts.filter(c=>c.batchId===batchId):[]}
export function appendBatch(session:BatchSession,rows:Row[],label:string,id:string,at:string){
 if(rows.length<1||rows.length>10000)throw Error('Import 1–10,000 records at a time.');
 if(!id||session.batches.some(b=>b.id===id)||!Number.isFinite(Date.parse(at)))throw Error('Invalid upload batch.');
 const out=inspectRows(rows,new Set(session.contacts.map(c=>c.phone)));
 if(session.contacts.length+out.accepted.length>MAX_SAVED_CONTACTS)throw Error('Local contact storage limit reached. No contacts were removed.');
 const batch:Batch={id,label:label.trim().slice(0,240)||'Audience upload',originalFilename:label.split(' · ')[0].trim().slice(0,240),paused:false,at,total:out.total,valid:out.valid,invalid:out.invalid,duplicates:out.duplicates,accepted:out.accepted.length};
 const added:BatchContact[]=out.accepted.map(r=>({...r,batchId:id,consent:null,optOut:null,lastInbound:null,status:'new',remindAt:null}));
 if(!added.length)return {session,batch,out};
 return {session:{...session,contacts:[...session.contacts,...added],batches:[...session.batches,batch]},batch,out};
}
export function restoreLegacy(raw:unknown,demo:boolean,id:string,at:string):BatchSession{
 const x=validateManualCheckpoint(raw,demo),batch:Batch={id,label:'Recovered earlier contacts',at,total:x.contacts.length,valid:x.contacts.length,invalid:0,duplicates:0,accepted:x.contacts.length};
 return {...emptySession(demo),contacts:x.contacts.map(c=>({...c,batchId:id})),batches:x.contacts.length?[batch]:[],progress:x.progress,body:x.body};
}
export function validateBatchSession(raw:unknown,demo:boolean):BatchSession{
 if(!raw||typeof raw!=='object')throw Error('Invalid saved audience.');
 const x=raw as BatchSession;
 if(x.version!==2||x.demo!==demo||!Number.isSafeInteger(x.revision)||x.revision<0||!Array.isArray(x.batches)||!Array.isArray(x.contacts)||x.contacts.length>MAX_SAVED_CONTACTS)throw Error('Invalid saved audience or mode.');
 const legacy=validateManualCheckpoint({version:1,demo,contacts:x.contacts,progress:x.progress,body:x.body},demo);
 const ids=new Set<string>(),counts=new Map<string,number>();
 const batches=x.batches.map(b=>{
   if(!b||b.paused!==undefined&&typeof b.paused!=='boolean'||b.originalFilename!==undefined&&(typeof b.originalFilename!=='string'||b.originalFilename.length>240)||typeof b.id!=='string'||!b.id||ids.has(b.id)||typeof b.label!=='string'||b.label.length>240||typeof b.at!=='string'||!Number.isFinite(Date.parse(b.at))||![b.total,b.valid,b.invalid,b.duplicates,b.accepted].every(n=>Number.isSafeInteger(n)&&n>=0)||b.total!==b.valid+b.invalid||b.valid!==b.duplicates+b.accepted)throw Error('Invalid saved upload.');
   ids.add(b.id);return {...b};
 });
 const contacts=legacy.contacts.map((c,i)=>{const batchId=x.contacts[i].batchId;if(!ids.has(batchId))throw Error('Missing saved upload.');counts.set(batchId,(counts.get(batchId)??0)+1);return {...c,batchId}});
 if(batches.some(b=>(counts.get(b.id)??0)!==b.accepted))throw Error('Saved audience count mismatch.');
 return {...x,batches,contacts,progress:legacy.progress,body:legacy.body};
}
