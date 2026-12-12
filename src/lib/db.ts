import 'server-only';
import {portalTiming} from './portal-timing';
import {neon} from '@neondatabase/serverless';
import {Pool} from 'pg';
export type AuditActor={id:string;email:string;name?:string|null;role:'admin'|'trainer'|'student';reason?:string};
type Query=(strings:TemplateStringsArray,...values:any[])=>Promise<Record<string,any>[]>;
let testPool:Pool|undefined;
export function db(actor?:AuditActor):Query{
 const url=process.env.DATABASE_URL;if(!url)throw new Error('Database not configured');
 const snapshot=actor?JSON.stringify(actor):null;
 if(process.env.LOCAL_DB_TEST==='1'){
  const u=new URL(url);if(process.env.VERCEL||!['127.0.0.1','localhost','::1'].includes(u.hostname))throw new Error('Local DB test requires a loopback database outside Vercel');testPool??=new Pool({connectionString:url,max:4});
  return async(strings,...values)=>{const text=strings.reduce((out,s,i)=>out+(i?'$'+i:'')+s,'');if(!snapshot)return (await testPool!.query(text,values)).rows;const c=await testPool!.connect();try{await c.query('BEGIN');await c.query("SELECT set_config('siliquanta.actor',$1,true)",[snapshot]);const r=await c.query(text,values);await c.query('COMMIT');return r.rows}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}};
 }
 const sql=neon(url);
 return (strings,...values)=>portalTiming('database.query',async()=>{if(!snapshot)return await sql(strings,...values);const [,rows]=await sql.transaction([sql`SELECT set_config('siliquanta.actor',${snapshot},true)`,sql(strings,...values)]);return rows as Record<string,any>[]});
}
