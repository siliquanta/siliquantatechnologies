'use client';

import {useLinkStatus} from 'next/link';

export default function BlogLinkPending(){
  const {pending}=useLinkStatus();
  return <span className="blog-link-pending" data-pending={pending||undefined} aria-hidden="true"/>;
}
