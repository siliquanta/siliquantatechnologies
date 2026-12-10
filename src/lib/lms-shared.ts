import {z} from 'zod';
export const recordId=z.string().regex(/^[1-9]\d{0,17}$/);
export const deliveryKinds=['classes','recordings','materials','labs'] as const;
export const deliveryLabels={classes:'Live classes',recordings:'Recording links',materials:'Study materials',labs:'Practical labs'};
export const safeLink=z.string().trim().max(2000).refine(s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!!u.hostname}catch{return false}},'Use a valid HTTPS link');
export const optionalLink=z.union([safeLink,z.literal('')]);
export const istDate=(value:string)=>new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'});
export type Result={ok:boolean;message:string};
