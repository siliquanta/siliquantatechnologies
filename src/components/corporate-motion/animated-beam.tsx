import { useId } from 'react';

// Magic UI Animated Beam (MIT). Keep its two actual paths and animated
// directional gradients; this artwork has fixed SVG coordinates, not DOM refs.
const paths = [
  ['M0 49H160l62 55H285',false], ['M0 124H210l62 -40H285',false],
  ['M0 169H240l62 55H285',false], ['M760 229H600l-62 55H475',true],
  ['M760 274H570l-62 -40H475',true], ['M760 349H520l-62 55H475',true],
  ['M301 151V188H434V158',false], ['M303 230H346V244H448',false],
] as const;

export default function AnimatedBeam({ running }: { running: boolean }) {
  const id = useId();
  return <svg aria-hidden="true" className="sq-chip-beams" width="760" height="470" viewBox="0 0 760 470" fill="none">
    <defs>{paths.map(([d,reverse],i) => <linearGradient key={d} id={`${id}-trace-${i}`} x1={reverse ? '100%' : '0%'} x2={reverse ? '72%' : '-28%'} y1="0%" y2="0%">
      {running && <>
        <animate attributeName="x1" from={reverse ? '123%' : '-23%'} to={reverse ? '-8%' : '127%'} dur={`${1.9+(i%3)*.26}s`} begin={`-${i*.32}s`} repeatCount="indefinite"/>
        <animate attributeName="x2" from={reverse ? '149%' : '-49%'} to={reverse ? '18%' : '101%'} dur={`${1.9+(i%3)*.26}s`} begin={`-${i*.32}s`} repeatCount="indefinite"/>
      </>}
      <stop stopColor="#82D9F3" stopOpacity="0"/>
      <stop offset=".68" stopColor="#82D9F3" stopOpacity=".96"/>
      <stop offset="1" stopColor="#FFFFFF" stopOpacity="0"/>
    </linearGradient>)}</defs>
    <g transform="translate(20 65) rotate(-14 360 210) skewX(-12)" strokeLinecap="round">
      {paths.map(([d],i) => <g key={d}><path d={d} stroke="#82D9F3" strokeOpacity=".22" strokeWidth="2.2"/>
        {running && <path d={d} stroke={`url(#${id}-trace-${i})`} strokeWidth="4.8"/>}
      </g>)}
      {[[160,49],[210,124],[240,169],[600,229],[570,274],[520,349]].map(([x,y], i) =>
        <circle key={x} cx={x} cy={y} r="4" fill="#82D9F3" stroke="#FFFFFF" strokeWidth=".8" className="sq-signal-node" style={{animationDelay:`-${i*.32}s`}} />)}
    </g>
  </svg>;
}
