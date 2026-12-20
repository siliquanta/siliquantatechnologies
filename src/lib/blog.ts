import 'server-only';
import {cache} from 'react';
import {db} from './db';

export const categories=['VLSI fundamentals','Physical design','Design verification','Analog layout','Career guidance','Company updates'] as const;
export type BlogCategory=(typeof categories)[number];
export const covers=['physical-design','design-verification','analog-layout','practice'] as const;
export const blogPageSize=12;

export type Post={id:string;slug:string;title:string;excerpt:string;body:string;category:string;cover:string;status:string;published_at:string|null;updated_at:string;version:number;author_name?:string;author_role?:string;reviewer_name?:string;reviewed_at?:string|null;references?:string;review_required?:boolean;has_custom_cover?:boolean};
export type PostSummary=Pick<Post,'id'|'slug'|'title'|'excerpt'|'category'|'cover'|'has_custom_cover'|'published_at'|'updated_at'>;

export function blogArchiveHref(category='',page=1){
  const q=new URLSearchParams();
  if(category)q.set('category',category);
  if(page>1)q.set('page',String(page));
  return q.size?'/blogs?'+q:'/blogs';
}

export function archiveSelection(params:{category?:string|string[];page?:string|string[]}):{category:BlogCategory|"",page:number,invalid:boolean}{
  const category=categories.find(c=>params.category===c)||'';
  const page=typeof params.page==='string'&&/^\d{1,5}$/.test(params.page)?Number(params.page):1;
  return {
    category,
    page:page>=1&&page<=10000?page:1,
    invalid:(params.category!==undefined&&params.category!==''&&!category)||
      (params.page!==undefined&&(typeof params.page!=='string'||!/^\d{1,5}$/.test(params.page)||page<1||page>10000)),
  };
}

// This is a public-only snapshot for the protected design preview. Production always reads Neon.
const previewPosts = cache(async ():Promise<Post[]> =>
  process.env.VERCEL_ENV==='preview'&&process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1'
    ? (await import('../data/preview-public-blog.json')).default
    : []);

export const publishedPosts=cache(async function publishedPosts(category='',page=1):Promise<{posts:PostSummary[];total:number}>{
  if(!process.env.DATABASE_URL){
    const matching=(await previewPosts()).filter(post=>!category||post.category===category);
    return {posts:matching.slice((page-1)*blogPageSize,page*blogPageSize),total:matching.length};
  }
  const sql=db();
  // One DB round trip, including the total on an empty or out-of-range archive page.
  // Store the posts and total together so pagination never mixes two snapshots.
  const [row]=await sql`
    WITH matching AS MATERIALIZED (
      SELECT id,slug,title,excerpt,category,cover,published_at,updated_at,EXISTS(SELECT 1 FROM siliquanta.blog_custom_covers c WHERE c.post_id=blog_posts.id AND c.image_data IS NOT NULL) AS has_custom_cover
      FROM siliquanta.blog_posts
      WHERE status='published' AND published_at<=now() AND (${category}='' OR category=${category})
    ), visible AS (
      SELECT id::text AS id,slug,title,excerpt,category,cover,has_custom_cover,published_at::text AS published_at,updated_at::text AS updated_at,
             id AS sort_id,published_at AS sort_date
      FROM matching ORDER BY published_at DESC,id DESC
      LIMIT ${blogPageSize} OFFSET ${(page-1)*blogPageSize}
    )
    SELECT (SELECT count(*)::int FROM matching) AS total,
           (SELECT jsonb_agg(to_jsonb(visible)-'sort_id'-'sort_date' ORDER BY sort_date DESC,sort_id DESC) FROM visible) AS posts
  `;
  return {posts:(row?.posts||[]) as PostSummary[],total:Number(row?.total||0)};
});

export const publishedPost=cache(async function publishedPost(slug:string):Promise<Post|null>{
  if(!(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)))return null;
  if(!process.env.DATABASE_URL)return (await previewPosts()).find(post=>post.slug===slug)||null;
  const sql=db();
  const rows=await sql`SELECT id::text,slug,title,excerpt,body,category,cover,published_at::text,updated_at::text,author_name,author_role,reviewer_name,reviewed_at::text,references_text AS references,EXISTS(SELECT 1 FROM siliquanta.blog_custom_covers c WHERE c.post_id=blog_posts.id AND c.image_data IS NOT NULL) AS has_custom_cover FROM siliquanta.blog_posts WHERE slug=${slug} AND status='published' AND published_at<=now() LIMIT 1`;
  return (rows[0] as Post)||null;
});
export async function blogSitemap(){
  if(!process.env.DATABASE_URL)return [];
  const sql=db();
  return await sql`SELECT slug,category,updated_at::text FROM siliquanta.blog_posts WHERE status='published' AND published_at<=now() ORDER BY id`;
}
export function formatDate(value:string|null){return value?new Date(value).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'}):''}
export function readingTime(body:string){return Math.max(1,Math.ceil(body.trim().split(/\s+/).length/200))}
