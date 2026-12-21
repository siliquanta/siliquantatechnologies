import {renderBrandedHtml,LOGO_CID,BANNER_CID,validBranding,type Branding} from './branded-template';
import type {SendMailOptions} from 'nodemailer';

export function formatCampaignMessage(body:string,link:string,test:boolean,attachment?:Buffer,branding?:Branding|null):Pick<SendMailOptions,'text'|'html'|'attachments'|'headers'>{
  if(branding&&!validBranding(branding))throw Error('Invalid email branding');
  const attachments:NonNullable<SendMailOptions['attachments']>=[];
  if(branding?.logo)attachments.push({filename:'logo.png',content:Buffer.from(branding.logo.png,'base64'),contentType:'image/png',contentDisposition:'inline',cid:LOGO_CID});
  if(branding?.banner)attachments.push({filename:'banner.png',content:Buffer.from(branding.banner.png,'base64'),contentType:'image/png',contentDisposition:'inline',cid:BANNER_CID});
  if(attachment)attachments.push({filename:'SiliQuanta-brochure.pdf',content:attachment,contentType:'application/pdf'});
  const fallback=branding?[branding.logo?.alt,branding.banner?.alt].filter(Boolean).join('\n'):'';
  return {
    text:(fallback?fallback+'\n\n':'')+body+(test?'\n\nThis is a delivery test.':'\n\nUnsubscribe from marketing emails: '+link),
    ...(branding?{html:renderBrandedHtml(test?{kind:'test'}:{kind:'campaign',unsubscribeUrl:link},body,branding)}:{}),
    ...(attachments.length?{attachments}:{}),
    ...(test?{}:{headers:{'List-Unsubscribe':'<'+link+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}})
  };
}
