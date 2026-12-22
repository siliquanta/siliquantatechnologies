import {createHmac,timingSafeEqual} from 'node:crypto';
import type {Contact,Template,Media} from './model';
import {website,enquiry,validateMedia} from './model';
export const safeEqual=(a:string,b:string)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
export function verifySignature(raw:Buffer,signature:string,secret:string){return secret.length>=32&&safeEqual('sha256='+createHmac('sha256',secret).update(raw).digest('hex'),signature)}
export function templatePayload(phone:string,t:Template,c:Contact,mediaId?:string,opaque?:string){
 const parameters=t.parameters.map(p=>({type:'text',text:p==='name'?c.name||'Student':p==='website'?website:enquiry}));
 const components:unknown[]=[];
 if(t.header!=='none'){if(!mediaId)throw Error('Required template media missing.');components.push({type:'header',parameters:[{type:t.header,[t.header]:{id:mediaId}}]})}
 if(parameters.length)components.push({type:'body',parameters});
 return {messaging_product:'whatsapp',recipient_type:'individual',to:phone.replace(/^\+/,''),type:'template',template:{name:t.name,language:{code:t.language},components},...(opaque?{biz_opaque_callback_data:opaque}:{})};
}
// Only a matching, still-approved positional template may be used in real delivery.
export async function verifyProviderTemplate(config:CloudConfig,t:Template,fetcher:typeof fetch=fetch){
 if(!config.wabaId||!/^\d+$/.test(config.wabaId))throw new CloudFailure('WABA not configured','failed');
 const url=new URL('https://graph.facebook.com/'+config.version+'/'+config.wabaId+'/message_templates');
 url.searchParams.set('name',t.name);url.searchParams.set('fields','name,language,status,category,components,parameter_format');url.searchParams.set('limit','100');
 try{
 const res=await fetcher(url.href,{headers:{Authorization:'Bearer '+config.token},signal:AbortSignal.timeout(10000)});if(!res.ok)throw new CloudFailure('template approval could not be checked','failed');
 const data=await res.json();
 const expected=t.body.replace(/\{\{(name|website|enquiry)\}\}/g,(_,p)=>'{{'+(t.parameters.indexOf(p)+1)+'}}');
 const matches=Array.isArray(data?.data)&&data.data.some((x:any)=>{
 if(x.name!==t.name||x.language!==t.language||x.status!=='APPROVED'||x.category?.toLowerCase()!==t.category||x.parameter_format==='NAMED'||!Array.isArray(x.components))return false;
 const body=x.components.find((c:any)=>c.type==='BODY')?.text;
 const header=x.components.find((c:any)=>c.type==='HEADER')?.format?.toLowerCase()||'none';
 const dynamicButtons=x.components.some((c:any)=>c.type==='BUTTONS'&&c.buttons?.some((b:any)=>typeof b.url==='string'&&b.url.includes('{{')));
 return body===expected&&header===t.header&&!dynamicButtons&&!expected.includes('{{0}}');
 });
 if(!matches)throw new CloudFailure('template not approved or content mismatch','failed');
 }catch(e){if(e instanceof CloudFailure)throw e;throw new CloudFailure('template approval unavailable','failed')}
}
export type CloudConfig={token:string;phoneId:string;version:string;wabaId?:string};
export class CloudFailure extends Error{constructor(public reason:string,public outcome:'retry'|'failed'|'review'){super(reason)}}
export async function sendTemplate(config:CloudConfig,phone:string,t:Template,c:Contact,media:Media|null,opaque:string,fetcher:typeof fetch=fetch,stillAllowed?:()=>Promise<boolean>){
 const base='https://graph.facebook.com/'+config.version+'/'+config.phoneId;
 if(!/^v\d+\.\d+$/.test(config.version)||!/^\d+$/.test(config.phoneId)||!config.token)throw new CloudFailure('invalid configuration','failed');
 let mediaId:string|undefined;
 try{
 if(media){validateMedia(media);const form=new FormData();form.set('messaging_product','whatsapp');form.set('file',new Blob([Buffer.from(media.data,'base64')],{type:media.mime}),media.name);const resp=await fetcher(base+'/media',{method:'POST',headers:{Authorization:'Bearer '+config.token},body:form,signal:AbortSignal.timeout(15000)});if(!resp.ok)throw new CloudFailure('media upload rejected','failed');const j=await resp.json();if(typeof j.id!=='string')throw new CloudFailure('media upload not confirmed','failed');mediaId=j.id;}
 if(stillAllowed&&!await stillAllowed())throw new CloudFailure('consent or campaign approval withdrawn','failed');
 const resp=await fetcher(base+'/messages',{method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},body:JSON.stringify(templatePayload(phone,t,c,mediaId,opaque)),signal:AbortSignal.timeout(20000)});
 const j=await resp.json().catch(()=>null);
 if(resp.ok&&typeof j?.messages?.[0]?.id==='string')return j.messages[0].id as string;
 if(resp.status===429&&j?.error)return Promise.reject(new CloudFailure('provider rate limit rejection','retry'));
 if(resp.status>=400&&resp.status<500&&j?.error)return Promise.reject(new CloudFailure('provider rejected request ('+resp.status+')','failed'));
 throw new CloudFailure('provider outcome unknown','review');
 }catch(e){if(e instanceof CloudFailure)throw e;throw new CloudFailure('provider outcome unknown','review')}
}
export async function sendServiceText(config:CloudConfig,phone:string,body:string,opaque:string,fetcher:typeof fetch=fetch){
 if(!/^v\d+\.\d+$/.test(config.version)||!/^\d+$/.test(config.phoneId)||!config.token)throw new CloudFailure('invalid configuration','failed');
 try{const response=await fetcher('https://graph.facebook.com/'+config.version+'/'+config.phoneId+'/messages',{method:'POST',headers:{Authorization:'Bearer '+config.token,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to:phone.replace(/^\+/,''),type:'text',text:{body,preview_url:false},biz_opaque_callback_data:opaque}),signal:AbortSignal.timeout(20000)});const j=await response.json().catch(()=>null);
 if(response.ok&&typeof j?.messages?.[0]?.id==='string')return j.messages[0].id as string;
 if(response.status===429&&j?.error)throw new CloudFailure('provider rate limit rejection','retry');
 if(response.status>=400&&response.status<500&&j?.error)throw new CloudFailure('provider rejected request ('+response.status+')','failed');
 throw new CloudFailure('provider outcome unknown','review');
 }catch(e){if(e instanceof CloudFailure)throw e;throw new CloudFailure('provider outcome unknown','review')}
}
