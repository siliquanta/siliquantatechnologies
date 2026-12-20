import {db} from '../../../../lib/db';
import {blogCoverResponse} from '../../../../lib/blog-cover-response';

export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 if(slug.length>120||!(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))||!process.env.DATABASE_URL)return blogCoverResponse();
 const [row]=await db()`SELECT c.image_data FROM siliquanta.blog_custom_covers c JOIN siliquanta.blog_posts p ON p.id=c.post_id
  WHERE p.slug=${slug} AND p.status='published' AND p.published_at<=now()`;
 return blogCoverResponse(row?.image_data);
}
