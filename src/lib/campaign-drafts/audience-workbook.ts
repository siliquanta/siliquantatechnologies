import {parseCsv} from '../crm-csv';
import {MAX_AUDIENCE_ROWS,MAX_COLUMNS,MAX_FILE_BYTES} from './audience-import';
import type * as XLSX from 'xlsx';
export type Workbook={names:string[];sheet:(name:string)=>string[][]};
// Check ZIP directory before reading compressed workbook data. Reject oversized
// expanded files and ZIP64; users can export a smaller worksheet instead.
function checkZip(bytes:Uint8Array){
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let e=bytes.length-22;
 for(;e>=Math.max(0,bytes.length-65557);e--)if(d.getUint32(e,true)===0x06054b50&&e+22+d.getUint16(e+20,true)===bytes.length)break;
 if(e<Math.max(0,bytes.length-65557))throw Error('Invalid XLSX archive.');
 const count=d.getUint16(e+10,true),size=d.getUint32(e+12,true),start=d.getUint32(e+16,true);
 if(count>500||start+size!==e)throw Error('Workbook archive is too large or unsupported.');
 let total=0,p=start;
 for(let i=0;i<count;i++){
   if(p+46>e||d.getUint32(p,true)!==0x02014b50)throw Error('Invalid XLSX archive.');
   total+=d.getUint32(p+24,true);if(total>48*1024*1024)throw Error('Expanded workbook exceeds 48 MB.');
   p+=46+d.getUint16(p+28,true)+d.getUint16(p+30,true)+d.getUint16(p+32,true);
 }
 if(p!==e)throw Error('Invalid workbook directory.');
}
function checkRows(rows:string[][]){
 if(!rows.length)throw Error('This worksheet is empty.');
 if(rows.length>MAX_AUDIENCE_ROWS+1||rows.some(r=>r.length>MAX_COLUMNS))throw Error('Maximum 10,000 records and 64 columns per worksheet.');
 return rows;
}
export async function openWorkbook(filename:string,buffer:ArrayBuffer):Promise<Workbook>{
 if(buffer.byteLength<1||buffer.byteLength>MAX_FILE_BYTES)throw Error('Choose a nonempty file up to 8 MB.');
 const ext=filename.toLowerCase().split('.').pop(),bytes=new Uint8Array(buffer);
 if(ext==='csv'){
   let text:string;
   try{text=new TextDecoder('utf-8',{fatal:true}).decode(buffer)}catch{throw Error('Save your CSV as UTF-8 and retry.')}
   if(text.includes('\0'))throw Error('Invalid CSV file.');
   const rows=checkRows(parseCsv(text));return {names:['CSV'],sheet:()=>rows};
 }
 if(ext!=='xlsx'&&ext!=='xls')throw Error('Choose a CSV, XLSX or XLS file.');
 if(ext==='xlsx'){
   if(bytes[0]!==0x50||bytes[1]!==0x4b)throw Error('File contents do not match XLSX.');checkZip(bytes);
 }else if(![0x09,0xd0].includes(bytes[0]))throw Error('File contents do not match Excel 97–2003 XLS.');
 const lib=await import('xlsx');
 const options:XLSX.ParsingOptions={type:'array',cellFormula:false,cellHTML:false,cellStyles:false,bookVBA:false,cellNF:false,sheetRows:MAX_AUDIENCE_ROWS+2};
 const workbook=lib.read(buffer,{...options,bookSheets:true});const names=workbook.SheetNames;
 if(!names.length||names.length>100)throw Error('No worksheets or too many worksheets.');
 return {names,sheet(name){
   if(!names.includes(name))throw Error('Unknown worksheet.');
   const wb=lib.read(buffer,{...options,sheets:[name]});
   const ws=wb.Sheets[name];if(!ws||!ws['!ref'])throw Error('This worksheet is empty.');
   const range=lib.utils.decode_range(ws['!fullref']??ws['!ref']);
   if(range.e.r-range.s.r+1>MAX_AUDIENCE_ROWS+1||range.e.c-range.s.c+1>MAX_COLUMNS)throw Error('Maximum 10,000 records and 64 columns per worksheet.');
   // Formulas are never evaluated. Use formatted cell text to retain phone formatting.
   const rows=lib.utils.sheet_to_json<unknown[]>(ws,{header:1,raw:false,defval:'',blankrows:false}).map(r=>r.map(v=>String(v??'')));
   return checkRows(rows);
 }};
}
export async function downloadAudienceTemplate(){
 const lib=await import('xlsx'), wb=lib.utils.book_new();
 const ws=lib.utils.aoa_to_sheet([['Email Address','Student Name','Phone Number','College','Branch','Batch']]);
 ws['!cols']=[{wch:34},{wch:23},{wch:19},{wch:28},{wch:16},{wch:16}];
 lib.utils.book_append_sheet(wb,ws,'Audience');lib.writeFile(wb,'SiliQuanta-Audience-Template.xlsx');
}

export async function makeDemoWorkbook(){
 const lib=await import('xlsx'),wb=lib.utils.book_new();
 lib.utils.book_append_sheet(wb,lib.utils.aoa_to_sheet([
 ['Student Name','Email Address','Phone Number','College','Branch','Batch'],
 ['Example Student A','student-a@example.test','0012345678','Example College','ECE','2023'],
 ['Example Student B','student-b@example.test','','Example College','EEE','2022'],
 ['Duplicate','STUDENT-A@example.test','','','',''],
 ['Invalid address','not-an-email','','','',''],
 ['Example Student C','student-c@example.test','','Example College','ECE','2021']
 ]),'ECE and EEE');
 lib.utils.book_append_sheet(wb,lib.utils.aoa_to_sheet([['Student Name','Email Address'],['Example Student D','student-d@example.test']]),'Second worksheet');
 const bytes=lib.write(wb,{type:'array',bookType:'xlsx'});
 return new File([bytes],'Fictional-Audience-Demo.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
