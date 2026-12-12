'use client';
export default function Error({reset}:{reset:()=>void}){return <section className="aw-card" role="alert"><h2>Unable to load this section</h2><p>Try again without leaving the trainer workspace.</p><button className="aw-secondary" onClick={reset}>Try again</button></section>}
