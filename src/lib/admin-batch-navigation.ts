import type {ListParams} from './portal-list-model';

export const adminAllBatchesHref='/admin/learning?view=batches';

const legacyListKeys=['listSort','listDir','size','page','lf_title','lf_course_slug','lf_starts_on','lf_schedule','lf_students','lf_lifecycle','lf_visibility'] as const;

export function adminBatchInventoryHref(previous?:ListParams){
 const params=new URLSearchParams({view:'batches'});
 for(const key of legacyListKeys){
  const value=previous?.[key];
  if(typeof value==='string'&&value.trim())params.set(key,value.trim().slice(0,160));
 }
 return '/admin/learning?'+params;
}
