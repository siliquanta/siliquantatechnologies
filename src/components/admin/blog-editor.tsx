'use client';

import {confirmSaved} from '../lms/form-confirmation';
import {useEffect,useState,useRef} from 'react';
import Image from 'next/image';
import {savePost,type SaveState} from '../../app/admin/blogs/actions';
import {adminBlogCoverPath,BLOG_COVER_ACCEPT} from '../../lib/blog-cover-policy';
import type {Post} from '../../lib/blog';

export default function BlogEditor({post,categories,covers,onCancel,onCoverChange}:{post?:Post;categories:readonly string[];covers:readonly string[];onCancel:()=>void;onCoverChange:()=>void}){
 const [status,setStatus]=useState(post?.status||'draft'),[state,setState]=useState<SaveState>({ok:false,message:''}),
  [pending,setPending]=useState(false);
 const [file,setFile]=useState<File|null>(null),[preview,setPreview]=useState(''),[remove,setRemove]=useState(false);
 const fileInput=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  if(!file){setPreview('');return}
  const url=URL.createObjectURL(file);setPreview(url);
  return()=>URL.revokeObjectURL(url);
 },[file]);
 const fallback=post?.cover||covers[0];
 const coverSrc=preview||(post?.has_custom_cover&&!remove?adminBlogCoverPath(post.id):'/art/'+fallback+'.svg');
 const lock=useRef(false);
 const label=status==='published'?(post?.status==='published'?'Save published article':'Publish article'):status==='archived'?'Save as archived':'Save draft';

 return <form className="form admin-form blog-editor sq-blog-editor-form" onChange={()=>setState({ok:false,message:''})}
  onSubmit={async e=>{
   e.preventDefault();if(lock.current)return;
   const form=e.currentTarget,data=new FormData(form),dialog=form.closest('dialog');
   lock.current=true;setPending(true);if(dialog)dialog.dataset.saving='true';
   try{const result=await savePost({ok:false,message:''},data);setState(result);if(result.ok)confirmSaved(form,'Article saved.')}
   catch{setState({ok:false,message:'Unable to save. Please retry.'})}
   finally{lock.current=false;setPending(false);if(dialog)delete dialog.dataset.saving}
  }}>
  <div className="sq-blog-editor-body">
   <input type="hidden" name="id" value={post?.id||''}/>
   <input type="hidden" name="version" value={post?.version||0}/>
   <fieldset className="sq-blog-editor-section">
    <legend>Article content</legend>
    <label>Title<input name="title" defaultValue={post?.title||''} required maxLength={160}/></label>
    {post?<small>Article URL: /blogs/{post.slug}. Renaming won’t change this link.</small>:<small>The article URL is created from its title on first save.</small>}
    <label>Short summary<textarea name="excerpt" rows={3} maxLength={300} defaultValue={post?.excerpt||''}/></label>
    <label>Category<select name="category" defaultValue={post?.category||categories[0]}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Article text<textarea name="body" rows={10} maxLength={40000} defaultValue={post?.body||''}/><small>Use ## for headings, ### for subheadings and - for bullet points.</small></label>
   </fieldset>
   <fieldset className="sq-blog-editor-section">
    <legend>Cover image</legend>
    <input type="hidden" name="cover" value={fallback}/>
    {remove&&<input type="hidden" name="removeCover" value="yes"/>}
    <label>{post?.has_custom_cover?'Replace cover image':'Upload cover image'}<input ref={fileInput} type="file" name="coverUpload" accept={BLOG_COVER_ACCEPT} onChange={e=>{
     const selected=e.target.files?.[0]||null;
     setFile(selected);if(selected)setRemove(false);onCoverChange();
    }}/></label>
    <div className="aw-cover"><Image src={coverSrc} width={320} height={180} unoptimized alt="Selected article cover"/><div><strong>Cover preview</strong><p>JPEG, PNG, WebP or GIF up to 512 KB. GIFs use their first frame.</p>
     {(file||post?.has_custom_cover&&!remove)&&<button type="button" className="aw-secondary" onClick={()=>{
      if(fileInput.current)fileInput.current.value='';
      if(file)setFile(null);else setRemove(true);
      onCoverChange();
     }}>{file?'Clear selected image':'Remove custom cover'}</button>}
     {remove&&<p>The original illustration will be restored on save.</p>}
    </div></div>
   </fieldset>
   <fieldset className="sq-blog-editor-section">
    <legend>Publishing & editorial review</legend>
    <label>Visibility<select name="status" value={status} onChange={e=>setStatus(e.target.value as typeof status)}><option value="draft">Draft (private)</option><option value="published">Published (public)</option><option value="archived">Archived (private)</option></select></label>
    <p>Use real names and roles only. Confirm technical accuracy, references, and permission to publish the names.</p>
    <div className="blog-editor-row"><label>Author name<input name="author_name" maxLength={120} defaultValue={post?.author_name||''}/></label><label>Author role / specialization<input name="author_role" maxLength={180} defaultValue={post?.author_role||''}/></label></div>
    <label>Technical reviewer name<input name="reviewer_name" maxLength={120} defaultValue={post?.reviewer_name||''}/></label>
    <label>Reference URLs (one HTTPS URL per line)<textarea name="references" rows={4} maxLength={3000} defaultValue={post?.references||''}/></label>
    <label className="check"><input type="checkbox" name="review_confirmed" value="yes"/> I confirm the named author and reviewer are real, the article was reviewed, and publication is authorized.</label>
    {post?.reviewed_at&&<small>Previous review: {new Date(post.reviewed_at).toLocaleDateString('en-IN')}. Reconfirm before saving a published article.</small>}
   </fieldset>
  </div>
  <div className="aw-form-actions sq-blog-editor-footer">
   {state.message&&<p role={state.ok?'status':'alert'} className={state.ok?'form-success':'form-error'}>{state.message}</p>}
   <button type="button" className="aw-secondary" disabled={pending} onClick={onCancel}>Cancel</button>
   <button type="submit" className="button small" disabled={pending||state.ok}>{pending?'Saving…':label}</button>
  </div>
 </form>;
}
