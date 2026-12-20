import Link from 'next/link';
import {redirect} from 'next/navigation';
import {admin} from '../../../lib/admin';
import {db} from '../../../lib/db';
import {categories,covers,formatDate,type Post} from '../../../lib/blog';
import BlogEditorDialog from '../../../components/admin/blog-editor-dialog';
import {Status} from '../../../components/admin/ui';
import PortalList from '../../../components/lms/portal-list';
import ListPageHeading from '../../../components/lms/list-page-heading';
import {readPortalList} from '../../../lib/portal-list-query';
import {listFilters,type ListColumn,type ListParams} from '../../../lib/portal-list-model';
import '../../blog.css';
import './article-editor.css';
export const dynamic='force-dynamic';export const metadata={title:'Blog management',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<ListParams>}){
 if(!await admin())redirect('/admin');
 const raw=await searchParams,{article,...p}=raw,sql=db();
 const allowed=['lf_title','lf_status','lf_category','lf_published_at','lf_updated_at','listSort','listDir','page','size'];
 const editHref=(id?:string)=>{
  const query=new URLSearchParams();
  for(const key of allowed){const value=p[key];if(typeof value==='string'&&value)query.set(key,value.slice(0,160))}
  if(id)query.set('article',id);
  return '/admin/blogs'+(query.size?'?'+query:'');
 };
 const columns:ListColumn[]=[{key:'title',label:'Article title'},{key:'status',label:'Status',exact:true},{key:'category',label:'Category',exact:true},{key:'published_at',label:'Published on'},{key:'updated_at',label:'Last updated',defaultHidden:true},{key:'actions',label:'Actions',action:true}];
 const [{rows,state},details]=await Promise.all([
  readPortalList(p,columns,'updated_at','desc')`SELECT id::text,slug,title,category,status,published_at::text,updated_at::text FROM siliquanta.blog_posts`,
  article&&/^[1-9]\d{0,17}$/.test(article)?sql`SELECT id::text,slug,title,excerpt,body,category,cover,status,published_at::text,updated_at::text,version,author_name,author_role,reviewer_name,reviewed_at::text,references_text AS references,review_required,EXISTS(SELECT 1 FROM siliquanta.blog_custom_covers c WHERE c.post_id=blog_posts.id AND c.image_data IS NOT NULL) AS has_custom_cover FROM siliquanta.blog_posts WHERE id=${article}::bigint`:Promise.resolve([])
 ]);
 const post=details[0] as Post|undefined;
 return <><ListPageHeading title="Blogs" count={state.total} description="Create, edit and publish articles on the public website."><Link id="sq-blog-create" className="button small" href={editHref("new")} scroll={false}>+ Create article</Link></ListPageHeading><PortalList listKey="admin-blogs" title="All articles" columns={columns} server={state} filters={listFilters(columns,[{key:'lf_title',label:'Article title',defaultVisible:true},{key:'lf_status',label:'Status',kind:'select',defaultVisible:true,options:['draft','published','archived'].map(v=>({value:v,label:v[0].toUpperCase()+v.slice(1)}))},{key:'lf_category',label:'Category',kind:'select',defaultVisible:true,options:categories.map(v=>({value:v,label:v}))}])} toolbar={<Link className="sq-list-outline" href="/blogs" target="_blank">View public blogs</Link>} rows={rows.map(r=>({id:r.id,actionLabel:r.title,cells:[<Link className="aw-textlink" id={'sq-blog-title-'+r.id} href={editHref(r.id)} scroll={false}>{r.title}</Link>,<Status value={r.status}/>,r.category,r.published_at?formatDate(r.published_at):'Not published',formatDate(r.updated_at),<><Link className="aw-secondary" href={editHref(r.id)} scroll={false}>Edit article</Link>{r.status==='published'&&<Link className="aw-secondary" href={'/blogs/'+r.slug} target="_blank">View public article</Link>}</>]}))} emptyTitle="No matching articles" emptyDescription="Create an article or change your filters."/>{(article==='new'||post)&&<BlogEditorDialog key={article} post={post} categories={categories} covers={covers} returnHref={editHref()} focusId={post?'sq-blog-title-'+post.id:'sq-blog-create'}/>}</>
}
