import {timingSafeEqual} from 'node:crypto';
import {NextResponse} from 'next/server';
import {processOne} from '../../../../lib/campaign-drafts/delivery';
export const dynamic='force-dynamic';
export const maxDuration=60;
export async function GET(request:Request) {
  const secret=process.env.CAMPAIGN_JOB_SECRET;
  const actual=Buffer.from(request.headers.get('authorization')||'');
  const expected=Buffer.from('Bearer '+(secret||''));
  if(!secret||secret.length<32||actual.length!==expected.length||!timingSafeEqual(actual,expected))return NextResponse.json({error:'Unauthorized'},{status:401});
  try{return NextResponse.json({result:await processOne()},{headers:{'Cache-Control':'no-store'}})}
  catch{return NextResponse.json({error:'Campaign worker unavailable'},{status:503,headers:{'Cache-Control':'no-store'}})}
}
export const POST=GET;
