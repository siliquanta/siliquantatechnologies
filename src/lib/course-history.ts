export const courseListHref='/admin/catalog?view=courses';

// Never use history.back for direct entries, other tabs, other pages, or
// browsers that cannot verify the immediately previous same-origin entry.
export function wasImmediatelyAtCourseList(previous:string|undefined,origin:string){
 if(!previous)return false;
 try{
  const url=new URL(previous);
  if(url.origin!==origin||url.pathname!=='/admin/catalog'||url.hash)return false;
  const keys=[...url.searchParams.keys()];
  return keys.length===0||(keys.length===1&&keys[0]==='view'&&url.searchParams.get('view')==='courses');
 }catch{return false}
}
