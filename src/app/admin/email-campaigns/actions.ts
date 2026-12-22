'use server';
import { redirect } from 'next/navigation';
import { admin } from '../../../lib/admin';
import { saveCampaignDraft } from '../../../lib/campaign-drafts/database';
import { approveCampaign,config,getRuntime,importAudience,importMappedAudience,saveRuntimeDraft,transition,readDraftBranding } from '../../../lib/campaign-drafts/runtime';
import {validateBranding} from '../../../lib/campaign-drafts/image-validation';
import {validBranding} from '../../../lib/campaign-drafts/branded-template';
import { sendTest } from '../../../lib/campaign-drafts/delivery';
import { parseRecipients,parseSchedule } from '../../../lib/campaign-drafts/validation';
const field=(f:FormData,key:string)=>String(f.get(key)||'');
async function pdf(form:FormData) {
  const file=form.get('attachment');
  if(!(file instanceof File)||file.size===0)return field(form,'removeAttachment')==='yes'?null:undefined;
  if(file.size>2*1024*1024||file.type!=='application/pdf')throw Error('Invalid PDF');
  const buffer=Buffer.from(await file.arrayBuffer());
  if(buffer.subarray(0,5).toString()!=='%PDF-'||!buffer.subarray(-1024).includes(Buffer.from('%%EOF')))throw Error('Invalid PDF');
  return buffer;
}
export async function executeCampaignAction(form:FormData){
  const actor=await admin();if(!actor)redirect('/admin');
  const action=field(form,'action'),id=field(form,'id');
  let result='failed';
  try{
    if(field(form,'brandingPending')==='yes')throw Error('Branding not ready');
    if(action==='save'){
      const branding=form.has('branding')?await validateBranding(field(form,'branding')):undefined;
      if(getRuntime())await saveRuntimeDraft(field(form,'subject'),field(form,'body'),id||undefined,await pdf(form),branding);
      else if(branding||id||await pdf(form)||!await saveCampaignDraft(field(form,'subject'),field(form,'body')))throw Error();
      result='saved';
    }else if(action==='import'){
      if(field(form,'consent')!=='yes')throw Error();
      await importAudience(field(form,'recipients'),field(form,'source'));result='imported';
    }else if(action==='approve'){
      if(!config().live||field(form,'confirm')!=='yes'||!/^\d+$/.test(id))throw Error();
      const emails=parseRecipients(form.getAll('email').map(String).join('\n'));
      await approveCampaign(id,emails,parseSchedule(field(form,'schedule')),actor.email,field(form,'batch'));result='approved';
    }else if(action==='test'){
      if(field(form,'confirmTest')!=='yes')throw Error();
      result='test-'+await sendTest(field(form,'testEmail'),field(form,'subject'),field(form,'body'),(await pdf(form))??undefined,await validateBranding(field(form,'branding')));
    }else if(['pause','resume','stop','resolve'].includes(action)&&/^\d+$/.test(id)){
      if(['stop','resolve'].includes(action)&&field(form,'confirm')!=='yes')throw Error();
      await transition(id,action);result='updated';
    }
  }catch{/* Do not expose addresses, messages, secrets or driver errors. */}
  return result;
}
export async function campaignAction(form:FormData){
  const result=await executeCampaignAction(form);
  redirect('/admin/email-campaigns?result='+result);
}
// Backward compatibility with an older cached form.
export async function saveDraftAction(form:FormData){form.set('action','save');return campaignAction(form)}

export async function getDraftBrandingAction(id:string){
  if(!await admin())return {ok:false as const};
  try{const value=await readDraftBranding(id);if(value!==null&&!validBranding(value))return {ok:false as const};return {ok:true as const,value};}
  catch{return {ok:false as const};}
}


// The import action is deliberately separate from campaign approval and SMTP actions.
export async function importMappedAudienceAction(raw:string,source:string,consent:boolean){
  if(!await admin()||consent!==true||typeof raw!=='string'||typeof source!=='string'||Buffer.byteLength(raw)>2400000)return {ok:false as const};
  try{return {ok:true as const,stats:await importMappedAudience(JSON.parse(raw),source)};}
  catch{return {ok:false as const};}
}
