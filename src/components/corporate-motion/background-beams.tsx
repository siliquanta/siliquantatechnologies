import { useId } from 'react';

// Aceternity Background Beams (MIT). Sampled upstream paths and staggered
// traveling gradients; SVG animation replaces the original per-path JS loops.
const paths = [
  "M-359 -213C-359 -213 -291 192 173 319C637 446 705 851 705 851",
  "M-303 -277C-303 -277 -235 128 229 255C693 382 761 787 761 787",
  "M-247 -341C-247 -341 -179 64 285 191C749 318 817 723 817 723",
  "M-191 -405C-191 -405 -123 0 341 127C805 254 873 659 873 659",
  "M-135 -469C-135 -469 -67 -64 397 63C861 190 929 595 929 595",
  "M-79 -533C-79 -533 -11 -128 453 -1C917 126 985 531 985 531"
];

export default function BackgroundBeams({ running }: { running: boolean }) {
  const uid = useId();
  return <svg aria-hidden="true" className="sq-background-beams" fill="none" width="696" height="316" viewBox="0 0 696 316" preserveAspectRatio="xMidYMid slice">
    <defs>{paths.map((_,i) => <linearGradient key={i} id={`${uid}-bg-${i}`} x1="-15%" x2="24%" y1="0%" y2="32%">
      {running && <>
        <animate attributeName="x1" values="-15%;82%;-15%" dur={`${5+i*.55}s`} begin={`-${i*.44}s`} repeatCount="indefinite"/>
        <animate attributeName="x2" values="24%;128%;24%" dur={`${5+i*.55}s`} begin={`-${i*.44}s`} repeatCount="indefinite"/>
      </>}
      <stop stopColor="#82D9F3" stopOpacity="0"/>
      <stop offset=".60" stopColor="#82D9F3" stopOpacity=".54"/>
      <stop offset="1" stopColor="#007FA8" stopOpacity="0"/>
    </linearGradient>)}</defs>
    {paths.map((path,i) => <path key={path} d={path} stroke={`url(#${uid}-bg-${i})`} strokeWidth="1"/>)}
  </svg>;
}
