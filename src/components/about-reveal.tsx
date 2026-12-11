'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';


export default function AboutReveal({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const [Blur, setBlur] = useState<typeof import('./magicui/blur-fade').BlurFade>();
  useEffect(() => {
    const node = root.current;
    if (!node || !('IntersectionObserver' in window)) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let live = true;
    let observer: IntersectionObserver | undefined;
    const watch = () => {
      observer?.disconnect();
      if (media.matches) return;
      observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer?.disconnect();
        import('./magicui/blur-fade').then(({ BlurFade }) => {
          if (live && !media.matches && !node.matches(':focus-within')) setBlur(() => BlurFade);
        }).catch(() => {}); // Keep the original content when the optional effect cannot load.
      }, {rootMargin: '100px 0px'});
      observer.observe(node);
    };
    watch();
    media.addEventListener('change', watch);
    return () => {
      live = false;
      observer?.disconnect();
      media.removeEventListener('change', watch);
    };
  }, []);
  return <div className="sq-about-reveal" ref={root}>
    {Blur ? <Blur className="sq-about-motion" inView inViewMargin="0px" blur="2px" offset={8} duration={0.36}
      variant={{ hidden: { y: 8, opacity: 0.82, filter: 'blur(2px)' }, visible: { y: 0, opacity: 1, filter: 'blur(0px)' } }}>
      {children}
    </Blur> : children}
  </div>;
}
