'use client';

import {useEffect, useLayoutEffect, useRef} from 'react';
import {supportWhatsApp} from '../lib/contact';

export default function WhatsAppContact(){
  const ref = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    const link = ref.current;
    const slot = link?.parentElement;
    if (!link || !slot) return;
    const docked = matchMedia('(max-width: 1319px)');
    function place() {
      if (!link || !slot) return;
      // WebKit can resolve a fixed element's auto inset from its unscrolled
      // static box. Use the sticky slot's viewport coordinates explicitly.
      const box = docked.matches ? slot.getBoundingClientRect() : null;
      link.style.top = box ? `${box.top}px` : '';
      link.style.left = box ? `${box.left}px` : '';
    }
    const resize = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    resize?.observe(slot);
    const header = slot.closest('header');
    if (header) resize?.observe(header);
    docked.addEventListener('change', place);
    window.addEventListener('resize', place, {passive:true});
    window.visualViewport?.addEventListener('resize', place, {passive:true});
    // Menu links and fonts can shift the slot without resizing the slot itself.
    let active = true;
    void document.fonts?.ready.then(() => { if (active) place(); });
    place();
    return () => {
      active = false;
      resize?.disconnect();
      docked.removeEventListener('change', place);
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, []);
  useEffect(() => {
    const link = ref.current;
    if (!link) return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer: number | undefined;
    let motion: Animation | undefined;
    function bounce() {
      if (!link || document.hidden || preference.matches || document.querySelector('dialog[open]') ||
        link.matches(':hover, :focus-within, :active') || typeof link.animate !== 'function') return;
      motion = link.animate([{translate:'0 0'}, {translate:'0 -7px',offset:.32}, {translate:'0 0',offset:.64},
        {translate:'0 -3px',offset:.8}, {translate:'0 0'}], {duration:620,easing:'ease-in-out'});
    }
    function updateAnimation() {
      if (timer !== undefined) window.clearInterval(timer);
      motion?.cancel();
      timer = !document.hidden && !preference.matches ? window.setInterval(bounce, 8500) : undefined;
    }
    document.addEventListener('visibilitychange', updateAnimation);
    preference.addEventListener('change', updateAnimation);
    updateAnimation();
    return () => {
      document.removeEventListener('visibilitychange', updateAnimation);
      preference.removeEventListener('change', updateAnimation);
      if (timer !== undefined) window.clearInterval(timer);
      motion?.cancel();
    };
  }, []);
  return <a ref={ref} className="whatsapp-contact" href={supportWhatsApp} target="_blank" rel="noopener noreferrer" aria-label="Chat with Siliquanta Technologies on WhatsApp (opens in a new tab)" title="Chat on WhatsApp"><svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true" fill="none"><path d="M16 3.5a12.4 12.4 0 0 0-10.8 18.5L3.5 28.5l6.6-1.7A12.4 12.4 0 1 0 16 3.5Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/><path d="M11 9.7c-.4-.7-.8-.7-1.2-.7h-.7c-.3 0-.7.2-1 .6-.4.4-1.3 1.3-1.3 3.1 0 1.9 1.3 3.7 1.5 3.9.2.3 2.6 4.1 6.5 5.6 3.2 1.3 3.9 1.1 4.6 1 .7-.1 2.3-.9 2.6-1.8.3-.9.3-1.7.2-1.9-.1-.2-.5-.4-1-.7l-2.5-1.2c-.5-.2-.8-.3-1.1.2-.4.5-1 1.2-1.3 1.5-.2.3-.5.3-1 .1-1.5-.6-2.6-1.4-3.6-2.7-.4-.5-1-1.3-1.1-1.7-.2-.3 0-.5.2-.8.2-.2.5-.5.7-.8.2-.3.3-.5.4-.8.1-.3.1-.6 0-.8l-.9-2.1Z" fill="currentColor" transform="translate(1 0) scale(.96)"/></svg></a>}
