'use server';
import {admin} from '../../../lib/admin';
import {execute,readState} from '../../../lib/whatsapp-campaign/runtime';
import type {Action} from '../../../lib/whatsapp-campaign/model';
export async function whatsappAction(action:Action){
 if(!await admin())return {ok:false as const,error:'Admin access required.'};
 try{if(JSON.stringify(action).length>2500000)throw Error('Request too large.');return {ok:true as const,...await execute(action)}}catch{return {ok:false as const,error:'Action rejected. Check consent, configuration and input.'}}
}
export async function refreshWhatsApp(){if(!await admin())return null;try{return await readState()}catch{return null}}
