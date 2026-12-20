export const MEETING_URL_LIMIT=2048;

/** undefined means omitted or invalid; null means an explicitly cleared link. */
export function readMeetingUrl(value:unknown):string|null|undefined{
 if(typeof value!=='string')return undefined;
 const text=value.trim();
 if(!text)return null;
 if(text.length>MEETING_URL_LIMIT||!/^https:\/\/[^/\\\s?#]+/i.test(text)||/[\s\\\x00-\x1f\x7f]/u.test(text))return undefined;
 try{
  const url=new URL(text);
  if(url.protocol!=='https:'||!url.hostname||url.username||url.password||url.href.length>MEETING_URL_LIMIT)return undefined;
  return url.href;
 }catch{return undefined}
}
