import {timingSafeEqual} from 'node:crypto';
import {NextResponse} from 'next/server';
import {db} from '../../../../lib/db';
import {deliverNoticeEmail} from '../../../../lib/portal-notices';
import {clerkInvitationsSelected,deliverPortalInvitation} from '../../../../lib/portal-invitations';
export const dynamic='force-dynamic';
export const maxDuration=60;
function authorized(req:Request){const secret=process.env.CRON_SECRET;if(!secret||secret.length<16)return false;const a=Buffer.from(req.headers.get('authorization')||''),b=Buffer.from('Bearer '+secret);return a.length===b.length&&timingSafeEqual(a,b)}
export async function GET(req:Request){
 const headers={'Cache-Control':'no-store'};
 if(!authorized(req))return NextResponse.json({error:'Unauthorized'},{status:401,headers});
 if(process.env.PORTAL_SCHEDULED_DELIVERY!=='1'||process.env.NEXT_PUBLIC_DESIGN_PREVIEW==='1')return NextResponse.json({enabled:false},{headers});
 const sql=db(),allow=(process.env.PORTAL_INVITATION_TEST_EMAILS||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean),prod=process.env.VERCEL_ENV==='production';
 if(!prod&&!allow.length)return NextResponse.json({enabled:false,reason:'Test recipients required'},{headers});
 // Reminder generation is opt-in independently of email transport.
 const reminders=process.env.PORTAL_FEE_REMINDERS_ENABLED==='1'?Number((await sql`SELECT siliquanta.queue_fee_reminders() AS n`)[0]?.n||0):0;
 const [invites,notices]=await Promise.all([
 process.env.PORTAL_INVITATIONS_ENABLED==='1'&&!clerkInvitationsSelected()?sql`SELECT id::text FROM siliquanta.portal_invitations WHERE expires_at>now() AND attempts<5 AND (first_attempt_at IS NULL OR first_attempt_at>now()-interval '23 hours') AND (state='pending' OR (state IN ('sending','failed') AND attempted_at<now()-interval '5 minutes')) AND (${prod} OR email=ANY(${allow}::text[])) ORDER BY id LIMIT 8`:[],
 process.env.PORTAL_NOTICE_EMAIL_ENABLED==='1'?sql`SELECT id::text FROM siliquanta.portal_notice_emails WHERE attempts<5 AND (first_attempt_at IS NULL OR first_attempt_at>now()-interval '23 hours') AND (state='pending' OR (state IN ('sending','failed') AND attempted_at<now()-interval '5 minutes')) AND (${prod} OR email=ANY(${allow}::text[])) ORDER BY id LIMIT 12`:[]
 ]);
 const work=[...invites.map(r=>()=>deliverPortalInvitation(r.id,'scheduled')),...notices.map(r=>()=>deliverNoticeEmail(r.id))],counts:Record<string,number>={};
 for(let i=0;i<work.length;i+=4){const results=await Promise.allSettled(work.slice(i,i+4).map(fn=>fn()));for(const r of results){const k=r.status==='fulfilled'?r.value:'error';counts[k]=(counts[k]||0)+1}}
 return NextResponse.json({enabled:true,reminders,processed:work.length,results:counts},{headers});
}
