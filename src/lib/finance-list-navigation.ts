const filters=['q','state','size','listSort','listDir','lf_title','lf_agreed_rupees','lf_paid_rupees','lf_balance_rupees'] as const;
export type FinanceListSearch=Partial<Record<(typeof filters)[number]|'page',string|string[]>>;

export function financeListParams(search:FinanceListSearch,page?:number){
 const params=new URLSearchParams();
 for(const key of filters){
  const value=search[key];
  if(typeof value!=='string'||!value)continue;
  if(key==='state'&&!['pending','paid','unset'].includes(value))continue;
  if(key==='size'&&!['10','25','50','100'].includes(value))continue;
  if(key==='listDir'&&!['asc','desc'].includes(value))continue;
  if(key==='listSort'&&!['display_name','title','agreed_rupees','paid_rupees','balance_rupees','fee_state'].includes(value))continue;
  params.set(key,value.slice(0,key==='q'?100:160));
 }
 const index=page??(typeof search.page==='string'&&/^[1-9][0-9]{0,5}$/.test(search.page)?Number(search.page):1);
 if(Number.isSafeInteger(index)&&index>1&&index<=100000)params.set('page',String(index));
 return params;
}

export function financeListHref(search:FinanceListSearch){
 const params=financeListParams(search);
 return '/admin/finance'+(params.size?'?'+params.toString():'');
}

export function financeStudentHref(student:{course:string;batch:string;student:string;tab?:string},search:FinanceListSearch,page?:number){
 const params=financeListParams(search,page);
 for(const [key,value] of Object.entries(student))if(value!==undefined)params.set(key,value);
 return '/admin/finance/student?'+params.toString();
}
