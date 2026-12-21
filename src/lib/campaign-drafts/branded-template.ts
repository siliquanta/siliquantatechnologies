import {LOGO_PNG,BANNER_PNG,HEADER_PNG} from './brand-assets';
export type InlineImage={png:string;alt:string};
export type Branding={version:1;logo:InlineImage|null;banner:InlineImage|null};
export const MAX_IMAGE_BYTES=300*1024;
export const MAX_IMAGE_BASE64=Math.ceil(MAX_IMAGE_BYTES/3)*4;
export const BRANDED_SUBJECT='Build Your Semiconductor Career with Siliquanta Technologies';
export const BRANDED_BODY="Hello,\n\nWarm greetings from Siliquanta Technologies!\n\nAre you an ECE or EEE student or graduate looking to build a career in the semiconductor industry?\n\nWe help aspiring engineers transform their academic knowledge into practical, industry-ready skills through our specialized VLSI training programmes.\n\nExplore our programmes:\n- VLSI Physical Design\n- Design Verification\n- Analog & Custom IC Layout Design\n\nWhy choose Siliquanta?\n- Affordable training programmes\n- Hands-on EDA tool training\n- Industry-oriented curriculum and practical projects\n- One-on-one mentorship and continuous doubt-clearing support\n\nTake the next step towards your semiconductor career!\n\nExplore our programmes:\nhttps://www.siliquantatechnologies.com/\n\nHave questions about our courses, fees or training? Simply reply to this email. Our team will be happy to assist you.\n\nWarm regards,\nTeam Siliquanta Technologies\n\nPhone: +91 72077 41779\nEmail: enquiries@siliquantatechnologies.com\n\nTurn Logic Into Design.";
export const LOGO_CID='official-logo@siliquantatechnologies.com';
export const BANNER_CID='placement-banner@siliquantatechnologies.com';
export const DEFAULT_BRANDING:Branding={version:1,logo:{png:LOGO_PNG,alt:'SiliQuanta — Turn Logic Into Design'},banner:{png:BANNER_PNG,alt:'100% Placement Assistance — Dedicated Career Support: Technical interview preparation, weekly mock interviews, career guidance and placement support.'}};
export const DEFAULT_HEADER_BRANDING:Branding={version:1,logo:null,banner:{png:HEADER_PNG,alt:'SiliQuanta — Turn Logic Into Design. 100% Placement Assistance — Dedicated Career Support: Technical interview preparation, weekly mock interviews, career guidance and placement support.'}};
export const EMPTY_BRANDING:Branding={version:1,logo:null,banner:null};
const BASE64=/^[A-Za-z0-9+/]+={0,2}$/;
export function validInlineImage(value:unknown):value is InlineImage{
  if(!value||typeof value!=='object')return false;
  const v=value as InlineImage;
  return typeof v.png==='string'&&v.png.length<=MAX_IMAGE_BASE64&&v.png.length%4===0&&v.png.startsWith('iVBORw0KGgo')&&BASE64.test(v.png)&&typeof v.alt==='string'&&v.alt.trim().length>0&&v.alt.length<=400&&!/[\u0000-\u001f\u007f]/.test(v.alt);
}
export function validBranding(value:unknown):value is Branding{
  if(!value||typeof value!=='object')return false;
  const v=value as Branding;
  return v.version===1&&(v.logo===null||validInlineImage(v.logo))&&(v.banner===null||validInlineImage(v.banner));
}
const SHELL="<!doctype html>\n<html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>Siliquanta Technologies</title></head>\n<body style=\"margin:0;padding:0;background:#ffffff;color:#202124;font-family:Arial,Helvetica,sans-serif;\">\n<table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" border=\"0\" style=\"width:100%;border-collapse:collapse;background:#ffffff;\">\n<tr><td align=\"center\">\n<!--[if mso]><table role=\"presentation\" width=\"620\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\"><tr><td><![endif]-->\n<table role=\"presentation\" width=\"100%\" cellspacing=\"0\" cellpadding=\"0\" border=\"0\" style=\"width:100%;max-width:620px;border-collapse:collapse;\">\n__IMAGES__\n<tr><td style=\"padding:0 20px 24px;font:16px/1.6 Arial,Helvetica,sans-serif;color:#202124;overflow-wrap:break-word;\">\n__MESSAGE__\n__FOOTER__\n</td></tr>\n</table>\n<!--[if mso]></td></tr></table><![endif]-->\n</td></tr></table></body></html>\n";
const APPROVED_MESSAGE="<p style=\"margin:0 0 16px;\">Hello,</p>\n<p style=\"margin:0 0 16px;\"><strong>Warm greetings from Siliquanta Technologies!</strong></p>\n<p style=\"margin:0 0 16px;\">Are you an ECE or EEE student or graduate looking to build a career in the semiconductor industry?</p>\n<p style=\"margin:0 0 16px;\">We help aspiring engineers transform their academic knowledge into practical, industry-ready skills through our specialized VLSI training programmes.</p>\n<p style=\"margin:0 0 6px;\"><strong>Explore our programmes:</strong></p>\n<ul style=\"padding-left:22px;margin:0 0 20px;\"><li>VLSI Physical Design</li><li>Design Verification</li><li>Analog &amp; Custom IC Layout Design</li></ul>\n<p style=\"margin:0 0 6px;\"><strong>Why choose Siliquanta?</strong></p>\n<ul style=\"padding-left:22px;margin:0 0 20px;\"><li>Affordable training programmes</li><li>Hands-on EDA tool training</li><li>Industry-oriented curriculum and practical projects</li><li>One-on-one mentorship and continuous doubt-clearing support</li></ul>\n<p style=\"margin:0 0 16px;\"><strong>Take the next step towards your semiconductor career!</strong></p>\n<p style=\"margin:0 0 16px;\">Explore our programmes:<br><a href=\"https://www.siliquantatechnologies.com/\" style=\"color:#155fa1;text-decoration:underline;word-break:break-word;\">https://www.siliquantatechnologies.com/</a></p>\n<p style=\"margin:0 0 16px;\">Have questions about our courses, fees or training? Simply reply to this email. Our team will be happy to assist you.</p>\n<p style=\"margin:0 0 16px;\">Warm regards,<br><strong>Team Siliquanta Technologies</strong></p>\n<p style=\"margin:0 0 16px;\">Phone: <a href=\"tel:+917207741779\" style=\"color:#155fa1;\">+91 72077 41779</a><br>Email: <a href=\"mailto:enquiries@siliquantatechnologies.com\" style=\"color:#155fa1;word-break:break-word;\">enquiries@siliquantatechnologies.com</a></p>\n<p style=\"margin:0 0 20px;\"><em>Turn Logic Into Design.</em></p>";
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));
function markup(text:string) {
  // Only escaped text and explicit HTTPS links, never arbitrary user HTML.
  const parts=text.split(/(https:\/\/[^\s<>"']+|\*\*[^*\n]+\*\*)/g);
  return parts.map(part=>{
    if(part.startsWith('**')&&part.endsWith('**'))return '<strong>'+escape(part.slice(2,-2))+'</strong>';
    if(part.startsWith('https://')){try{const u=new URL(part);if(u.protocol==='https:'&&!u.username&&!u.password)return '<a href="'+escape(u.href)+'" style="color:#155fa1;text-decoration:underline;word-break:break-word;">'+escape(part)+'</a>'}catch{}}
    return escape(part);
  }).join('');
}
function messageHtml(body:string){
  if(body.trim().replace(/\r\n/g,'\n')===BRANDED_BODY)return APPROVED_MESSAGE;
  return body.trim().replace(/\r\n/g,'\n').split(/\n\s*\n/).map(block=>{
    const lines=block.split('\n');
    if(lines.every(line=>/^[-•] /.test(line)))return '<ul style="padding-left:22px;margin:0 0 20px;">'+lines.map(line=>'<li>'+markup(line.slice(2))+'</li>').join('')+'</ul>';
    return '<p style="margin:0 0 16px;">'+lines.map(markup).join('<br>')+'</p>';
  }).join('\n');
}
type RenderMode={kind:'preview'}|{kind:'preview-test'}|{kind:'test'}|{kind:'campaign';unsubscribeUrl:string};
export function renderBrandedHtml(mode:RenderMode,body:string,branding:Branding) {
  if(!validBranding(branding))throw new Error('Invalid email branding');
  const preview=mode.kind==='preview'||mode.kind==='preview-test';
  const row=(image:InlineImage|null,kind:'logo'|'banner')=>{
    if(!image)return '';
    const cid=kind==='logo'?LOGO_CID:BANNER_CID;
    const src=preview?'data:image/png;base64,'+image.png:'cid:'+cid;
    const width=kind==='logo'?170:620;
    return '<tr><td align="center" style="padding:'+(kind==='logo'?'10px 0 12px':'0 0 24px')+';background:#ffffff;"><img src="'+src+'" width="'+width+'" alt="'+escape(image.alt)+'" style="display:block;border:0;width:'+(kind==='logo'?'170px':'100%')+';max-width:100%;height:auto;outline:none;text-decoration:none;color:#142a4b;margin:0 auto;" /></td></tr>';
  };
  let footer:string;
  if(mode.kind==='test'||mode.kind==='preview-test')footer='<p style="border-top:1px solid #e0e0e0;margin:16px 0 0;padding-top:14px;font-size:13px;color:#5f6368;">This is a delivery test.</p>';
  else{
    const url=mode.kind==='campaign'?mode.unsubscribeUrl:'#unsubscribe-preview';
    if(mode.kind==='campaign'&&!/^https:\/\/www\.siliquantatechnologies\.com\/api\/campaign-unsubscribe\?token=[A-Za-z0-9_-]{43}$/.test(url))throw Error('Invalid unsubscribe URL');
    footer='<p style="border-top:1px solid #e0e0e0;margin:16px 0 0;padding-top:14px;font-size:13px;color:#5f6368;"><a href="'+url+'" style="color:#5f6368;text-decoration:underline;">Unsubscribe</a></p>';
  }
  return SHELL.replace('__IMAGES__',()=>row(branding.logo,'logo')+row(branding.banner,'banner')).replace('__MESSAGE__',()=>messageHtml(body)).replace('__FOOTER__',()=>footer);
}
