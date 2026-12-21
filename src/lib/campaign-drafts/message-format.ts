import {isBrandedBody,renderBrandedHtml,LOGO_CID,BANNER_CID} from './branded-template';
import {LOGO_PNG,BANNER_PNG} from './brand-assets';
import type {SendMailOptions} from 'nodemailer';

export function formatCampaignMessage(body:string,link:string,test:boolean,attachment?:Buffer):Pick<SendMailOptions,'text'|'html'|'attachments'|'headers'> {
  const branded=isBrandedBody(body);
  const attachments:NonNullable<SendMailOptions['attachments']>=[];
  if(branded)attachments.push(
    {filename:'SiliQuanta-logo.png',content:Buffer.from(LOGO_PNG,'base64'),contentType:'image/png',contentDisposition:'inline',cid:LOGO_CID},
    {filename:'placement-assistance.png',content:Buffer.from(BANNER_PNG,'base64'),contentType:'image/png',contentDisposition:'inline',cid:BANNER_CID});
  if(attachment)attachments.push({filename:'SiliQuanta-brochure.pdf',content:attachment,contentType:'application/pdf'});
  return {
    text:body+(test?'\n\nThis is a delivery test.':'\n\nUnsubscribe from marketing emails: '+link),
    ...(branded?{html:renderBrandedHtml(test?{kind:'test'}:{kind:'campaign',unsubscribeUrl:link})}:{}),
    ...(attachments.length?{attachments}:{}),
    ...(test?{}:{headers:{'List-Unsubscribe':'<'+link+'>','List-Unsubscribe-Post':'List-Unsubscribe=One-Click'}})
  };
}
