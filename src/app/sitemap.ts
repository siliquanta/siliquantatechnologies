import type {MetadataRoute} from 'next';
import {getCourses} from '../lib/catalog';
import {siteURL} from '../lib/site-url';
import {blogArchiveHref,blogSitemap,categories} from '../lib/blog';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
  const base=siteURL();
  if(!base||process.env.VERCEL_ENV==='preview'||process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1')return [];
  const [posts,courses]=await Promise.all([blogSitemap(),getCourses()]);
  const bySlug=new Map(posts.map(post=>[post.slug,post.updated_at]));
  const activeCategories=categories.filter(category=>posts.some(post=>post.category===category));
  const paths=['/','/events','/resources','/blogs',...activeCategories.map(category=>blogArchiveHref(category)),'/courses','/curriculum','/admissions','/about','/contact','/enquiry','/privacy',...courses.map(c=>'/courses/'+c.slug),...posts.map(post=>'/blogs/'+post.slug)];
  return paths.map(path=>{
    const lastModified=path.startsWith('/blogs/')?bySlug.get(path.slice('/blogs/'.length)):undefined;
    return {url:new URL(path,base).href,...(lastModified?{lastModified}:{})};
  });
}
