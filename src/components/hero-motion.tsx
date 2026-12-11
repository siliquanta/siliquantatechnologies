'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Pause, Play } from 'lucide-react';
import BackgroundBeams from './corporate-motion/background-beams';
import AnimatedBeam from './corporate-motion/animated-beam';

export default function HeroMotion() {
  const [paused, setPaused] = useState(false);
  const [active, setActive] = useState(false);
  const visual = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = visual.current;
    if (!element || !('IntersectionObserver' in window)) return;
    const hero = element.closest('.original-home-hero') || element;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    const sync = () => setActive(inView && !document.hidden && !reduced.matches);
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; sync(); });
    observer.observe(hero);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  const running = active && !paused;
  return <>
    <BackgroundBeams running={running}/>
    <div ref={visual} className="original-hero-visual" data-motion-paused={!running}>
      <Image src="/art/original-hero-static.svg" width={760} height={470} priority unoptimized alt="Illustration of a silicon die mounted on a circuit board"/>
      <AnimatedBeam running={running}/>
    </div>
    <button type="button" className="sq-motion-toggle" onClick={() => setPaused(value => !value)} aria-label={paused ? 'Resume hero animation' : 'Pause hero animation'}>
      {paused ? <Play size={15} aria-hidden="true"/> : <Pause size={15} aria-hidden="true"/>}
      <span>{paused ? 'Resume motion' : 'Pause motion'}</span>
    </button>
  </>;
}
