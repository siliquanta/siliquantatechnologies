import {ThemeToggle} from '../../../components/lms/portal-theme';
import {auth} from '@clerk/nextjs/server';
import {SignUp} from '@clerk/nextjs';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import {db} from '../../../lib/db';
import {z} from 'zod';
import '../../admin-login.css';
export default async function Page({searchParams}:{searchParams:Promise<{invite?:string}>}){
 if((await auth()).userId)redirect('/trainer');const token=z.string().uuid().safeParse((await searchParams).invite);
 const rows=token.success?await db()`SELECT i.id FROM siliquanta.portal_invitations i JOIN siliquanta.trainers t ON t.email=i.email JOIN siliquanta.batch_trainers bt ON bt.trainer_id=t.id AND bt.batch_id=i.batch_id WHERE i.token=${token.data}::uuid AND i.role='trainer' AND i.state<>'revoked' AND i.expires_at>now() AND t.active AND bt.active`:[];
 if(!rows.length)return <main className="adminwrap"><section className="panel"><h1>Trainer invitation required</h1><p>Ask your administrator for an active batch invitation.</p><Link href="/trainer">Existing trainer? Sign in</Link></section></main>;
 return <main className="sq-login-main" style={{minHeight:"100svh"}}><div className="sq-login-top"><Link href="/trainer">Back to trainer sign in</Link><ThemeToggle/></div><div className="sq-auth-wrap"><h1>Create your trainer account</h1><p>Use the email address specified in your invitation. Only a verified, assigned account can access training batches.</p><SignUp routing="hash" signInUrl="/trainer" forceRedirectUrl="/trainer"/><Link href="/trainer">Already registered? Sign in</Link></div></main>
}
