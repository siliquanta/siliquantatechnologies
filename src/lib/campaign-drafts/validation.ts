export const EMAIL = /^[a-z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/i;
export function normalizeEmail(value: string) {
  const email = value.trim().toLowerCase();
  return email.length <= 254 && email.split('@')[0].length <= 64 && EMAIL.test(email) && !email.includes('..') ? email : null;
}
export function parseRecipients(value: string) {
  const parts = value.split(/[\r\n,;]+/).map(x=>x.trim()).filter(Boolean);
  if (parts[0]?.toLowerCase()==='email') parts.shift();
  if (parts.length > 2400) throw new Error('At most 2,400 addresses per campaign.');
  const emails = parts.map(normalizeEmail);
  if (emails.some(x=>x===null)) throw new Error('Enter valid email addresses, one per line or a single-column CSV.');
  return [...new Set(emails as string[])];
}
// Extract the email column from a standard comma-delimited CSV, including
// quoted cells, escaped quotes and embedded newlines in non-email fields.
export function parseRecipientCsv(raw: string): string[] {
  const value=raw.replace(/^\uFEFF/,'');
  const rows:string[][]=[];
  let row:string[]=[], cell='', quoted=false, closed=false;
  const endCell=()=>{row.push(cell.trim());cell='';closed=false;};
  const endRow=()=>{endCell();if(row.some(Boolean))rows.push(row);row=[];};
  for(let i=0;i<value.length;i++){
    const c=value[i];
    if(quoted){
      if(c==='"'){
        if(value[i+1]==='"'){cell+='"';i++;}
        else{quoted=false;closed=true;}
      }else cell+=c;
    }else if(c===',')endCell();
    else if(c==='\r'||c==='\n'){if(c==='\r'&&value[i+1]==='\n')i++;endRow();}
    else if(c==='"'){
      if(cell.trim()||closed)throw new Error('Invalid quoted CSV field.');
      cell='';quoted=true;
    }else if(closed){if(!/\s/.test(c))throw new Error('Invalid quoted CSV field.');}
    else cell+=c;
  }
  if(quoted)throw new Error('CSV contains an unclosed quoted field.');
  endRow();
  if(!rows.length)throw new Error('CSV is empty.');
  const header=rows[0].map(x=>x.toLowerCase().replace(/[\s_-]+/g,''));
  const emailIndex=header.findIndex(x=>x==='email'||x==='emailaddress'||x==='emailid');
  const start=emailIndex>=0?1:0;
  if(start===0&&rows.some(r=>r.length!==1))throw new Error('Include an Email column in a multi-column CSV.');
  const index=emailIndex>=0?emailIndex:0;
  const emails:string[]=[];
  for(let i=start;i<rows.length;i++){
    if(rows[i].length!==rows[0].length)throw new Error('CSV row '+(i+1)+' has the wrong number of columns.');
    const email=normalizeEmail(rows[i][index]||'');
    if(!email)throw new Error('Invalid or missing email in CSV row '+(i+1)+'.');
    emails.push(email);
  }
  if(!emails.length)throw new Error('No email addresses found in CSV.');
  return parseRecipients(emails.join('\n'));
}
export function validMessage(subject: string, body: string) {
  return !!subject.trim() && subject.trim().length <= 200 && !/[\u0000-\u001f\u007f]/.test(subject.trim()) &&
    !!body.trim() && Buffer.byteLength(body.trim()) <= 60000 && !body.includes('\0');
}
export function parseSchedule(value: string) {
  if (!value) return new Date();
  // datetime-local is explicitly IST; never interpret in the server timezone.
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error('Invalid date.');
  const date = new Date(value+':00+05:30');
  if (!Number.isFinite(date.getTime()) || new Date(date.getTime()+330*60000).toISOString().slice(0,16)!==value || date.getTime() < Date.now()-60000) throw new Error('Choose a future date and time.');
  return date;
}
