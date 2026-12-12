import 'server-only';
import {portalTiming} from './portal-timing';
import {neon} from '@neondatabase/serverless';
import {Pool} from 'pg';
type Query=(strings:TemplateStringsArray,...values:any[])=>Promise<Record<string,any>[]>;
let testPool:Pool|undefined;
export function db():Query{const url=process.env.DATABASE_URL;if(!url)throw new Error('Database not configured');if(process.env.LOCAL_DB_TEST==='1'){const u=new URL(url);if(process.env.VERCEL||!['127.0.0.1','localhost','::1'].includes(u.hostname))throw new Error('Local DB test requires a loopback database outside Vercel');testPool??=new Pool({connectionString:url,max:4});return async(strings,...values)=>{const text=strings.reduce((out,s,i)=>out+(i?'$'+i:'')+s,'');return (await testPool!.query(text,values)).rows}}const sql=neon(url);return (strings,...values)=>portalTiming('database.query',async()=>await sql(strings,...values))}
