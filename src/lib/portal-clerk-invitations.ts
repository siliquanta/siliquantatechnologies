import 'server-only';
import {clerkClient} from '@clerk/nextjs/server';
import {db} from './db';

export type InvitationRole='student'|'trainer';

export function clerkInvitationLocalMode(){
 return process.env.PORTAL_CLERK_INVITATIONS_LOCAL==='1' &&
  !process.env.VERCEL && process.env.VERCEL_ENV!=='production' &&
  process.env.CLERK_SECRET_KEY?.startsWith('sk_test_')===true;
}

function canUseClerkInvitation(){
 return clerkInvitationLocalMode()||(process.env.VERCEL_ENV==='production'&&(
  (process.env.CLERK_SECRET_KEY?.startsWith('sk_live_')===true&&process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith('pk_live_')===true)||
  (process.env.PORTAL_CLERK_HOSTED_TEST==='1'&&process.env.CLERK_SECRET_KEY?.startsWith('sk_test_')===true&&process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith('pk_test_')===true)));
}

export async function prepareClerkPortalInvitation(row:{
 id:string;delivery_generation:number;email:string;role:InvitationRole;token:string;expires_at:string;
},origin:string,notify=false){
 if(!canUseClerkInvitation()||(notify&&process.env.VERCEL_ENV!=='production'))return 'pending';
 const sql=db(), generation=row.delivery_generation;
 // Reserve exactly one provider request per invitation generation. A timeout is
 // not proof that Clerk didn't create it, so never retry the same generation.
 const [claim]=await sql`UPDATE siliquanta.portal_invitations
   SET clerk_attempt_generation=${generation},clerk_invitation_id=NULL,clerk_revoked_at=NULL
   WHERE id=${row.id}::bigint AND delivery_generation=${generation}
     AND state='sending' AND expires_at>now()
     AND clerk_attempt_generation IS DISTINCT FROM ${generation}
   RETURNING id`;
 if(!claim)return 'not_pending';
 const redirect=new URL('/'+row.role+'/register',origin);
 redirect.searchParams.set('account_invitation','1');
 redirect.searchParams.set('invite',row.token);
 // Clerk accepts whole days. Never extend the app's deadline; the portal also
 // validates its exact expiry each time the link is opened.
 const expiresInDays=Math.floor((Date.parse(row.expires_at)-Date.now())/86400000);
 if(expiresInDays<1||!Number.isFinite(expiresInDays)){
   await sql`UPDATE siliquanta.portal_invitations SET state='failed'
      WHERE id=${row.id}::bigint AND delivery_generation=${generation} AND state='sending'`;
   return 'failed';
 }
 const client=await clerkClient();
 let providerId:string;
 try{
  const invitation=await client.invitations.createInvitation({
   emailAddress:row.email,redirectUrl:redirect.toString(),expiresInDays,ignoreExisting:false,notify,
  });
  providerId=invitation.id;
 }catch{
  await sql`UPDATE siliquanta.portal_invitations SET state='failed'
      WHERE id=${row.id}::bigint AND delivery_generation=${generation} AND state='sending'`;
  return 'failed';
 }
 // With notify:false we record the prepared invitation, not a sent email.
 const [saved]=await sql`UPDATE siliquanta.portal_invitations SET clerk_invitation_id=${providerId},
   state=CASE WHEN state='sending' THEN CASE WHEN ${notify} THEN 'sent' ELSE 'pending' END ELSE state END,
   sent_at=CASE WHEN state='sending' AND ${notify} THEN now() ELSE sent_at END
   WHERE id=${row.id}::bigint AND delivery_generation=${generation}
     AND clerk_attempt_generation=${generation}
   RETURNING state`;
 if(!saved||saved.state==='revoked'){
  try{
   await client.invitations.revokeInvitation(providerId);
   await sql`UPDATE siliquanta.portal_invitations SET clerk_revoked_at=now()
     WHERE id=${row.id}::bigint AND delivery_generation=${generation} AND clerk_invitation_id=${providerId}`;
  }catch{return 'provider_revocation_unconfirmed';}
  return 'not_pending';
 }
 return notify?'sent':'prepared_without_email';
}

export async function revokeClerkPortalInvitation(id:string){
 if(!canUseClerkInvitation())return 'legacy';
 const sql=db();
 const [row]=await sql`SELECT clerk_invitation_id,clerk_attempt_generation,delivery_generation,clerk_revoked_at
  FROM siliquanta.portal_invitations WHERE id=${id}::bigint AND state='revoked'`;
 if(!row||row.clerk_attempt_generation==null||row.clerk_revoked_at)return 'legacy';
 if(!row.clerk_invitation_id)return 'unconfirmed';
 try{
  await (await clerkClient()).invitations.revokeInvitation(row.clerk_invitation_id);
  await sql`UPDATE siliquanta.portal_invitations SET clerk_revoked_at=now()
    WHERE id=${id}::bigint AND state='revoked' AND delivery_generation=${row.delivery_generation}
       AND clerk_attempt_generation=${row.clerk_attempt_generation}
       AND clerk_invitation_id=${row.clerk_invitation_id}`;
  return 'revoked';
 }catch{return 'unconfirmed';}
}

export async function isClerkPortalInvitationAvailable(role:InvitationRole,token:unknown,ticket:unknown){
 if(!canUseClerkInvitation()||typeof token!=='string'||typeof ticket!=='string'||ticket.length===0||ticket.length>8192||
   !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token))return false;
 const [row]=await db()`SELECT i.id FROM siliquanta.portal_invitations i
   WHERE i.token=${token}::uuid AND i.role=${role}
     AND i.state<>'revoked' AND i.expires_at>now() AND i.clerk_revoked_at IS NULL
     AND i.clerk_attempt_generation=i.delivery_generation AND i.clerk_invitation_id IS NOT NULL
     AND ((i.role='trainer' AND EXISTS(SELECT 1 FROM siliquanta.trainers t JOIN siliquanta.batch_trainers bt ON bt.trainer_id=t.id WHERE t.email=i.email AND t.active AND bt.active AND bt.batch_id=i.batch_id))
      OR (i.role='student' AND EXISTS(SELECT 1 FROM siliquanta.students s JOIN siliquanta.enrollments e ON e.student_id=s.id WHERE s.email=i.email AND s.status='active' AND e.batch_id=i.batch_id AND e.status IN ('active','completed'))))`;
 return !!row;
}
