import {admin} from '../../../../../lib/admin';
import {db} from '../../../../../lib/db';
import {blogCoverResponse} from '../../../../../lib/blog-cover-response';

export const dynamic='force-dynamic';
export const runtime='nodejs';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 const user=await admin(),{id}=await params;
 if(!user||!/^[1-9]\d{0,17}$/.test(id))return blogCoverResponse();
 const [row]=await db()`SELECT image_data FROM siliquanta.blog_custom_covers WHERE post_id=${id}::bigint`;
 return blogCoverResponse(row?.image_data);
}
