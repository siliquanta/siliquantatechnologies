import 'server-only';
import {db} from './db';
import {getListOptions,listPageCount,type ListParams,type ListColumn,type ListState} from './portal-list-model';
/** Wrap an already permission-scoped SELECT, with no ORDER BY/LIMIT at its outer level.
 * Only the caller's declared keys can be sorted or filtered. All user values are bound.
 * Count and page use one database snapshot, including empty or out-of-range requests.
 */
export function readPortalList(params:ListParams,columns:ListColumn[],defaultSort:string,defaultDirection:'asc'|'desc'='asc',defaultSize=25){
 const options=getListOptions(params,columns,defaultSort,defaultDirection,defaultSize);
 const numeric=!!columns.find(c=>c.key===options.sort)?.numeric;
 return async(strings:TemplateStringsArray,...values:any[]):Promise<{rows:Record<string,any>[];state:ListState}>=>{
 const parts=[...strings];parts[0]='WITH list_base AS ('+parts[0];parts[parts.length-1]+=')';
 const append=async(t:TemplateStringsArray,...args:any[])=>{
 const joined=[...parts];joined[joined.length-1]+=t[0];joined.push(...t.slice(1));
 const raw=Object.assign(joined,{raw:[...joined]}) as unknown as TemplateStringsArray;
 return db()(raw,...values,...args);
 };
 const result=await append`, list_filtered AS (
 SELECT b.* FROM list_base b WHERE NOT EXISTS(
 SELECT 1 FROM jsonb_each_text(${JSON.stringify(options.filters)}::jsonb) f
 WHERE CASE WHEN f.key=ANY(${options.exact}::text[]) THEN lower(coalesce(to_jsonb(b)->>((${JSON.stringify(options.filterKeys)}::jsonb)->>f.key),''))<>lower(f.value) ELSE strpos(lower(coalesce(to_jsonb(b)->>((${JSON.stringify(options.filterKeys)}::jsonb)->>f.key),'')),lower(f.value))=0 END)
 ), list_stats AS (SELECT count(*)::int AS total FROM list_filtered),
 list_ranked AS (
 SELECT b.*,row_number() OVER (ORDER BY
 CASE WHEN ${numeric} AND ${options.direction}='asc' AND (to_jsonb(b)->>(${options.sort}::text)) ~ '^-?[0-9]+(\\.[0-9]+)?$' THEN (to_jsonb(b)->>(${options.sort}::text))::numeric END ASC NULLS LAST,
 CASE WHEN ${numeric} AND ${options.direction}='desc' AND (to_jsonb(b)->>(${options.sort}::text)) ~ '^-?[0-9]+(\\.[0-9]+)?$' THEN (to_jsonb(b)->>(${options.sort}::text))::numeric END DESC NULLS LAST,
 CASE WHEN NOT ${numeric} AND ${options.direction}='asc' THEN lower(to_jsonb(b)->>(${options.sort}::text)) END ASC NULLS LAST,
 CASE WHEN NOT ${numeric} AND ${options.direction}='desc' THEN lower(to_jsonb(b)->>(${options.sort}::text)) END DESC NULLS LAST,
 CASE WHEN (to_jsonb(b)->>'id') ~ '^[0-9]+ FROM list_filtered b
 ), list_slice AS (
 SELECT * FROM list_ranked ORDER BY _list_rank LIMIT ${options.size}
 OFFSET (SELECT (least(${options.page},greatest(1,ceil(total::numeric/${options.size})::int))-1)*${options.size} FROM list_stats)
 )
 SELECT total,coalesce((SELECT jsonb_agg(to_jsonb(r)-'_list_rank' ORDER BY r._list_rank) FROM list_slice r),'[]'::jsonb) AS records FROM list_stats`;
 const total=Number(result[0]?.total||0),page=Math.min(options.page,listPageCount(total,options.size));
 return {rows:result[0]?.records||[],state:{...options,page,total,params:Object.fromEntries(Object.entries(params).filter(([k,v])=>typeof v==='string'))}};
 };
}
 THEN (to_jsonb(b)->>'id')::numeric END DESC NULLS LAST,to_jsonb(b)->>'id') AS _list_rank FROM list_filtered b
 ), list_slice AS (
 SELECT * FROM list_ranked ORDER BY _list_rank LIMIT ${options.size}
 OFFSET (SELECT (least(${options.page},greatest(1,ceil(total::numeric/${options.size})::int))-1)*${options.size} FROM list_stats)
 )
 SELECT total,coalesce((SELECT jsonb_agg(to_jsonb(r)-'_list_rank' ORDER BY r._list_rank) FROM list_slice r),'[]'::jsonb) AS records FROM list_stats`;
 const total=Number(result[0]?.total||0),page=Math.min(options.page,listPageCount(total,options.size));
 return {rows:result[0]?.records||[],state:{...options,page,total,params}};
 };
}
