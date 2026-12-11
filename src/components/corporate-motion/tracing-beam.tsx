import { useId } from 'react';

const trace = 'M 1 0 V 14 l 18 24 V 196 l -18 24 V 260';

// Aceternity Tracing Beam (MIT). Keep the stepped SVG rail, a base stroke and
// an ocean gradient. Stage selection drives progress instead of page scroll.
export default function TracingBeam({ active, total }: { active: number; total: number }) {
  const id = useId();
  const progress = (active + 1) / total;
  return <svg width="20" height="260" viewBox="0 0 20 260" preserveAspectRatio="none" aria-hidden="true" className="sq-tracing-beam" data-progress={progress}>
    <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox">
      <stop stopColor="#007FA8"/><stop offset=".74" stopColor="#007FA8"/>
      <stop offset="1" stopColor="#82D9F3"/>
    </linearGradient></defs>
    <path d={trace} fill="none" stroke="#DBE4ED" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
    <path className="sq-trace-fill" d={trace} pathLength="1" strokeDasharray="1" strokeDashoffset={1-progress} fill="none" stroke={`url(#${id})`} strokeWidth="3.2" strokeLinecap="round" vectorEffect="non-scaling-stroke"/>
  </svg>;
}
