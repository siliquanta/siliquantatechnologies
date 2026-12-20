import {ThemeToggle} from '../../../components/lms/portal-theme';
import {auth} from '@clerk/nextjs/server';
import {SignUp} from '@clerk/nextjs';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import {isClerkPortalInvitationAvailable} from '../../../lib/portal-clerk-invitations';
import {db} from '../../../lib/db';
import {z} from 'zod';
import '../../admin-login.css';
export default async function Page({searchParams}:{searchParams:Promise<{invite?:string;account_invitation?:string;__clerk_ticket?:string}>}){
 if((await auth()).userId)redirect('/trainer');const params=await searchParams,token=z.string().uuid().safeParse(params.invite);
 const available=params.account_invitation==='1'?await isClerkPortalInvitationAvailable('trainer',params.invite,params.__clerk_ticket):token.success?!!(await db()`SELECT i.id FROM siliquanta.portal_invitations i JOIN siliquanta.trainers t ON t.email=i.email JOIN siliquanta.batch_trainers bt ON bt.trainer_id=t.id AND bt.batch_id=i.batch_id WHERE i.token=${token.data}::uuid AND i.role='trainer' AND i.state<>'revoked' AND i.expires_at>now() AND t.active AND bt.active AND ((to_jsonb(i)->>'clerk_attempt_generation') IS NULL OR ((to_jsonb(i)->>'clerk_attempt_generation')<>i.delivery_generation::text AND (to_jsonb(i)->>'clerk_revoked_at') IS NOT NULL))`).length:false;
 if(!available)return <main className="adminwrap"><section className="panel"><h1>Trainer invitation required</h1><p>Ask your administrator for an active batch invitation.</p><Link href="/trainer">Existing trainer? Sign in</Link></section></main>;
 return <main className="sq-login-main" style={{minHeight:"100svh"}}><div className="sq-login-top"><Link href="/trainer">Back to trainer sign in</Link><ThemeToggle/></div><div className="sq-auth-wrap"><h1>Create your trainer account</h1><p>Use the email address specified in your invitation. Only a verified, assigned account can access training batches.</p><SignUp routing="hash" signInUrl="/trainer" forceRedirectUrl="/trainer"/><Link href="/trainer">Already registered? Sign in</Link></div></main>
}
