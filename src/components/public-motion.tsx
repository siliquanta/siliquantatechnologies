'use client';

import {useEffect} from 'react';
import {usePathname} from 'next/navigation';

const targets = [
  '.sectionhead', '.original-lab-head', '.coursecard', '.split > div',
  '.marketing-card', '.value-card', '.pillar-grid article', '.syllabus-card',
  '.curr-panel', '.curr-select > button', '.faq-grid > div', '.cta > h2', '.cta > p',
  '.original-chip', '.original-steps', '.blog-card', '.admission-course',
  '.eligibility-card', '.contact-method', '.inner-soft', '.inner-cta',
  '.blog-prose > section', '.policy-copy > section',
].join(', ');
const ambient = '.original-chip, .original-hero-visual, .original-hero-copy';

export default function PublicMotion() {
  const pathname = usePathname();
  useEffect(() => {
    const main = document.getElementById('main');
    if (!main || !('IntersectionObserver' in window)) return;
    const root: HTMLElement = main;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const observed = new Set<HTMLElement>();
    const scenery = new Set<HTMLElement>();
    const outside = new WeakSet<HTMLElement>();

    function clearReveal(el: HTMLElement) {
      el.removeAttribute('data-sq-reveal');
      el.style.removeProperty('--sq-delay');
      el.style.removeProperty('--sq-direction');
    }
    const reveal = new IntersectionObserver(entries => {
      let stagger = 0;
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        if (!entry.isIntersecting) {
          outside.add(el);
          clearReveal(el);
          continue;
        }
        // Never fade already-visible content on hydrate, or hide focused controls.
        if (!outside.delete(el) || el.matches(':focus-within') || document.hidden) continue;
        el.style.setProperty('--sq-delay', Math.min(stagger++, 3) * 42 + 'ms');
        // Move toward the viewport, so translating an entering element cannot
        // push its observed box back out of view and cancel the reveal.
        el.style.setProperty('--sq-direction', entry.boundingClientRect.top > window.innerHeight / 2 ? '-1' : '1');
        el.setAttribute('data-sq-reveal', 'in');
      }
    });
    const ambientMotion = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const el = entry.target as HTMLElement;
        el.toggleAttribute('data-sq-offscreen', !entry.isIntersecting);
      }
    });
    let frame = 0;
    function update() {
      frame = 0;
      for (const el of observed) {
        if (!root.contains(el)) {
          reveal.unobserve(el);
          observed.delete(el);
          outside.delete(el);
          clearReveal(el);
        }
      }
      for (const el of scenery) {
        if (!root.contains(el)) {
          ambientMotion.unobserve(el);
          scenery.delete(el);
          el.removeAttribute('data-sq-offscreen');
        }
      }
      if (preference.matches) return;
      root.querySelectorAll<HTMLElement>(targets).forEach(el => {
        if (observed.has(el) || el.closest('.original-home-hero') || el.parentElement?.closest(targets)) return;
        observed.add(el);
        reveal.observe(el);
      });
      root.querySelectorAll<HTMLElement>(ambient).forEach(el => {
        if (scenery.has(el)) return;
        scenery.add(el);
        ambientMotion.observe(el);
      });
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }
    function reset() {
      reveal.disconnect();
      ambientMotion.disconnect();
      for (const el of observed) {
        outside.delete(el);
        clearReveal(el);
      }
      observed.clear();
      for (const el of scenery) el.removeAttribute('data-sq-offscreen');
      scenery.clear();
    }
    function motionChange() {
      reset();
      schedule();
    }
    function visibilityChange() {
      root.toggleAttribute('data-sq-tab-hidden', document.hidden);
      if (document.hidden) for (const el of observed) clearReveal(el);
    }
    function onFocus(event: FocusEvent) {
      if (!(event.target instanceof Element)) return;
      const el = event.target.closest<HTMLElement>('[data-sq-reveal]');
      if (el) clearReveal(el);
    }
    function onAnimationEnd(event: AnimationEvent) {
      if (/^sq-reveal(?:-mobile)?$/.test(event.animationName) && event.target instanceof HTMLElement) clearReveal(event.target);
    }
    const mutations = new MutationObserver(schedule);
    mutations.observe(root, {childList: true, subtree: true});
    root.addEventListener('focusin', onFocus);
    root.addEventListener('animationend', onAnimationEnd);
    document.addEventListener('visibilitychange', visibilityChange);
    preference.addEventListener('change', motionChange);
    visibilityChange();
    schedule();
    return () => {
      mutations.disconnect();
      window.cancelAnimationFrame(frame);
      root.removeEventListener('focusin', onFocus);
      root.removeEventListener('animationend', onAnimationEnd);
      document.removeEventListener('visibilitychange', visibilityChange);
      preference.removeEventListener('change', motionChange);
      root.removeAttribute('data-sq-tab-hidden');
      reset();
    };
  }, [pathname]);
  return null;
}
