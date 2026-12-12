import 'server-only';
import { cache } from 'react';
import { verifiedIdentity } from './verified-identity';

export const admin = cache(async () => {
  const user = await verifiedIdentity();
  const allowed = (process.env.ADMIN_EMAILS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!user || !allowed.includes(user.email.toLowerCase())) return null;
  return user;
});
