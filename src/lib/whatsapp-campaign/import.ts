import {openWorkbook as guardedWorkbook,type Workbook} from '../campaign-drafts/audience-workbook';
/** Reuse the existing bounded file and worksheet checks; read raw numeric Excel
 * values so scientific display formatting never rounds away mobile digits. */
export async function openWorkbook(filename:string,buffer:ArrayBuffer):Promise<Workbook>{
 const base=await guardedWorkbook(filename,buffer);
 if(filename.toLowerCase().endsWith('.csv'))return base;
 const x=await import('xlsx');
 return {names:base.names,sheet(name){
   base.sheet(name); // validate archive, range and row/column limits
   const wb=x.read(buffer,{type:'array',sheets:[name],cellFormula:false,cellHTML:false,cellStyles:false,bookVBA:false,sheetRows:10002});
   const ws=wb.Sheets[name];
   return x.utils.sheet_to_json<unknown[]>(ws,{header:1,raw:true,defval:'',blankrows:false}).map(row=>row.map(v=>typeof v==='number'&&Number.isSafeInteger(v)?String(v):String(v??'')));
 }};
}
export const fields=['phone','name','college','branch','year'] as const;
export type Field=typeof fields[number];
export type Row=Record<Field,string>;
export type Mapping=Record<Field,number>;
export const labels:Record<Field,string>={phone:'Mobile number',name:'Student name',college:'College',branch:'Branch',year:'Graduation year'};
const aliases:Record<Field,string[]>={phone:['phone','phonenumber','mobile','mobilenumber','mobileno','phoneno','contactnumber','whatsapp','whatsappnumber','studentmobile','studentmobilenumber','studentphone','studentphonenumber','number','contactno'],name:['name','studentname','fullname','contactname','student','candidatename'],college:['college','collegename','institution','university','institutename'],branch:['branch','department','stream','course'],year:['year','graduationyear','passingyear','passoutyear','batch','yearofpassing']};
const key=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
export function normalizePhone(input:unknown):string|null{
 if(typeof input==='number'&&Number.isSafeInteger(input))input=String(input);
 if(typeof input!=='string'||input.length>60)return null;
 let s=input.trim().replace(/[\s().-]/g,'');
 if(/^00\d+$/.test(s))s='+'+s.slice(2);
 if(/^0[6-9]\d{9}$/.test(s))s=s.slice(1);
 if(/^[6-9]\d{9}$/.test(s))s='+91'+s;
 if(/^91[6-9]\d{9}$/.test(s))s='+'+s;
 if(!/^\+[1-9]\d{7,14}$/.test(s))return null;
 if(s.startsWith('+91')&&!/^\+91[6-9]\d{9}$/.test(s))return null;
 return s;
}
export function headerGuess(rows:string[][]){return !(rows[0]??[]).some(normalizePhone)&&(rows[0]??[]).some(v=>fields.some(f=>aliases[f].includes(key(v))));}
// Scan every data row; use actual values to corroborate recognised headings.
export function phoneColumnCandidates(rows:string[][],header:boolean){
 const scores:number[]=[];
 for(let r=header?1:0;r<rows.length;r++){
   const row=rows[r];
   for(let col=0;col<row.length;col++){
     if(normalizePhone(row[col]))scores[col]=(scores[col]??0)+1;
   }
 }
 return Array.from({length:scores.length},(_,column)=>({column,valid:scores[column]??0})).filter(x=>x.valid>0);
}
export function detectMapping(rows:string[][],header:boolean):Mapping{
 const m=Object.fromEntries(fields.map(f=>[f,f!=='phone'&&header?(rows[0]??[]).findIndex(v=>aliases[f].includes(key(v))):-1])) as Mapping;
 const candidates=phoneColumnCandidates(rows,header);
 // A single recognised heading with valid values can distinguish it from unrelated numeric columns.
 const named=header?candidates.filter(c=>aliases.phone.includes(key(rows[0]?.[c.column]??''))):[];
 if(named.length===1)m.phone=named[0].column;
 else if(named.length===0&&candidates.length===1){
   const heading=header?key(rows[0]?.[candidates[0].column]??''):'';
   if(!['rollnumber','rollno','studentid','registrationnumber','admissionnumber','enrollmentnumber'].includes(heading))m.phone=candidates[0].column;
 }
 // The same source column cannot silently map to phone and a second field.
 if(m.phone>=0)for(const f of fields)if(f!=='phone'&&m[f]===m.phone)m[f]=-1;
 return m;
}
export function mappedRows(rows:string[][],m:Mapping,header:boolean):Row[]{
 if(m.phone<0)return [];
 return rows.slice(header?1:0).filter(r=>r.some(v=>v.trim())).map(r=>Object.fromEntries(fields.map(f=>[f,(r[m[f]]??'').trim()])) as Row);
}
export function parseRows(raw:unknown):Row[]{
 if(!Array.isArray(raw)||raw.length<1||raw.length>10000)throw Error('Import 1–10,000 rows at a time.');
 return raw.map(r=>{
 if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).some(k=>!fields.includes(k as Field)))throw Error('Invalid contact fields.');
 return Object.fromEntries(fields.map(f=>{const v=r[f]??'';if(typeof v!=='string'||v.length>(f==='phone'?60:160)||v.includes('\0'))throw Error('Invalid or oversized field.');return [f,v.trim()]})) as Row;
 });
}
export type Rejection={row:number;phone:string;reason:string};
export function inspectRows(rows:Row[],existing:ReadonlySet<string>=new Set()){
 const seen=new Set(existing),accepted:Row[]=[],rejected:Rejection[]=[];let valid=0,invalid=0,duplicates=0;
 rows.forEach((r,i)=>{const phone=normalizePhone(r.phone);if(!phone||fields.some(f=>typeof r[f]!=='string'||r[f].length>(f==='phone'?60:160)||r[f].includes('\0'))){invalid++;rejected.push({row:i+1,phone:r.phone,reason:!phone?'Invalid mobile number':'Invalid or oversized contact field'});return;}valid++;
 if(seen.has(phone)){duplicates++;rejected.push({row:i+1,phone,reason:'Duplicate contact'});return;}seen.add(phone);accepted.push({...r,phone});});
 return {total:rows.length,valid,invalid,duplicates,accepted,rejected};
}
export async function downloadTemplate(){const x=await import('xlsx'),b=x.utils.book_new(),s=x.utils.aoa_to_sheet([fields.map(f=>labels[f])]);s['!cols']=[{wch:22},{wch:25},{wch:30},{wch:18},{wch:18}];x.utils.book_append_sheet(b,s,'Audience');x.writeFile(b,'SiliQuanta-WhatsApp-Audience.xlsx');}
export function safeCsvCell(v:unknown){const s=String(v??'');return '"'+(/^[\s]*[=+\-@\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';}
export function csv(rows:unknown[][]){return rows.map(r=>r.map(safeCsvCell).join(',')).join('\r\n');}
