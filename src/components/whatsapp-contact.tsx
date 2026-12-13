'use client';

import {useEffect, useRef} from 'react';
import {usePathname} from 'next/navigation';
import {supportWhatsApp} from '../lib/contact';
// Keep the floating target out of forms and foreground controls even at high
// browser zoom and on short touch viewports. Observe only its fixed footprint.
const protectedTargets = [
  '#main form', '#main .actions', '#main .blog-filters', '#main .curr-select',
  '#main .blog-prose', '#main .policy-copy', '#main .contact-method',
  '#main :is(h1,h2,h3,h4,p,li,a[href],button)', 'footer a',
].join(', ');
export default function WhatsAppContact(){
  const ref = useRef<HTMLAnchorElement>(null);
  const pathname = usePathname();
  useEffect(() => {
    const link = ref.current;
    const root = document.getElementById('main');
    if (!link || !root) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const eligible = new Set<Element>();
    const obscured = new Set<Element>();
    let observer: IntersectionObserver | undefined;
    let frame = 0;
    function setVisibility() {
      link!.toggleAttribute('data-obscured', obscured.size > 0);
    }
    function observe() {
      frame = 0;
      observer?.disconnect();
      eligible.clear();
      obscured.clear();
      const box = link!.getBoundingClientRect();
      const viewport = document.documentElement;
      // 10px also reserves the full bounce/hover envelope and focus outline.
      const inset = [-Math.floor(Math.max(0, box.top - 10)), -Math.floor(Math.max(0, viewport.clientWidth - box.right - 10)),
        -Math.floor(Math.max(0, viewport.clientHeight - box.bottom - 10)), -Math.floor(Math.max(0, box.left - 10))];
      if ('IntersectionObserver' in window) observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!eligible.has(entry.target)) continue;
          if (entry.isIntersecting) obscured.add(entry.target);
          else obscured.delete(entry.target);
        }
        setVisibility();
      }, {rootMargin: inset.map(value => value + 'px').join(' ')});
      document.querySelectorAll(protectedTargets).forEach(el => {
        eligible.add(el);
        const target = el.getBoundingClientRect();
        if (target.width && target.height && target.right > box.left - 10 && target.left < box.right + 10 &&
          target.bottom > box.top - 10 && target.top < box.bottom + 10) obscured.add(el);
        observer?.observe(el);
      });
      setVisibility();
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(observe);
    }
    function bounce() {
      if (!link || document.hidden || preference.matches || link.matches(':hover, :focus-within, :active') ||
        getComputedStyle(link).visibility !== 'visible' || typeof link.animate !== 'function') return;
      motion = link.animate([{translate:'0 0'}, {translate:'0 -7px',offset:.32}, {translate:'0 0',offset:.64},
        {translate:'0 -3px',offset:.8}, {translate:'0 0'}], {duration:620,easing:'ease-in-out'});
    }
    let timer: number | undefined;
    let motion: Animation | undefined;
    function updateAnimation() {
      if (timer !== undefined) window.clearInterval(timer);
      motion?.cancel();
      timer = !document.hidden && !preference.matches ? window.setInterval(bounce, 8500) : undefined;
    }
    const mutations = new MutationObserver(schedule);
    mutations.observe(root, {subtree:true, childList:true});
    window.addEventListener('resize', schedule, {passive:true});
    document.addEventListener('visibilitychange', updateAnimation);
    preference.addEventListener('change', updateAnimation);
    observe();
    updateAnimation();
    return () => {
      mutations.disconnect();
      observer?.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('visibilitychange', updateAnimation);
      preference.removeEventListener('change', updateAnimation);
      if (timer !== undefined) window.clearInterval(timer);
      motion?.cancel();
      link.removeAttribute('data-obscured');
    };
  }, [pathname]);
  return <a ref={ref} className="whatsapp-contact" href={supportWhatsApp} target="_blank" rel="noopener noreferrer" aria-label="Chat with Siliquanta Technologies on WhatsApp (opens in a new tab)" title="Chat on WhatsApp"><svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" fill="none"><path d="M16 3.5a12.4 12.4 0 0 0-10.8 18.5L3.5 28.5l6.6-1.7A12.4 12.4 0 1 0 16 3.5Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/><path d="M11 9.7c-.4-.7-.8-.7-1.2-.7h-.7c-.3 0-.7.2-1 .6-.4.4-1.3 1.3-1.3 3.1 0 1.9 1.3 3.7 1.5 3.9.2.3 2.6 4.1 6.5 5.6 3.2 1.3 3.9 1.1 4.6 1 .7-.1 2.3-.9 2.6-1.8.3-.9.3-1.7.2-1.9-.1-.2-.5-.4-1-.7l-2.5-1.2c-.5-.2-.8-.3-1.1.2-.4.5-1 1.2-1.3 1.5-.2.3-.5.3-1 .1-1.5-.6-2.6-1.4-3.6-2.7-.4-.5-1-1.3-1.1-1.7-.2-.3 0-.5.2-.8.2-.2.5-.5.7-.8.2-.3.3-.5.4-.8.1-.3.1-.6 0-.8l-.9-2.1Z" fill="currentColor" transform="translate(1 0) scale(.96)"/></svg></a>}