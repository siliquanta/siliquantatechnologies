import 'server-only';
import {auth,currentUser} from '@clerk/nextjs/server';
export async function admin(){const {userId}=await auth();if(!userId)return null;const user=await currentUser();const email=user?.emailAddresses.find(a=>a.id===user.primaryEmailAddressId);const allowed=(process.env.ADMIN_EMAILS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);if(email?.verification?.status!=='verified'||!allowed.includes(email.emailAddress.toLowerCase()))return null;return {id:userId,email:email.emailAddress}}
