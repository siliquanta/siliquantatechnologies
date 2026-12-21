import {inspectRows,parseRows,normalizePhone,type Row} from './import';
export type Consent={at:string;source:string};
export type Contact=Row&{consent:Consent|null;optOut:string|null;lastInbound:string|null;status:'new'|'interested'|'follow-up'|'closed';remindAt:string|null};
export type Media={kind:'image'|'document'|'video';mime:string;name:string;data:string};
export type Template={id:string;name:string;language:string;category:'marketing'|'utility';body:string;header:Media['kind']|'none';parameters:('name'|'website'|'enquiry')[]};
export type Campaign={id:string;name:string;body:string;template:string;media:Media|null;state:'draft'|'queued'|'paused'|'stopped'|'complete';due:string|null;created:string;recipients:string[];approvedAt:string|null};
export type Queue={id:string;campaign:string;phone:string;state:'pending'|'sending'|'accepted'|'sent'|'delivered'|'read'|'failed'|'review'|'skipped';attempts:number;providerId:string|null;reason:string|null;due:string;claimedAt:string|null;billable:boolean|null;category:string|null;replyBody?:string;attemptHistory?:string[]};
export type Message={id:string;phone:string;direction:'in'|'out';body:string;at:string;unread:boolean;simulation:boolean};
export type Rule={id:string;name:string;keyword:string;reply:string;enabled:boolean};
export type State={contacts:Contact[];campaigns:Campaign[];queue:Queue[];messages:Message[];rules:Rule[]};
export const empty=():State=>({contacts:[],campaigns:[],queue:[],messages:[],rules:[]});
export const demoTemplates:Template[]=[
 {id:'demo-admissions',name:'Admissions information (demo)',language:'en_IN',category:'marketing',body:'Hello {{name}}, explore our VLSI training programmes at SiliQuanta Technologies. Details: {{website}}. Reply STOP to opt out.',header:'none',parameters:['name','website']},
 {id:'demo-poster',name:'Admissions poster (demo)',language:'en_IN',category:'marketing',body:'Hello {{name}}, here are our course details. {{enquiry}}. Reply STOP to opt out.',header:'image',parameters:['name','enquiry']},
 {id:'demo-brochure',name:'Course brochure (demo)',language:'en_IN',category:'marketing',body:'Hello {{name}}, explore our semiconductor training programmes. {{website}}. Reply STOP to opt out.',header:'document',parameters:['name','website']},
 {id:'demo-video',name:'Course video (demo)',language:'en_IN',category:'marketing',body:'Hello {{name}}, discover SiliQuanta Technologies. {{website}}. Reply STOP to opt out.',header:'video',parameters:['name','website']}
];
export const website='https://www.siliquantatechnologies.com/',enquiry=website+'enquiry';
export function renderTemplate(t:Template,c?:Contact){return t.body.replace(/\{\{name\}\}/g,c?.name||'Student').replace(/\{\{website\}\}/g,website).replace(/\{\{enquiry\}\}/g,enquiry)}
export function canReply(c:Contact,now=Date.now()){return !c.optOut&&!!c.lastInbound&&now>=Date.parse(c.lastInbound)&&now-Date.parse(c.lastInbound)<24*3600000}
export function eligible(c:Contact){return !!c.consent&&!c.optOut}
export function isOptOut(s:string){return /^(stop|unsubscribe|opt\s*out|cancel|end|quit|do not contact(?: me)?|please stop|no more messages|don't contact me|not interested)[.!\s]*$/i.test(s.trim())}
const bounded=(v:unknown,min:number,max:number)=>{if(typeof v!=='string'||v.trim().length<min||v.length>max||v.includes('\0'))throw Error('Invalid text or missing required field.');return v.trim()};
const contact=(s:State,p:string)=>{const c=s.contacts.find(c=>c.phone===p);if(!c)throw Error('Unknown contact.');return c};
const campaign=(s:State,id:string)=>{const c=s.campaigns.find(c=>c.id===id);if(!c)throw Error('Unknown campaign.');return c};
export function validateMedia(m:Media|null){
 if(m===null)return;
 if(!m||!['image','document','video'].includes(m.kind)||typeof m.data!=='string'||m.data.length>1400000||!(/^[A-Za-z0-9+/]+={0,2}$/.test(m.data))||m.data.length%4!==0)throw Error('Invalid media or exceeds 1 MB.');
 bounded(m.name,1,160);
 const allowed={image:['image/png','image/jpeg'],document:['application/pdf'],video:['video/mp4']};
 if(!allowed[m.kind].includes(m.mime))throw Error('Unsupported attachment type.');
 const head=atob(m.data.slice(0,20));
 if(m.mime==='image/png'&&!head.startsWith('\x89PNG\r\n\x1a\n')||m.mime==='image/jpeg'&&!head.startsWith('\xff\xd8\xff')||m.mime==='application/pdf'&&!head.startsWith('%PDF-')||m.mime==='video/mp4'&&head.slice(4,8)!=='ftyp')throw Error('Attachment content does not match its type.');
}
export type Action=
 |{kind:'import';rows:Row[]}
 |{kind:'consent';phone:string;source:string;confirmed:boolean}
 |{kind:'optout';phone:string}
 |{kind:'save';id?:string;name:string;body:string;template:string;media:Media|null}
 |{kind:'launch';id:string;phones:string[];due:string;confirmed:boolean}
 |{kind:'transition';id:string;to:'paused'|'queued'|'stopped'}
 |{kind:'markRead';phone:string}
 |{kind:'contactStatus';phone:string;status:Contact['status'];remindAt:string|null}
 |{kind:'reply';phone:string;body:string;requestId?:string}
 |{kind:'rule';id?:string;name:string;keyword:string;reply:string;enabled:boolean}
 |{kind:'simulate';id:string}
 |{kind:'inboundDemo';phone:string;body:string};
export function apply(s:State,a:Action,ctx:{simulation:boolean;templates:Template[];canLaunch:boolean;allowAutomation?:boolean;now?:string;id:()=>string}):{state:State;result?:ReturnType<typeof inspectRows>}{
 const now=ctx.now??new Date().toISOString(),n=Date.parse(now);
 const next:State=JSON.parse(JSON.stringify(s));
 if(a.kind==='import'){
 const result=inspectRows(parseRows(a.rows),new Set(next.contacts.map(c=>c.phone)));
 if(next.contacts.length+result.accepted.length>20000)throw Error('Workspace contact capacity reached.');
 next.contacts.push(...result.accepted.map(r=>({...r,consent:null,optOut:null,lastInbound:null,status:'new' as const,remindAt:null})));
 return {state:next,result};
 }
 if(a.kind==='consent'){
 const c=contact(next,a.phone);if(a.confirmed!==true||c.optOut)throw Error('Consent requires explicit evidence; opted-out contacts cannot be reactivated here.');
 if(!c.consent)c.consent={at:now,source:bounded(a.source,3,200)};
 }else if(a.kind==='optout'){const c=contact(next,a.phone);c.optOut??=now;next.queue.filter(q=>q.phone===c.phone&&q.state==='pending').forEach(q=>{q.state='skipped';q.reason='opted out'})}
 else if(a.kind==='save'){
 const name=bounded(a.name,1,100),body=bounded(a.body,1,4096),template=bounded(a.template||'none',1,100);validateMedia(a.media);
 if(template!=='none'&&!ctx.templates.some(t=>t.id===template))throw Error('Unknown template.');
 const c=a.id?campaign(next,a.id):null;if(c&&c.state!=='draft')throw Error('Only drafts are editable.');
 if(c)Object.assign(c,{name,body,template,media:a.media});
 else {if(next.campaigns.length>=500)throw Error('Campaign capacity reached.');next.campaigns.push({id:ctx.id(),name,body,template,media:a.media,state:'draft',due:null,created:now,recipients:[],approvedAt:null});}
 }else if(a.kind==='launch'){
 if(!ctx.canLaunch||a.confirmed!==true)throw Error('Delivery is disabled or approval is missing.');
 const c=campaign(next,a.id);if(c.state!=='draft')throw Error('Already launched.');
 const t=ctx.templates.find(t=>t.id===c.template);if(!t)throw Error('An approved template is required.');
 if(t.header!==(c.media?.kind??'none'))throw Error('Attachment must match template header.');
 if(!Array.isArray(a.phones)||a.phones.length<1||a.phones.length>5000)throw Error('Select 1–5,000 contacts.');
 const phones=[...new Set(a.phones)],byPhone=new Map(next.contacts.map(c=>[c.phone,c]));if(!ctx.simulation&&phones.some(p=>!p.startsWith('+91')))throw Error('Live pricing authorization currently covers Indian recipients only.');if(phones.some(p=>!byPhone.has(p)||!eligible(byPhone.get(p)!)))throw Error('Select only contacts with documented WhatsApp consent.');
 const due=a.due?Date.parse(a.due):n;if(!Number.isFinite(due)||due>n+365*86400000)throw Error('Invalid schedule.');
 if(next.queue.length+phones.length>50000)throw Error('Queue capacity reached.');
 c.state='queued';c.due=new Date(Math.max(n,due)).toISOString();c.approvedAt=now;c.recipients=phones;
 next.queue.push(...phones.map(phone=>({id:ctx.id(),campaign:c.id,phone,state:'pending' as const,attempts:0,providerId:null,reason:null,due:c.due!,claimedAt:null,billable:null,category:null})));
 }else if(a.kind==='transition'){
 const c=campaign(next,a.id);if(a.to==='paused'&&c.state==='queued')c.state='paused';else if(a.to==='queued'&&c.state==='paused'&&ctx.canLaunch)c.state='queued';else if(a.to==='stopped'&&['queued','paused'].includes(c.state)){c.state='stopped';next.queue.filter(q=>q.campaign===c.id&&q.state==='pending').forEach(q=>{q.state='skipped';q.reason='campaign stopped'})}else throw Error('Invalid campaign transition.');
 }else if(a.kind==='markRead'){contact(next,a.phone);next.messages.filter(m=>m.phone===a.phone).forEach(m=>m.unread=false)}
 else if(a.kind==='contactStatus'){const c=contact(next,a.phone);if(!['new','interested','follow-up','closed'].includes(a.status))throw Error('Invalid status.');if(a.remindAt&&!Number.isFinite(Date.parse(a.remindAt)))throw Error('Invalid reminder.');c.status=a.status;c.remindAt=a.remindAt}
 else if(a.kind==='reply'){
 const c=contact(next,a.phone);if(!canReply(c,n))throw Error('An open 24-hour service window is required.');
 const body=bounded(a.body,1,4096);
 if(ctx.simulation)next.messages.push({id:ctx.id(),phone:c.phone,direction:'out',body,at:now,unread:false,simulation:true});
 else {if(!ctx.canLaunch)throw Error('Live replies disabled.');if(!a.requestId||!/^[-a-zA-Z0-9]{10,80}$/.test(a.requestId))throw Error('Missing reply request ID.');queueReply(next,c.phone,body,'reply-'+a.requestId,now);}
 }else if(a.kind==='rule'){
 const old=a.id?next.rules.find(r=>r.id===a.id):null;
 if(a.id&&!old)throw Error('Unknown rule.');const value={id:old?.id??ctx.id(),name:bounded(a.name,1,100),keyword:bounded(a.keyword,1,60).toLowerCase(),reply:bounded(a.reply,1,1000),enabled:(ctx.simulation||ctx.allowAutomation===true)&&a.enabled===true};
 if(old)Object.assign(old,value);else if(next.rules.length<50)next.rules.push(value);else throw Error('Rule capacity reached.');
 }else if(a.kind==='simulate'){
 if(!ctx.simulation)throw Error('Simulation only.');
 const c=campaign(next,a.id);const contacts=new Map(next.contacts.map(c=>[c.phone,c]));
 if(c.state!=='queued')throw Error('Campaign is not queued.');if(Date.parse(c.due!)>n)throw Error('Scheduled time has not arrived.');
 next.queue.filter(q=>q.campaign===c.id&&q.state==='pending').forEach(q=>{if(!contacts.has(q.phone)||!eligible(contacts.get(q.phone)!)){q.state='skipped';q.reason='no consent or opted out'}else{q.state='accepted';q.attempts++;q.reason='SIMULATION only; no provider called';q.providerId='demo-'+q.id}});
 if(!next.queue.some(q=>q.campaign===c.id&&['pending','sending'].includes(q.state)))c.state='complete';
 }else if(a.kind==='inboundDemo'){
 if(!ctx.simulation)throw Error('Simulation only.');
 receiveInbound(next,{id:ctx.id(),phone:a.phone,body:bounded(a.body,1,4096),at:now,simulation:true});
 }else throw Error('Unknown action.');
 return {state:next};
}
export function queueReply(s:State,phone:string,body:string,id:string,now:string){
 if(s.queue.some(q=>q.id===id))return;
 if(s.queue.length>=50000)throw Error('Queue capacity reached.');
 s.queue.push({id,campaign:'',phone,state:'pending',attempts:0,providerId:null,reason:null,due:now,claimedAt:null,billable:null,category:null,replyBody:body});
}
export function receiveInbound(s:State,m:{id:string;phone:string;body:string;at:string;simulation:boolean},allowAutomation=false){
 const p=normalizePhone(m.phone);if(!p||s.messages.some(x=>x.id===m.id))return false;
 let c=s.contacts.find(c=>c.phone===p);if(!c){if(s.contacts.length>=20000)throw Error('Contact capacity reached.');c={phone:p,name:'',college:'',branch:'',year:'',consent:null,optOut:null,lastInbound:null,status:'new',remindAt:null};s.contacts.push(c)}
 c.lastInbound=!c.lastInbound||Date.parse(m.at)>Date.parse(c.lastInbound)?m.at:c.lastInbound;
 s.messages.push({...m,phone:p,direction:'in',unread:true});
 if(isOptOut(m.body)){c.optOut??=m.at;s.queue.filter(q=>q.phone===p&&q.state==='pending').forEach(q=>{q.state='skipped';q.reason='opted out'});}
 else if((m.simulation||allowAutomation)&&!c.optOut&&canReply(c)) {const rule=s.rules.find(r=>r.enabled&&m.body.toLowerCase().includes(r.keyword));if(rule){const body=rule.reply+'\nFor human assistance, contact enquiries@siliquantatechnologies.com.';if(m.simulation)s.messages.push({id:'auto-'+m.id,phone:p,direction:'out',body,at:m.at,unread:false,simulation:true});else queueReply(s,p,body,'auto-'+m.id,new Date().toISOString())}}
 return true;
}
export function updateStatus(s:State,providerId:string,status:string,reason:string|null,billable:boolean|null,category:string|null){
 const q=s.queue.find(q=>q.providerId===providerId);if(!q)return false;
 const rank:Record<string,number>={accepted:0,sent:1,delivered:2,read:3};
 if(status==='failed'&&['accepted','sent'].includes(q.state)){q.state='failed';q.reason=reason;}
 else if(status in rank&&q.state in rank&&rank[status]>=rank[q.state]){q.state=status as Queue['state'];q.reason=reason;}
 if(billable!==null)q.billable=billable;if(category)q.category=category;
 return true;
}
export function metrics(s:State){const n=(states:Queue['state'][])=>s.queue.filter(q=>states.includes(q.state)).length;return {contacts:s.contacts.length,consented:s.contacts.filter(eligible).length,accepted:n(['accepted','sent','delivered','read']),sent:n(['sent','delivered','read']),pending:n(['pending','sending']),delivered:n(['delivered','read']),read:n(['read']),failed:n(['failed']),review:n(['review']),replies:s.messages.filter(m=>m.direction==='in').length,optout:s.contacts.filter(c=>c.optOut).length}}
