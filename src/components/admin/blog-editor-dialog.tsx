'use client';

import {useEffect,useId,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {X} from 'lucide-react';
import BlogEditor from './blog-editor';
import type {Post} from '../../lib/blog';

export default function BlogEditorDialog({post,categories,covers,returnHref,focusId}:{post?:Post;categories:readonly string[];covers:readonly string[];returnHref:string;focusId:string}){
 const ref=useRef<HTMLDialogElement>(null),dirty=useRef(false),heading=useId(),description=useId();
 const router=useRouter();
 useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal()},[]);
 function allowClose(){
  return ref.current?.dataset.saving!=='true'&&(!dirty.current||window.confirm('Discard unsaved article changes?'));
 }
 function close(){if(allowClose())ref.current?.close()}
 return <dialog ref={ref} className="business-dialog sq-blog-editor-dialog" aria-labelledby={heading} aria-describedby={description}
  onChange={()=>{dirty.current=true}} onCancel={e=>{if(!allowClose())e.preventDefault()}}
  onClose={()=>{if(!document.querySelector('.sq-form-confirmation[open]'))(document.getElementById(focusId)||document.getElementById('sq-blog-create'))?.focus();router.replace(returnHref,{scroll:false})}}>
  <div className="business-dialog-head">
   <div><h2 id={heading}>{post?'Edit article':'Create article'}</h2><p id={description}>{post?post.title:'Write a draft or prepare an article for publication.'}</p></div>
   <button type="button" className="sq-icon-button" aria-label="Close article editor" onClick={close}><X size={19}/></button>
  </div>
  <BlogEditor post={post} categories={categories} covers={covers} onCancel={close} onCoverChange={()=>{dirty.current=true}}/>
 </dialog>;
}
