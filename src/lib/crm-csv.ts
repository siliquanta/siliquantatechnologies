// RFC 4180-style parser; bounded input is enforced by the caller. No external dependencies.
export function parseCsv(input:string):string[][]{
 const rows:string[][]=[];let row:string[]=[],field='',quoted=false,closed=false;
 const push=()=>{row.push(field);field='';closed=false};const finish=()=>{push();if(row.some(v=>v.trim()))rows.push(row);row=[]};
 const source=input.replace(/^\uFEFF/,'');
 for(let i=0;i<source.length;i++){const c=source[i];if(quoted){if(c==='"'){if(source[i+1]==='"'){field+='"';i++}else{quoted=false;closed=true}}else field+=c;continue}
 if(c===','){push();continue}if(c==='\r'||c==='\n'){if(c==='\r'&&source[i+1]==='\n')i++;finish();continue}
 if(closed)throw Error('Unexpected text after closing quote');
 if(c==='"'){if(field)throw Error('Unexpected quote');quoted=true}else field+=c}
 if(quoted)throw Error('Unclosed quoted field');if(field||row.length||closed)finish();return rows;
}
export function csvCell(value:unknown){let s=String(value??'');if(/^[\s\uFEFF]*[=+\-@]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}
export function csvText(rows:unknown[][]){return rows.map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n'}
export function isoDay(value:string|undefined){if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const date=new Date(value+'T00:00:00Z');return Number.isFinite(+date)&&date.toISOString().slice(0,10)===value?value:null}

export const LEAD_CSV_HEADERS=['name','email','phone','course','qualification','source','priority','due','note'] as const;
export type LeadImportIssue='format'|'data'|'size';
export function checkLeadFile(name:string,size:number):{ok:false;issue:LeadImportIssue;message:string}|{ok:true}{
 if(!name.toLowerCase().endsWith('.csv'))return {ok:false,issue:'format',message:'This file type is not supported. Save your Excel worksheet as CSV UTF-8 before uploading.'};
 if(size===0)return {ok:false,issue:'size',message:'The file is empty. Add at least one lead to the template.'};
 if(size>100000)return {ok:false,issue:'size',message:'The file exceeds 100 KB. Split your leads into smaller CSV files.'};
 return {ok:true};
}
export function inspectLeadCsv(input:string){
 const fail=(issue:LeadImportIssue,message:string)=>({ok:false as const,issue,message});
 let rows:string[][];try{rows=parseCsv(input)}catch{return fail('format','The CSV has incorrectly formatted cells or quotation marks.')};
 const header=rows.shift()?.map(x=>x.trim().toLowerCase());
 if(!header||!header.includes('name')||(!header.includes('email')&&!header.includes('phone')))return fail('format','The first row must contain the name column and either email or phone. Use the template’s column headings.');
 if(new Set(header).size!==header.length)return fail('format','Some column headings appear more than once. Keep each template heading unique.');
 if(header.some(h=>!LEAD_CSV_HEADERS.some(k=>k===h)))return fail('format','Some column headings are not recognized. Use only the column headings in the template.');
 if(rows.length<1||rows.length>100)return fail('size','Each file must contain 1–100 lead records, excluding the header.');
 const uneven=rows.findIndex(row=>row.length!==header.length);
 if(uneven>=0)return fail('format','Lead record '+(uneven+1)+' has a different number of cells from the header. Check the column alignment.');
 return {ok:true as const,header,rows};
}

/** Import completion is a transaction outcome, not proof that any rows were created. */
export type LeadImportSummary={total:number;imported:number;duplicates:number;outcome:'all-imported'|'partial'|'all-duplicates'};
export function summarizeLeadImport(total:number,imported:number):LeadImportSummary{
 if(!Number.isSafeInteger(total)||total<1||total>100||!Number.isSafeInteger(imported)||imported<0||imported>total)throw new Error('Invalid import counts');
 return {total,imported,duplicates:total-imported,outcome:imported===0?'all-duplicates':imported===total?'all-imported':'partial'};
}
