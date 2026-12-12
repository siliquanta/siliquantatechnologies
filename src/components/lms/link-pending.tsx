'use client';
import { useLinkStatus } from 'next/link';

// Next.js owns the transition; the status clears on completion/interruption.
export default function LinkPending() {
  const { pending } = useLinkStatus();
  return pending ? <span className="portal-link-pending" role="status" aria-label="Loading page" /> : null;
}
