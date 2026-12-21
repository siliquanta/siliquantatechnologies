import 'server-only';
import sharp from 'sharp';
import {validBranding,MAX_IMAGE_BYTES,DEFAULT_HEADER_BRANDING,type Branding,type InlineImage} from './branded-template';
export async function validateBranding(raw:string):Promise<Branding|null>{
  if(!raw)return null;
  if(raw.length>850000)throw Error('Image payload too large');
  const value:unknown=JSON.parse(raw);
  if(!validBranding(value)||value.logo!==null)throw Error('Only one header image is supported');
  async function image(input:InlineImage|null,defaultImage:InlineImage|null){
    if(!input)return null;
    if(input.png===defaultImage?.png)return {png:defaultImage.png,alt:input.alt.trim()};
    const bytes=Buffer.from(input.png,'base64');
    if(bytes.length>MAX_IMAGE_BYTES||bytes.toString('base64')!==input.png)throw Error('Invalid image payload');
    const decoder=sharp(bytes,{limitInputPixels:4_000_000,failOn:'error'});
    const metadata=await decoder.metadata();
    if(metadata.format!=='png'||!metadata.width||!metadata.height||metadata.width>1600||metadata.height>1600||(metadata.pages||1)!==1)throw Error('Invalid PNG');
    const png=await decoder.png({compressionLevel:9}).toBuffer();
    if(png.length>MAX_IMAGE_BYTES)throw Error('Optimized image too large');
    return {png:png.toString('base64'),alt:input.alt.trim()};
  }
  return {version:1,logo:null,banner:await image(value.banner,DEFAULT_HEADER_BRANDING.banner)};
}
