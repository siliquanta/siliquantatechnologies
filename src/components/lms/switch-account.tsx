'use client';
import {useClerk} from '@clerk/nextjs';
import {useRef,useState} from 'react';
import {LogOut} from 'lucide-react';

export default function SwitchAccount({path}:{path:'/student'|'/trainer'|'/admin'}){
  const clerk=useClerk();
  const inFlight=useRef(false);
  const [busy,setBusy]=useState(false),[error,setError]=useState(false);
  async function switchAccount(){
    if(inFlight.current)return;
    inFlight.current=true;setBusy(true);setError(false);
    try{
      // Clerk owns session termination and the redirect. Do not launch a second navigation.
      await clerk.signOut({redirectUrl:path});
    }catch{
      inFlight.current=false;setError(true);setBusy(false);
    }
  }
  return <div><button type="button" className="aw-secondary lms-switch-account" disabled={busy} aria-busy={busy} onClick={switchAccount}><LogOut size={16}/>{busy?'Signing out…':'Switch account'}</button>{error&&<small role="alert">Sign-out failed. Retry.</small>}</div>;
}
