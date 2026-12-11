'use client';

import {useEffect, useRef, useState} from 'react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import {Pause, Play} from 'lucide-react';

const HeroGrid = dynamic(() => import('./magicui/animated-grid-pattern').then(m => m.AnimatedGridPattern), {ssr:false});

export default function HeroMotion() {
  const [paused,setPaused] = useState(false);
  const [active,setActive] = useState(false);
  const [gridAllowed,setGridAllowed] = useState(false);
  const visual = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = visual.current;
    if (!element || !('IntersectionObserver' in window)) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const wide = matchMedia('(min-width: 721px)');
    const syncGrid = () => setGridAllowed(wide.matches);
    syncGrid();
    wide.addEventListener('change', syncGrid);
    let inView = false;
    const sync = () => setActive(inView && !document.hidden && !reduced.matches);
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    observer.observe(element);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      wide.removeEventListener('change', syncGrid);
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);
  const running = active && !paused;
  return <>
    <div ref={visual} className="original-hero-visual" data-motion-paused={!running}>
      <Image src={running ? '/art/original-hero.svg' : '/art/original-hero-static.svg'} width={760} height={470} priority unoptimized alt="Illustration of a silicon die mounted on a circuit board"/>
    </div>
    {running && gridAllowed && <HeroGrid aria-hidden="true" className="sq-hero-grid" width={52} height={52}
      numSquares={6} maxOpacity={0.20} duration={3} repeatDelay={0.8}/>}
    <button type="button" className="sq-motion-toggle" onClick={()=>setPaused(value=>!value)} aria-label={paused ? 'Resume hero animation' : 'Pause hero animation'}>
      {paused ? <Play size={15} aria-hidden="true"/> : <Pause size={15} aria-hidden="true"/>}
      <span>{paused ? 'Resume motion' : 'Pause motion'}</span>
    </button>
  </>;
}
