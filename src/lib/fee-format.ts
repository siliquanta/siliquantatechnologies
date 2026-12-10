export function money(paise:string|number){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(paise)/100)}
export function toPaise(input:string){if(!/^\d{1,8}(\.\d{1,2})?$/.test(input))return null;const [whole,fraction='']=input.split('.');const n=Number(whole)*100+Number(fraction.padEnd(2,'0'));return n<=1000000000?n:null}
