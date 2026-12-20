import Image from 'next/image';
import {blogCoverPath} from '../../../lib/blog-cover-policy';
import {getLandingCopy} from '../../../lib/catalog';
import type {Metadata} from 'next';
import Link from 'next/link';
import {ArrowUpRight,BookOpen,CalendarDays} from 'lucide-react';
import {InnerHero} from '../../../components/inner-page';
import {Art} from '../../../components/catalog';
import BlogLinkPending from '../../../components/blog-link-pending';
import {archiveSelection,blogArchiveHref,blogPageSize,categories,publishedPosts,formatDate,type BlogCategory} from '../../../lib/blog';
import {indexable} from '../../../lib/seo';
import '../../inner-pages.css';
import '../../blog.css';

export const dynamic='force-dynamic';
type Props={searchParams:Promise<{category?:string|string[];page?:string|string[]}>};

const categoryDescriptions:Record<BlogCategory,string>={
  'VLSI fundamentals':'Explore VLSI and semiconductor fundamentals, from digital design concepts to how chips are made.',
  'Physical design':'Read about RTL-to-GDSII, floorplanning, placement, routing and timing in ASIC physical design.',
  'Design verification':'Explore SystemVerilog, UVM, testbench design, functional coverage and digital verification.',
  'Analog layout':'Learn about custom IC layout, CMOS devices, matching and physical verification with DRC and LVS.',
  'Career guidance':'Explore semiconductor roles and learning paths for ECE and EEE students and VLSI freshers.',
  'Company updates':'Read news and announcements from Siliquanta Technologies.',
};
const archiveDescription='Explore VLSI concepts, semiconductor design and career guidance from Siliquanta Technologies.';

export async function generateMetadata({searchParams}:Props):Promise<Metadata>{
  const {category,page,invalid}=archiveSelection(await searchParams);
  const title=(category?category+' articles':'Blogs & insights')+(page>1?' · Page '+page:'');
  const description=category?categoryDescriptions[category]:archiveDescription;
  const canonical=blogArchiveHref(category,invalid?1:page);
  // The root noindex setting remains in force on preview deployments. Empty slices
  // should never compete with populated category pages.
  const visible=!invalid&&(!category&&page===1||(await publishedPosts(category,page)).posts.length>0);
  return {title,description,alternates:{canonical},openGraph:{type:'website',title,description,url:canonical},
    ...(!visible&&{robots:{index:false,follow:indexable()}})};
}

export default async function Page({searchParams}:Props){
  const {category,page}=archiveSelection(await searchParams);
  const [{posts,total},copy]=await Promise.all([publishedPosts(category,page),getLandingCopy()]);
  const archivePath=blogArchiveHref(category,page);
  const archiveCrumbs=[{name:'Home',path:'/'},{name:'Blogs',path:'/blogs'},...(category?[{name:category,path:blogArchiveHref(category)}]:[]),...(page>1?[{name:'Page '+page,path:archivePath}]:[])];
  return <>
    <InnerHero label="Blogs & insights" title={copy.blogsHeading} description={copy.blogsIntroduction} breadcrumbs={archiveCrumbs}>
      <div className="inner-callout"><BookOpen size={38}/><h3>Learn beyond the classroom.</h3><p>Technical perspectives and learning resources for aspiring VLSI engineers.</p></div>
    </InnerHero>
    <section className="wrap section">
      <div className="sectionhead">
        <div><span className="eyebrow">KNOWLEDGE HUB</span><h2>{category?category+' articles':'Latest articles'}</h2></div>
        <span className="blog-count" role="status" aria-live="polite">{total} {total===1?'article':'articles'}</span>
      </div>
      <nav className="blog-filters" aria-label="Article categories">
        {[{name:'All articles',value:''},...categories.map(c=>({name:c,value:c}))].map(c=>
          <Link key={c.value} href={blogArchiveHref(c.value)} aria-current={category===c.value?'page':undefined} scroll={false} prefetch={false}>
            {c.name}<BlogLinkPending/>
          </Link>)}
      </nav>
      <div className="blog-results">
        {posts.length?<div className="blog-grid">{posts.map(p=>
          <Link className="blog-card" href={'/blogs/'+p.slug} key={p.slug}><>{p.has_custom_cover?<Image className="sq-blog-custom-cover" src={blogCoverPath(p.slug)} alt="" width={960} height={540} unoptimized/>:<Art slug={p.cover}/>}</>
            <div className="blog-card-body"><span className="eyebrow">{p.category}</span><h3>{p.title}</h3><p>{p.excerpt}</p>
              <div className="blog-card-bottom"><span><CalendarDays size={15}/>{formatDate(p.published_at)}</span><span className="textlink">Read article <ArrowUpRight size={17}/></span></div>
            </div>
          </Link>)}</div>:<div className="blog-empty"><BookOpen size={38}/>
          <h3>{page>1?'No articles on this page.':category?'No articles in this category yet.':'New insights are on the way.'}</h3>
          <p>Explore our programs and detailed curriculum while our articles are being prepared.</p>
          <Link className="button" href={category||page>1?'/blogs':'/curriculum'}>{category||page>1?'View all articles':'Explore curriculum'} <ArrowUpRight size={16}/></Link>
        </div>}
      </div>
      {(page>1||page*blogPageSize<total)&&<nav className="actions" aria-label="Article pages">
        {page>1&&<Link className="chip" href={blogArchiveHref(category,page-1)} scroll={false} prefetch={false}>← Previous</Link>}
        {page*blogPageSize<total&&<Link className="chip" href={blogArchiveHref(category,page+1)} scroll={false} prefetch={false}>Next →</Link>}
      </nav>}
    </section>
  </>;
}
