export const BLOG_SLUG_MAX_LENGTH=120;

export function blogSlugCandidates(title:string,fallbackSuffix:string){
 const base=title.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'article';
 function withSuffix(suffix:string){
  return (base.slice(0,BLOG_SLUG_MAX_LENGTH-suffix.length).replace(/-+$/,'')||'article')+suffix;
 }
 return [withSuffix(''),...Array.from({length:99},(_,i)=>withSuffix('-'+(i+2))),withSuffix('-'+fallbackSuffix)];
}
