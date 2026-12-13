export type ListColumn={key:string;label:string;numeric?:boolean;locked?:boolean;action?:boolean;filterParam?:string;sortOnly?:boolean;exact?:boolean;filterKey?:string;defaultHidden?:boolean};
export type ListFilter={key:string;label:string;kind?:'text'|'select'|'date';options?:{value:string;label:string}[];placeholder?:string;defaultVisible?:boolean;wide?:boolean};
export type ListParams=Record<string,string|undefined>;
export const LIST_SIZES=[10,25,50,100] as const;
export function getListOptions(p:ListParams,columns:ListColumn[],defaultSort:string,defaultDirection:'asc'|'desc'='asc',defaultSize=25){
 const sortable=columns.filter(c=>!c.action);
 const sort=sortable.find(c=>c.key===p.listSort)?.key??defaultSort;
 const direction=p.listDir==='asc'||p.listDir==='desc'?p.listDir:defaultDirection;
 const size=LIST_SIZES.find(s=>String(s)===p.size)??defaultSize;
 const page=Math.max(1,Math.min(100000,parseInt(p.page||'1',10)||1));
 const filters=Object.fromEntries(sortable.filter(c=>!c.filterParam&&!c.sortOnly).map(c=>[c.key,(typeof p['lf_'+c.key]==='string'?p['lf_'+c.key]!:'').trim().slice(0,160)]).filter(([,v])=>v));
 const exact=sortable.filter(c=>c.exact).map(c=>c.key);const filterKeys=Object.fromEntries(sortable.map(c=>[c.key,c.filterKey||c.key]));return {sort,direction,size,page,filters,exact,filterKeys};
}
export type ListOptions=ReturnType<typeof getListOptions>;
export type ListState=ListOptions&{total:number;params:ListParams};
export function listPageCount(total:number,size:number){return Math.max(1,Math.ceil(total/size))}
export function listRange(total:number,page:number,size:number){return {start:total?(page-1)*size+1:0,end:Math.min(total,page*size)}}
export function listFilters(columns:ListColumn[],extra:ListFilter[]=[]):ListFilter[]{return [...extra,...columns.filter(c=>!c.action&&!c.filterParam&&!c.sortOnly&&!extra.some(f=>f.key==='lf_'+c.key)).map(c=>({key:'lf_'+c.key,label:c.label,placeholder:c.label}))]}
