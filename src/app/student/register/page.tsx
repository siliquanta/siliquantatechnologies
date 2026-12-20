import {auth} from '@clerk/nextjs/server';
import {redirect} from 'next/navigation';
import Link from 'next/link';
import StudentLogin from '../../../components/student/login';
import {isClerkPortalInvitationAvailable} from '../../../lib/portal-clerk-invitations';

export default async function Page({searchParams}:{searchParams:Promise<{invite?:string;account_invitation?:string;__clerk_ticket?:string}>}){
 if((await auth()).userId)redirect('/student');
 const params=await searchParams;
 if(params.account_invitation==='1'&&!(await isClerkPortalInvitationAvailable('student',params.invite,params.__clerk_ticket))){
  return <main className="adminwrap"><section className="panel"><h1>Student invitation unavailable</h1><p>Ask admissions for an active invitation.</p><Link href="/student">Existing student? Sign in</Link></section></main>;
 }
 return <StudentLogin register/>;
}
