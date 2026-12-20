import sharp from 'sharp';
import {BLOG_COVER_MAX_BYTES} from './blog-cover-policy';

const formats=new Set(['jpeg','png','webp','gif']);
export async function normalizeBlogCover(file:File){
 if(file.size<1||file.size>BLOG_COVER_MAX_BYTES)throw Error('Choose an image up to 512 KB.');
 const input=Buffer.from(await file.arrayBuffer());
 const image=sharp(input,{limitInputPixels:12_000_000,failOn:'warning',animated:false});
 const {format,width,height}=await image.metadata();
 if(!format||!formats.has(format)||!width||!height||width*height>12_000_000)
  throw Error('Use a valid JPEG, PNG, WebP or GIF cover image.');
 // Decode the pixels; store a bounded, static WebP without original metadata or animation.
 const output=await image.rotate().resize({width:1600,height:1200,fit:'inside',withoutEnlargement:true}).webp({quality:76}).toBuffer();
 if(output.length>BLOG_COVER_MAX_BYTES)throw Error('The optimized cover is too large.');
 return output.toString('base64');
}
