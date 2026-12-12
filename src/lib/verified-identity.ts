import 'server-only';
import { cache } from 'react';
import { auth, currentUser } from '@clerk/nextjs/server';
import { portalTiming } from './portal-timing';

// React cache is scoped to a server render/request, not shared across users or requests.
// All privileged actions continue to verify the session and check current database authorization.
export const verifiedIdentity = cache(async () => {
  const { userId } = await auth();
  if (!userId) return null;
  const user = await portalTiming('clerk.currentUser', () => currentUser());
  const email = user?.emailAddresses.find(address => address.id === user.primaryEmailAddressId);
  if (!user || user.id !== userId || email?.verification?.status !== 'verified') return null;
  return { id: userId, email: email.emailAddress, name: [user.firstName, user.lastName].filter(Boolean).join(' ') || null };
});
