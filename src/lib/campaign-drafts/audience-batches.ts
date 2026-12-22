/** Each import inserts new recipients in one SQL statement using now().
 * The immutable consent timestamp identifies that upload without a new schema.
 * Existing or suppressed contacts never change their original batch.
 */
export type AudienceContact={email:string;consent_source:string;batch_id:string};
export function groupAudienceBatches(audience:readonly AudienceContact[]){
  const counts=new Map<string,number>();
  for(const row of audience)counts.set(row.batch_id,(counts.get(row.batch_id)??0)+1);
  return Array.from(counts,([id,count])=>({id,count})).sort((a,b)=>b.id.localeCompare(a.id));
}
export function batchRecipients(audience:readonly AudienceContact[],batch:string,query=''){
  if(!batch)return [];
  const term=query.trim().toLowerCase();
  return audience.filter(row=>row.batch_id===batch&&row.email.toLowerCase().includes(term));
}
export function validBatchId(batch:string){
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}Z$/.test(batch)&&Number.isFinite(Date.parse(batch));
}
