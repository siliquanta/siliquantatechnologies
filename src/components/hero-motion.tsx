'use client';

import {useState} from 'react';
import Image from 'next/image';
import {Pause, Play} from 'lucide-react';

export default function HeroMotion() {
  const [paused,setPaused] = useState(false);
  return <>
    <div className="original-hero-visual" data-motion-paused={paused}>
      <Image src={paused ? '/art/original-hero-static.svg' : '/art/original-hero.svg'} width={760} height={470} priority unoptimized alt="Illustration of a silicon die mounted on a circuit board"/>
    </div>
    <button type="button" className="sq-motion-toggle" onClick={()=>setPaused(value=>!value)} aria-label={paused ? 'Resume hero animation' : 'Pause hero animation'}>
      {paused ? <Play size={15} aria-hidden="true"/> : <Pause size={15} aria-hidden="true"/>}
      <span>{paused ? 'Resume motion' : 'Pause motion'}</span>
    </button>
  </>;
}
