'use client';
import Link from 'next/link';
export default function Error({reset}:{reset:()=>void}){return <section className="st-locked"><h1>Unable to load this section</h1><p>Try again without leaving your workspace.</p><div className="st-actions"><button className="st-primary" onClick={reset}>Try again</button><Link className="st-secondary" href="/contact">Contact support</Link></div></section>}
