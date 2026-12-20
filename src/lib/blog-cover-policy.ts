export const BLOG_COVER_MAX_BYTES=512*1024;
export const BLOG_COVER_ACCEPT='image/jpeg,image/png,image/webp,image/gif';
export const blogCoverPath=(slug:string)=>'/api/blog-cover/'+encodeURIComponent(slug);
export const adminBlogCoverPath=(id:string)=>'/admin/blogs/cover/'+encodeURIComponent(id);
