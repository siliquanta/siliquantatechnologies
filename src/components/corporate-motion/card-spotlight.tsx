'use client';

import { useRef, type ReactNode, type PointerEvent } from 'react';

// Aceternity Card Spotlight (MIT). Preserve its container-relative pointer
// coordinates and radial mask, but use CSS and omit optional WebGL decoration.
export default function CardSpotlight({ children }: { children: ReactNode }) {
  const lamp = useRef<HTMLSpanElement>(null);
  function handlePointerMove({ currentTarget, clientX, clientY, pointerType }: PointerEvent<HTMLDivElement>) {
    if (pointerType === 'touch' || !lamp.current) return;
    const { left, top } = currentTarget.getBoundingClientRect();
    lamp.current.style.setProperty('--spot-x', `${clientX-left}px`);
    lamp.current.style.setProperty('--spot-y', `${clientY-top}px`);
  }
  return <div className="sq-card-spotlight" onPointerMove={handlePointerMove}>
    {children}<span ref={lamp} className="sq-spotlight-lamp" aria-hidden="true"/>
  </div>;
}
