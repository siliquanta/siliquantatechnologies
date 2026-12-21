import {normalizeEmail} from './validation';
export const MAX_AUDIENCE_ROWS=10000, MAX_COLUMNS=64, MAX_FILE_BYTES=8*1024*1024, MAX_PAYLOAD_BYTES=2400000;
export const FIELDS=['email','name','phone','college','branch','batch'] as const;
export type Field=typeof FIELDS[number];
export type Mapping=Record<Field,number>;
export type ContactRow=Record<Field,string>;
export type ImportStats={total:number;valid:number;invalid:number;duplicates:number;imported:number;suppressed:number};
export const LABELS:Record<Field,string>={email:'Email address',name:'Student name',phone:'Phone number',college:'College',branch:'Branch / department',batch:'Batch / year'};
const aliases:Record<Field,string[]>={email:['email','emailaddress','emailid','mailid','studentemail','studentemailid','studentemailaddress','mail','emailids','emails'],name:['name','studentname','fullname','candidatename','student','contactname'],phone:['phone','phonenumber','mobilenumber','mobile','studentphone','studentmobile','contactnumber','whatsappnumber','phoneno','mobileno'],college:['college','collegename','institution','institutionname','university','institute','institutename'],branch:['branch','department','course','specialization','stream'],batch:['batch','year','admissionyear','graduationyear','passoutyear','yearofpassing','passingyear']};
const key=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
export function detectMapping(rows:string[][],header:boolean):Mapping {
 const first=rows[0]??[];
 const mapping=Object.fromEntries(FIELDS.map(f=>[f,header?first.findIndex(v=>aliases[f].includes(key(v))):-1])) as Mapping;
 if(!header||mapping.email<0){
   const width=Math.max(0,...rows.slice(0,30).map(r=>r.length));
   const scores=Array.from({length:width},(_,i)=>rows.slice(header?1:0,header?31:30).filter(r=>normalizeEmail(r[i]??'')).length);
   const max=Math.max(0,...scores);if(max>0&&scores.filter(n=>n===max).length===1)mapping.email=scores.indexOf(max);
 }
 return mapping;
}
export function hasHeader(rows:string[][]){const r=rows[0]??[];return !r.some(v=>Boolean(normalizeEmail(v))) && (r.some(v=>FIELDS.some(f=>aliases[f].includes(key(v)))) || (rows.length>1&&rows[1].some(v=>Boolean(normalizeEmail(v)))));}
export function mapRows(rows:string[][],mapping:Mapping,header:boolean):ContactRow[]{
 if(mapping.email<0)return [];
 const data=rows.slice(header?1:0).filter(r=>r.some(v=>v.trim()));
 if(data.length>MAX_AUDIENCE_ROWS)throw Error('Maximum 10,000 records per import. Split this worksheet into smaller files.');
 return data.map(row=>Object.fromEntries(FIELDS.map(f=>[f,mapping[f]<0?'':(row[mapping[f]]??'').trim()])) as ContactRow);
}
export function inspectRows(rows:ContactRow[]){
 const stats:ImportStats={total:rows.length,valid:0,invalid:0,duplicates:0,imported:0,suppressed:0};
 const seen=new Set<string>(),unique:ContactRow[]=[];
 for(const row of rows){
   const email=normalizeEmail(row.email);
   if(!email){stats.invalid++;continue;}
   stats.valid++;
   if(seen.has(email)){stats.duplicates++;continue;}
   seen.add(email); unique.push({...row,email});
 }
 return {stats,unique};
}
// Server validates every mapped record independently. Arbitrary columns or consent
// fields are not accepted; spreadsheet content can never change consent or suppression.
export function validateImportRows(raw:unknown):ContactRow[]{
 if(!Array.isArray(raw)||raw.length<1||raw.length>MAX_AUDIENCE_ROWS)throw Error('Invalid number of records.');
 return raw.map(row=>{
   if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!FIELDS.includes(k as Field)))throw Error('Invalid mapped record.');
   return Object.fromEntries(FIELDS.map(f=>{
     const v=row[f];if(typeof v!=='string'||v.length>(f==='email'?320:160)||/\u0000/.test(v))throw Error('Field is too long or invalid. Check the selected columns.');
     return [f,v.trim()];
   })) as ContactRow;
 });
}
export function parsePasted(value:string):ContactRow[]{
 let parts=value.split(/[\r\n,;]+/).map(x=>x.trim()).filter(Boolean);
 if(parts[0]&&aliases.email.includes(key(parts[0])))parts=parts.slice(1);
 return validateImportRows(parts.map(email=>({email,name:'',phone:'',college:'',branch:'',batch:''})));
}
