import Link from 'next/link';
import {ChevronRight} from 'lucide-react';
import {breadcrumbs,indexable,type Crumb} from '../lib/seo';
export function JsonLd({data}:{data:unknown}){if(!indexable())return null;return <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(data).replace(/</g,'\\u003c')}}/>}
export function Breadcrumbs({items,variant='default'}:{items:Crumb[];variant?:'default'|'hero'}){
  return <><JsonLd data={breadcrumbs(items)}/><nav className={variant==='hero'?'inner-crumb':'breadcrumbs'} aria-label="Breadcrumb">
    {items.map(({name,path},i)=><span key={path+':'+i} style={variant==='hero'?{display:'inline-flex',alignItems:'center',gap:8}:undefined}>
      {i>0&&(variant==='hero'?<ChevronRight size={14} aria-hidden="true"/>:<span aria-hidden="true"> / </span>)}
      {i===items.length-1?<span aria-current="page">{name}</span>:<Link href={path}>{name}</Link>}
    </span>)}</nav></>
}
