'use client';

import {useEffect} from 'react';
import {usePathname} from 'next/navigation';

const targets = '.sectionhead, .original-lab-head, .coursecard, .split > div:not(.sq-about-reveal), .marketing-card, .value-card, .pillar-grid article, .syllabus-card, .curr-panel, .curr-select > button, .faq-grid > div, .cta > h2, .cta > p, .original-chip, .original-steps';

export default function PublicMotion() {
  const pathname = usePathname();
  useEffect(() => {
    const root = document.getElementById('main');
    if (!root || !('IntersectionObserver' in window)) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let observer: IntersectionObserver | undefined;
    let seen = new WeakSet<Element>();
    const added = new Set<HTMLElement>();
    let initialScroll = window.scrollY;
    const clear = (el: HTMLElement) => {
      el.removeAttribute('data-sq-reveal');
      el.style.removeProperty('--sq-delay');
    };
    const scan = () => {
      if (!observer || preference.matches) return;
      root.querySelectorAll<HTMLElement>(targets).forEach(el => {
        if (seen.has(el)) return;
        if (el.closest('.original-home-hero') || el.parentElement?.closest(targets)) return;
        seen.add(el);
        // Leave initially visible and previously passed content untouched.
        if (el.getBoundingClientRect().top < window.innerHeight || el.matches(':focus-within')) return;
        el.setAttribute('data-sq-reveal', 'pending');
        added.add(el);
        observer!.observe(el);
      });
    };
    const start = () => {
      observer?.disconnect();
      observer = undefined;
      added.forEach(clear);
      added.clear();
      seen = new WeakSet<Element>();
      initialScroll = window.scrollY;
      if (preference.matches) return;
      observer = new IntersectionObserver(entries => {
        let index = 0;
        entries.forEach(entry => {
          const el = entry.target as HTMLElement;
          // A fast scroll may jump over an element entirely; never leave it hidden above the viewport.
          if (!entry.isIntersecting && entry.boundingClientRect.bottom > 0) return;
          observer?.unobserve(el);
          if (!entry.isIntersecting || el.matches(':focus-within') || Math.abs(window.scrollY - initialScroll) < 1) {
            clear(el);
            return;
          }
          el.style.setProperty('--sq-delay', Math.min(index++, 3) * 110 + 'ms');
          el.setAttribute('data-sq-reveal', 'in');
        });
      }, {threshold: 0, rootMargin: '0px'});
      scan();
    };
    const onFocus = (event: FocusEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const el = target.closest<HTMLElement>('[data-sq-reveal]');
      if (el) { observer?.unobserve(el); clear(el); }
    };
    let scrollFrame = 0;
    const onScroll = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        added.forEach(el => {
          if (el.getAttribute('data-sq-reveal') === 'pending' && el.getBoundingClientRect().bottom <= 0) {
            observer?.unobserve(el);
            clear(el);
          }
        });
      });
    };
    window.addEventListener('scroll', onScroll, {passive: true});
    const mutations = new MutationObserver(scan);
    mutations.observe(root, {childList: true, subtree: true});
    root.addEventListener('focusin', onFocus);
    start();
    preference.addEventListener('change', start);
    return () => {
      observer?.disconnect();
      mutations.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.cancelAnimationFrame(scrollFrame);
      root.removeEventListener('focusin', onFocus);
      preference.removeEventListener('change', start);
      added.forEach(clear);
    };
  }, [pathname]);
  return null;
}
