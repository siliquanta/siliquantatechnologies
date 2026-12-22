import 'server-only';
import {randomUUID} from 'node:crypto';
import {Pool} from 'pg';
import {apply,eligible,canReply,empty,receiveInbound,updateStatus,type Action,type State,type Template,type Queue} from './model';
import {sendTemplate,sendServiceText,verifyProviderTemplate,CloudFailure} from './cloud';
let pool:Pool|undefined;
export function database(){
 const raw=process.env.WHATSAPP_DATABASE_URL;
 // Dedicated DB role only, never fall back to admissions or email DB credentials.
 if(!raw||process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1'||process.env.VERCEL_ENV==='preview')return null;
 const u=new URL(raw);if(!['postgres:','postgresql:'].includes(u.protocol)||!u.hostname.endsWith('.neon.tech')||u.username!=='whatsapp_runtime'||!u.password||u.search||u.hash)throw Error('Invalid isolated WhatsApp database configuration.');
 pool??=new Pool({connectionString:u.href,ssl:{rejectUnauthorized:true},max:3,connectionTimeoutMillis:5000,idleTimeoutMillis:10000,statement_timeout:12000});return pool;
}
export function templates():Template[]{
 try{const raw=JSON.parse(process.env.WHATSAPP_APPROVED_TEMPLATES_JSON||'[]');if(!Array.isArray(raw)||raw.length>100)return [];
 return raw.filter((t:Template)=>t&&typeof t.id==='string'&&typeof t.name==='string'&&/^[a-z0-9_]+$/.test(t.name)&&typeof t.language==='string'&&/^[a-z]{2,3}(_[A-Z]{2})?$/.test(t.language)&&['marketing','utility'].includes(t.category)&&typeof t.body==='string'&&t.body.length<=4096&&['none','image','document','video'].includes(t.header)&&Array.isArray(t.parameters)&&t.parameters.length<=10&&t.parameters.every(p=>['name','website','enquiry'].includes(p)));
 }catch{return []}
}
const positiveInt=(s:string|undefined)=>/^\d+$/.test(s||'')&&Number.isSafeInteger(Number(s))&&Number(s)>0?Number(s):0;
export function config(){const maxDaily=positiveInt(process.env.WHATSAPP_MAX_DAILY_ATTEMPTS),maxDailyPaise=positiveInt(process.env.WHATSAPP_MAX_DAILY_PAISE),maxMessagePaise=positiveInt(process.env.WHATSAPP_MAX_MESSAGE_PAISE);const token=process.env.WHATSAPP_ACCESS_TOKEN||'',phoneId=process.env.WHATSAPP_PHONE_NUMBER_ID||'',version=process.env.WHATSAPP_GRAPH_VERSION||'',wabaId=process.env.WHATSAPP_WABA_ID||'';const live=process.env.VERCEL_ENV==='production'&&process.env.NEXT_PUBLIC_DESIGN_PREVIEW!=='1'&&process.env.WHATSAPP_LIVE_ENABLED==='1'&&!!process.env.WHATSAPP_DATABASE_URL&&!!token&&/^\d+$/.test(phoneId)&&/^\d+$/.test(wabaId)&&/^v\d+\.\d+$/.test(version)&&(process.env.WHATSAPP_JOB_SECRET||'').length>=32&&(process.env.WHATSAPP_APP_SECRET||'').length>=32&&templates().length>0&&maxDaily>0&&maxDaily<=5000&&maxDailyPaise>=maxMessagePaise&&maxMessagePaise>=87;return {live,token,phoneId,version,wabaId,maxDaily,maxDailyPaise,maxMessagePaise}}
export async function readState():Promise<State|null>{const db=database();if(!db)return null;const r=await db.query('SELECT state FROM whatsapp_campaign.workspace WHERE singleton=true');return r.rows[0]?.state??null}
export async function transact<T>(fn:(s:State)=>T):Promise<T>{
 const db=database();if(!db)throw Error('WhatsApp database not connected.');
 const client=await db.connect();try{
 await client.query('BEGIN');const r=await client.query('SELECT state FROM whatsapp_campaign.workspace WHERE singleton=true FOR UPDATE');if(!r.rows[0])throw Error('WhatsApp workspace missing.');
 const state:State=r.rows[0].state??empty();const output=fn(state);
 await client.query('UPDATE whatsapp_campaign.workspace SET state=$1::jsonb,updated_at=now() WHERE singleton=true',[JSON.stringify(state)]);
 await client.query('COMMIT');return output;
 }catch(e){await client.query('ROLLBACK').catch(()=>{});throw e}finally{client.release()}
}
export async function execute(action:Action){
 if(!action||typeof action!=='object'||['simulate','inboundDemo'].includes(action.kind))throw Error('Invalid action.');
 return transact(s=>{const out=apply(s,action,{simulation:false,templates:templates(),canLaunch:config().live,allowAutomation:config().live&&process.env.WHATSAPP_AUTOMATION_ENABLED==='1',id:randomUUID});Object.assign(s,out.state);return out})
}
export async function processOne(){
 if(!config().live)return 'disabled';
 const claimed=await transact(s=>{
 const now=Date.now(),limits=config();
 // Each attempt reserves the independently approved worst-case per-message cost.
 const recent=s.queue.flatMap(q=>q.attemptHistory??[]).map(Date.parse).filter(ts=>ts>now-86400000);
 if(recent.length>=limits.maxDaily||(recent.length+1)*limits.maxMessagePaise>limits.maxDailyPaise||recent.some(ts=>ts>now-8000))return null;
 // Unknown outcomes are never automatically retried.
 s.queue.filter(q=>q.state==='sending'&&q.claimedAt&&Date.parse(q.claimedAt)<now-5*60000).forEach(q=>{q.state='review';q.reason='Interrupted send; verify with provider before retry'});
 const queue=s.queue.find(q=>q.state==='pending'&&Date.parse(q.due)<=now&&(!!q.replyBody||s.campaigns.some(c=>c.id===q.campaign&&c.state==='queued')));
 if(!queue)return null;
 const c=s.contacts.find(c=>c.phone===queue.phone),campaign=s.campaigns.find(c=>c.id===queue.campaign);
 const t=templates().find(t=>t.id===campaign?.template);
 if(!c||!queue.phone.startsWith('+91')||(queue.replyBody?!canReply(c,now):!eligible(c)||!t||!campaign?.approvedAt)){queue.state='skipped';queue.reason='Consent, approval or template unavailable';return null}
 queue.state='sending';queue.attempts++;queue.claimedAt=new Date().toISOString();(queue.attemptHistory??=[]).push(queue.claimedAt);
 return {queue:{...queue},c,campaign,t};
 });if(!claimed)return 'idle';
 const {queue,c,campaign,t}=claimed;
 // Last check before dispatch, no queue launch from import or webhook.
 const stillAllowed=()=>transact(s=>{const current=s.queue.find(q=>q.id===queue.id);const cc=s.contacts.find(x=>x.phone===queue.phone);const cp=s.campaigns.find(x=>x.id===queue.campaign);
 if(!current||current.state!=='sending')return false;
 if(!cc||(current.replyBody?!canReply(cc):!eligible(cc)||cp?.state!=='queued')||!config().live){current.state='skipped';current.reason='Paused, stopped, disabled or opted out';return false}return true});
 if(!await stillAllowed())return 'skipped';
 let providerId:string|null=null,reason:string|null=null,outcome:Queue['state']='accepted';
 try{if(!queue.replyBody)await verifyProviderTemplate(config(),t!);providerId=queue.replyBody?await sendServiceText(config(),queue.phone,queue.replyBody,queue.id):await sendTemplate(config(),queue.phone,t!,c,campaign!.media,queue.id,fetch,stillAllowed)}catch(e){
 const f=e instanceof CloudFailure?e:new CloudFailure('Unknown outcome','review');reason=f.reason;
 outcome=f.outcome==='retry'&&queue.attempts<3?'pending':f.outcome==='review'?'review':'failed';
 }
 return transact(s=>{
 const q=s.queue.find(x=>x.id===queue.id);if(!q)return 'missing';
 // A webhook may have arrived first. Preserve delivered/read status.
 if(q.state==='sending'){q.state=outcome;q.reason=reason;q.providerId=providerId;if(outcome==='pending')q.due=new Date(Date.now()+Math.pow(2,q.attempts)*60000).toISOString()}
 else if(providerId&&!q.providerId)q.providerId=providerId;
 if(q.replyBody&&providerId&&!s.messages.some(m=>m.id===providerId))s.messages.push({id:providerId,phone:q.phone,direction:'out',body:q.replyBody,at:new Date().toISOString(),unread:false,simulation:false});
 const cp=s.campaigns.find(x=>x.id===q.campaign);if(cp?.state==='queued'&&!s.queue.some(x=>x.campaign===cp.id&&['pending','sending'].includes(x.state)))cp.state='complete';
 return q.state;
 });
}
export async function ingest(raw:unknown){
 const p=raw as {object?:string;entry?:Array<{changes?:Array<{field?:string;value?:any}>}>};if(p.object!=='whatsapp_business_account'||!Array.isArray(p.entry))throw Error('Invalid webhook');
 return transact(s=>{for(const entry of p.entry??[])for(const change of entry.changes??[]){
 const v=change.value;if(change.field!=='messages'||v?.metadata?.phone_number_id!==config().phoneId)continue;
 for(const m of Array.isArray(v.messages)?v.messages:[]){
 const timestamp=Number(m.timestamp)*1000;if(typeof m.id!=='string'||typeof m.from!=='string'||!Number.isFinite(timestamp)||timestamp>Date.now()+300000||timestamp<0)continue;
 const body=m.type==='text'?String(m.text?.body??'').slice(0,4096):m.type==='button'?String(m.button?.payload??'').slice(0,4096):m.type==='interactive'?String(m.interactive?.button_reply?.id??m.interactive?.list_reply?.id??'[Interactive reply]').slice(0,4096):'[Non-text message]';
 receiveInbound(s,{id:m.id.slice(0,250),phone:'+'+m.from,body,at:new Date(timestamp).toISOString(),simulation:false},process.env.WHATSAPP_AUTOMATION_ENABLED==='1');
 }
 for(const st of Array.isArray(v.statuses)?v.statuses:[]){
 if(typeof st.id!=='string'||!['sent','delivered','read','failed'].includes(st.status))continue;
 const matching=s.queue.find(q=>q.id===st.biz_opaque_callback_data&&['sending','review'].includes(q.state)&&q.phone==='+'+st.recipient_id);
 if(matching&&!matching.providerId){matching.providerId=st.id;matching.state='accepted'}
 updateStatus(s,st.id,st.status,st.status==='failed'?'provider delivery failed':null,typeof st.pricing?.billable==='boolean'?st.pricing.billable:null,typeof st.pricing?.category==='string'?st.pricing.category:null);
 }
 }return true});
}
