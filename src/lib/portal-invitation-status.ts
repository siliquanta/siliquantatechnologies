export type PortalInvitationStatusRow={
 state:string; attempts:number; expires_at:string; attempted_at:string|null; first_attempt_at:string|null;
 sent_at:string|null; clerk_attempt_open?:boolean; eligible:boolean; account_linked:boolean;
};

export function invitationStatus(row:PortalInvitationStatusRow,deliveryHold:string|null,now=Date.now()){
 const expires=Date.parse(row.expires_at);
 const expired=!Number.isFinite(expires)||expires<=now;
 const inFlight=row.state==='sending'&&(!row.attempted_at||!(Date.parse(row.attempted_at)<now-5*60_000));
 const windowClosed=!!row.first_attempt_at&&!(Date.parse(row.first_attempt_at)>now-23*60*60_000);
 const attempts=Number(row.attempts);
 const invitation=row.state==='revoked'?'Revoked':expired?'Expired':!row.eligible?'Access unavailable':
  row.account_linked?'Account linked':row.state==='sent'?'Awaiting acceptance':'Open';
 // The current provider records API acceptance only. A linked account can
 // predate the invite, so it is not evidence that the invite was accepted.
 const delivery=row.state==='sent'?'Provider accepted':row.state==='failed'?'Send not confirmed':
  row.state==='sending'?(inFlight?'Sending':'Send not confirmed'):
  row.sent_at?'Provider accepted':row.state==='pending'&&deliveryHold?'On hold':
  attempts===0?'Not attempted':'Not confirmed';
 const retryBlock=row.state==='revoked'?'Invitation revoked.':expired?'Invitation expired.':
  !row.eligible?'The enrolment or trainer assignment is no longer active.':
  row.state==='sent'?'The provider already accepted the email.':
  deliveryHold||(row.clerk_attempt_open?'Clerk may have processed the request. Check Clerk before retrying.':null)||(
    inFlight?'Delivery is in progress. Allow five minutes before checking again.':
    attempts>=5?'The delivery attempt limit was reached.':
    windowClosed?'The delivery retry window has closed.':
    !['pending','failed','sending'].includes(row.state)?'Retry is unavailable for this invitation.':null);
 return {invitation,delivery,retryBlock,
  canRetry:retryBlock===null,
  canRenew:row.eligible&&!deliveryHold&&!inFlight&&!row.clerk_attempt_open,
  deliveryDetail:delivery==='Provider accepted'?'Inbox delivery is not confirmed.':
   delivery==='Send not confirmed'?'The provider did not confirm the last attempt.':null};
}
