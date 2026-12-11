'use client';

import {useEffect} from 'react';
import {usePathname} from 'next/navigation';

// Reveal only on entry; never hide content while waiting for hydration or JS.
const targets = '.sectionhead, .original-lab-head, .coursecard, .split > div, .marketing-card, .value-card, .pillar-grid article, .syllabus-card, .curr-panel, .curr-select > button, .faq-grid > div, .cta > h2, .cta > p, .original-chip, .original-steps';

export default function PublicMotion() {
  const pathname = usePathname();
  useEffect(() => {
    const root = document.getElementById('main');
    if (!root || !('IntersectionObserver' in window)) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let observer: IntersectionObserver | undefined;
    let seen = new WeakSet<Element>();
    const added = new Set<HTMLElement>();
    const scan = () => {
      if (!observer || preference.matches) return;
      root.querySelectorAll<HTMLElement>(targets).forEach(el => {
        if (seen.has(el)) return;
        // The hero has its own animation; avoid nested reveal transforms.
        if (el.closest('.original-home-hero') || el.parentElement?.closest(targets)) return;
        seen.add(el);
        observer!.observe(el);
      });
    };
    const start = () => {
      observer?.disconnect();
      observer = undefined;
      seen = new WeakSet<Element>();
      if (preference.matches) {
        added.forEach(el => { el.removeAttribute('data-sq-reveal'); el.style.removeProperty('--sq-delay'); });
        added.clear();
        return;
      }
      observer = new IntersectionObserver(entries => {
        entries.filter(entry => entry.isIntersecting).forEach((entry, index) => {
          const el = entry.target as HTMLElement;
          observer?.unobserve(el);
          if (el.matches(':focus-within')) return;
          el.style.setProperty('--sq-delay', Math.min(index, 3) * 95 + 'ms');
          el.setAttribute('data-sq-reveal', 'in');
          added.add(el);
        });
      }, {threshold: 0, rootMargin: '0px 0px -32px 0px'});
      scan();
    };
    const mutations = new MutationObserver(scan);
    mutations.observe(root, {childList: true, subtree: true});
    start();
    preference.addEventListener('change', start);
    return () => {
      observer?.disconnect();
      mutations.disconnect();
      preference.removeEventListener('change', start);
      added.forEach(el => { el.removeAttribute('data-sq-reveal'); el.style.removeProperty('--sq-delay'); });
    };
  }, [pathname]);
  return null;
}
