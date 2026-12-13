import Link from 'next/link';
import {redirect} from 'next/navigation';
import {admin} from '../../../lib/admin';
import {db} from '../../../lib/db';
import {categories,covers,formatDate,type Post} from '../../../lib/blog';
import BlogEditor from '../../../components/admin/blog-editor';
import {PageHeading,Status} from '../../../components/admin/ui';
import PortalList from '../../../components/lms/portal-list';
import ListPageHeading from '../../../components/lms/list-page-heading';
import {readPortalList} from '../../../lib/portal-list-query';
import {listFilters,type ListColumn,type ListParams} from '../../../lib/portal-list-model';
import '../../blog.css';
export const dynamic='force-dynamic';export const metadata={title:'Blog management',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:Promise<ListParams>}){
 if(!await admin())redirect('/admin');const p=await searchParams,sql=db();
 if(p.article==='new')return <><PageHeading title="Create article" description="Write an article, review the details and choose its website visibility."><Link className="aw-secondary" href="/admin/blogs">All articles</Link></PageHeading><section className="aw-card sq-catalog-editor"><BlogEditor categories={categories} covers={covers}/></section></>;
 if(p.article&&/^\d{1,18}$/.test(p.article)){const row=(await sql`SELECT id::text,slug,title,excerpt,body,category,cover,status,published_at::text,updated_at::text,version,author_name,author_role,reviewer_name,reviewed_at::text,references_text AS references,review_required FROM siliquanta.blog_posts WHERE id=${p.article}::bigint`)[0];if(row){const post=row as Post;return <><PageHeading title={post.title} description="Edit content, cover, editorial review and publication status."><Link className="aw-secondary" href="/admin/blogs">All articles</Link>{post.status==='published'&&<Link className="aw-secondary" href={'/blogs/'+post.slug} target="_blank">View published article</Link>}</PageHeading><section className="aw-card sq-catalog-editor"><BlogEditor key={post.id+'-'+post.version} post={post} categories={categories} covers={covers}/></section></>}}
 const columns:ListColumn[]=[{key:'title',label:'Article title'},{key:'status',label:'Status',exact:true},{key:'category',label:'Category',exact:true},{key:'published_at',label:'Published on'},{key:'updated_at',label:'Last updated',defaultHidden:true},{key:'actions',label:'Actions',action:true}];
 const {rows,state}=await readPortalList(p,columns,'updated_at','desc')`SELECT id::text,slug,title,category,status,published_at::text,updated_at::text FROM siliquanta.blog_posts`;
 return <><ListPageHeading title="Blogs" count={state.total} description="Create, edit and publish articles on the public website."><Link className="button small" href="/admin/blogs?article=new">+ Create article</Link></ListPageHeading><PortalList listKey="admin-blogs" title="All articles" columns={columns} server={state} filters={listFilters(columns,[{key:'lf_title',label:'Article title',defaultVisible:true},{key:'lf_status',label:'Status',kind:'select',defaultVisible:true,options:['draft','published','archived'].map(v=>({value:v,label:v[0].toUpperCase()+v.slice(1)}))},{key:'lf_category',label:'Category',kind:'select',defaultVisible:true,options:categories.map(v=>({value:v,label:v}))}])} toolbar={<Link className="sq-list-outline" href="/blogs" target="_blank">View public blogs</Link>} rows={rows.map(r=>({id:r.id,actionLabel:r.title,cells:[<Link className="aw-textlink" href={'/admin/blogs?article='+r.id}>{r.title}</Link>,<Status value={r.status}/>,r.category,r.published_at?formatDate(r.published_at):'Not published',formatDate(r.updated_at),<><Link className="aw-secondary" href={'/admin/blogs?article='+r.id}>Edit article</Link>{r.status==='published'&&<Link className="aw-secondary" href={'/blogs/'+r.slug} target="_blank">View public article</Link>}</>]}))} emptyTitle="No matching articles" emptyDescription="Create an article or change your filters."/></>
}
