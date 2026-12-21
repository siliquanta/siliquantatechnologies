import type {Row} from './import';
export type Consent={at:string;source:string};
export type Contact=Row&{consent:Consent|null;optOut:string|null;lastInbound:string|null;status:'new'|'interested'|'follow-up'|'closed';remindAt:string|null};
export const website='https://www.siliquantatechnologies.com/',enquiry=website+'enquiry';
export function eligible(c:Contact){return !!c.consent&&!c.optOut}
