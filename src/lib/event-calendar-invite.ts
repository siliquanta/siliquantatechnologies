export const EVENT_CALENDAR_MAX_BYTES=65536;

function instant(value:string,zone:string|null):number|null{
 const m=/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/i.exec(value);
 if(!m)return null;
 const [,year,month,day,hour,minute,second,z]=m;
 if((z&&zone)||(!z&&zone!=='asia/kolkata'&&zone!=='asia/calcutta'))return null;
 const local=year+'-'+month+'-'+day+'T'+hour+':'+minute+':'+second;
 const utcCheck=new Date(local+'Z');
 if(!Number.isFinite(+utcCheck)||utcCheck.toISOString().slice(0,19)!==local)return null;
 return +new Date(local+(z?'Z':'+05:30'));
}

/** A single non-recurring invite with no embedded timezone definitions, alarms or attachments. */
export async function parseEventCalendar(file:File,starts:Date):Promise<{ok:true;text:string}|{ok:false;message:string}>{
 const bad=(message:string)=>({ok:false,message} as const);
 if(!/\.ics$/i.test(file.name)||file.size<1||file.size>EVENT_CALENDAR_MAX_BYTES)
  return bad('Choose an .ics file no larger than 64 KB.');
 let text:string;
 try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}
 catch{return bad('Use an .ics file encoded as UTF-8.')}
 if(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]|\r(?!\n)/u.test(text))return bad('The calendar file contains invalid characters.');
 const lines=text.replace(/\r\n/g,'\n').replace(/\n[ \t]/g,'').trimEnd().split('\n');
 const stack:string[]=[];let eventCount=0,version=false;
 const dateFields=new Map<string,number>();const required=new Set<string>();
 for(const line of lines){
  const colon=line.indexOf(':');
  if(colon<1)return bad('The calendar file format is not supported.');
  const [head,...params]=line.slice(0,colon).split(';'),key=head.toUpperCase(),value=line.slice(colon+1);
  const level=stack.at(-1);
  if(!/^[A-Z0-9-]+$/.test(key))return bad('The calendar file format is not supported.');
  if(key==='BEGIN'){
   const component=value.toUpperCase();
   if(params.length||(component==='VCALENDAR'?(stack.length!==0||eventCount!==0):component!=='VEVENT'||level!=='VCALENDAR'||eventCount!==0))
    return bad('Upload one event without embedded time zones, alarms, or other components. UTC exports work best.');
   if(component==='VEVENT')eventCount++;
   stack.push(component);continue;
  }
  if(key==='END'){
   if(params.length||level!==value.toUpperCase())return bad('The calendar file format is not supported.');
   stack.pop();continue;
  }
  if(!level)return bad('The calendar file format is not supported.');
  if(['ATTACH','RRULE','RDATE','EXDATE','EXRULE','RECURRENCE-ID','DURATION'].includes(key))
   return bad('Use a single non-recurring session with no attachments and an explicit end time if needed.');
  if(key==='METHOD'&&(!['PUBLISH','REQUEST'].includes(value.toUpperCase())||level!=='VCALENDAR'))
   return bad('Use a new calendar invitation, not a reply or cancellation.');
  if(level==='VCALENDAR'&&key==='VERSION'){
   if(version||value!=='2.0')return bad('Use an iCalendar 2.0 invitation.');
   version=true;
  }
  if(level==='VEVENT'){
   if(key==='UID'){if(params.length||!value.trim()||required.has(key))return bad('The calendar must contain one event identifier.');required.add(key)}
   if(['DTSTART','DTEND','DTSTAMP'].includes(key)){
    if(dateFields.has(key))return bad('Use a single start and end time.');
    const zoneParam=params.find(x=>/^TZID=/i.test(x));
    if(params.some(x=>x!==zoneParam&&x.toUpperCase()!=='VALUE=DATE-TIME')||params.filter(x=>/^TZID=/i.test(x)).length>1)return bad('Use UTC or Asia/Kolkata calendar times.');
    const zone=zoneParam?.slice(5).replace(/^"([^"]+)"$/,'$1').toLowerCase()??null;
    const ms=instant(value,zone);
    if(ms===null||(key==='DTSTAMP'&&!/Z$/i.test(value)))return bad('Use UTC or Asia/Kolkata calendar times.');
    dateFields.set(key,ms);
   }
  }
 }
 if(stack.length||eventCount!==1||!version||!required.has('UID')||!dateFields.has('DTSTAMP'))
  return bad('Upload a complete iCalendar 2.0 file with one session.');
 const start=dateFields.get('DTSTART'),end=dateFields.get('DTEND');
 if(start!==+starts)return bad('The calendar start time does not match the session start (IST).');
 if(end!==undefined&&end<=start)return bad('The calendar end time must be after the start.');
 return {ok:true,text};
}
