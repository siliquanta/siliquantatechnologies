const leadList='/admin/enquiries';
type Search=Record<string,string|string[]|undefined>;
const listKeys=['q','status','stage','source','priority','due','course','from','to','archive','sort','page','size','listSort','listDir'];

function leadListQuery(search:Search,page?:number){
 const qs=new URLSearchParams();
 for(const key of listKeys){
  const value=search[key];
  if(typeof value==='string'&&value.length<=200)qs.set(key,value);
 }
 if(page!==undefined){
  if(page>1)qs.set('page',String(page));
  else qs.delete('page');
 }
 return qs.size?'?'+qs.toString():'';
}

export function leadDetailHref(id:string,search:Search,page:number){
 return leadList+'/'+encodeURIComponent(id)+leadListQuery(search,page);
}

export function leadListHref(search:Search){
 return leadList+leadListQuery(search);
}

export function validLeadId(id:string){
 return /^[1-9][0-9]{0,18}$/.test(id)&&(id.length<19||id<='9223372036854775807');
}
