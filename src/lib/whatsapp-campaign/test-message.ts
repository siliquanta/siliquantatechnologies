import {normalizePhone} from './import';
import {validateMedia,type Media,type Template} from './model';
export type TestReceipt={phone:string;state:'simulated';actualSent:0;costPaise:0};
export function simulateTestMessage(input:{phone:string;body:string;confirmed:boolean;media:Media|null;template:Template|null},simulation:boolean):TestReceipt{
 if(simulation!==true)throw Error('Official Meta test number and approval required.');
 if(input.confirmed!==true)throw Error('Confirm this single simulated test.');
 const phone=normalizePhone(input.phone);
 if(!phone)throw Error('Enter a valid single mobile number.');
 if(typeof input.body!=='string'||!input.body.trim()||input.body.length>4096||input.body.includes('\0'))throw Error('Enter valid message text.');
 validateMedia(input.media);
 if(input.template&&input.template.header!==(input.media?.kind??'none'))throw Error('The attachment must match the template header. Select a matching saved draft.');
 // Deliberately pure: no provider calls, persisted records, queue entries, or consent changes.
 return {phone,state:'simulated',actualSent:0,costPaise:0};
}
