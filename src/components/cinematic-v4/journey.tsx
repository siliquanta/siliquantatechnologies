'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { chapters, workflow } from './content';
import { FinFet, MetalStack } from './schematics';
import styles from './journey.module.css';

const desktopQuery = '(min-width: 1050px) and (min-height: 710px) and (prefers-reduced-motion: no-preference)';
const number = (i: number) => String(i + 1).padStart(2, '0');
const clamp = (n: number) => Math.max(0, Math.min(1, n));

export default function CinematicJourney() {
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const [chapter, setChapter] = useState(0);
  const [artwork, setArtwork] = useState(0);
  const [separated, setSeparated] = useState(false);
  const [conducting, setConducting] = useState(false);

  useEffect(() => {
    const frame = stage.current;
    const runway = track.current;
    if (!frame || !runway) return;
    const query = window.matchMedia(desktopQuery);
    const panels = Array.from(frame.querySelectorAll<HTMLElement>('[data-v4-chapter]'));
    const renders = panels.map(panel => panel.querySelector<HTMLElement>('[data-v4-artwork]'));
    let requested = 0;
    const loadArtwork = (i: number) => {
      if (!renders[i] || (requested & (1 << i))) return;
      requested |= 1 << i;
      setArtwork(mask => mask | (1 << i));
    };
    const meters = progress.current;
    let raf = 0, active = -1, nearby = true;
    const activate = (i: number) => {
      if (i === active) return;
      const old = panels[active];
      const focusWasInOld = query.matches && !!old?.contains(document.activeElement);
      active = i;
      panels.forEach((panel, j) => {
        panel.dataset.current = String(i === j);
        panel.inert = query.matches && i !== j;
      });
      if (focusWasInOld) frame.querySelector<HTMLAnchorElement>(`[data-v4-link="${i}"]`)?.focus({preventScroll:true});
      setChapter(i);
    };
    const draw = () => {
      raf = 0;
      if (!query.matches || !nearby) return;
      const inset = parseFloat(getComputedStyle(frame).top) || 0;
      const range = Math.max(1, runway.offsetHeight - frame.offsetHeight);
      const progress = clamp((inset - runway.getBoundingClientRect().top) / range);
      const t = progress * (panels.length - 1);
      const i = Math.round(t);
      // Don’t compete with the existing hero for bandwidth. Preload the next
      // scene once visitors approach the stage; keep already decoded art mounted.
      if (frame.getBoundingClientRect().top < window.innerHeight - 110) {
        loadArtwork(i);
        const next = t < i ? i - 1 : i + 1;
        if (Math.abs(t - i) > .12 && next >= 0) loadArtwork(next);
      }
      panels.forEach((panel, j) => {
        const x = clamp(1 - Math.abs(t - j));
        const ease = x * x * (3 - 2 * x);
        panel.style.setProperty('--v4-opacity', String(ease));
        panel.dataset.shown = String(x > 0 || j === i);
        if (renders[j] && x > 0) panel.style.setProperty('--v4-zoom', String(1 + clamp(t - j + .5) * .14));
      });
      meters?.style.setProperty('--v4-progress', String(progress));
      activate(i);
    };
    const schedule = () => {
      if (!raf && nearby && query.matches && !document.hidden) raf = requestAnimationFrame(draw);
    };
    const viewport = new IntersectionObserver(([entry]) => {
      nearby = entry.isIntersecting;
      schedule();
    }, {rootMargin: '180px 0px'});
    viewport.observe(runway);
    const activity = new IntersectionObserver(([entry]) => {
      frame.dataset.onScreen = String(entry.isIntersecting);
    });
    activity.observe(frame.querySelector("[data-v4-signal]") ?? frame);
    const mobile = new IntersectionObserver(entries => {
      if (query.matches) return;
      const nearest = entries.filter(e => e.isIntersecting).sort((a,b) => b.intersectionRatio-a.intersectionRatio)[0];
      if (nearest) {
        const i = panels.indexOf(nearest.target as HTMLElement);
        if (i >= 0) activate(i);
      }
    }, {rootMargin: '-23% 0px -37% 0px', threshold: [0, .1, .25]});
    panels.forEach(panel => mobile.observe(panel));
    const artObserver = new IntersectionObserver(entries => {
      if (query.matches) return;
      entries.forEach(entry => {
        if (entry.isIntersecting) loadArtwork(renders.indexOf(entry.target as HTMLElement));
      });
    }, {rootMargin:'130px 0px'});
    renders.forEach(render => { if (render) artObserver.observe(render); });
    function refresh() {
      active = -1;
      if (query.matches) {
        draw();
      } else {
        panels.forEach((panel) => {
          panel.inert = false;
          delete panel.dataset.shown;
          panel.style.removeProperty('--v4-opacity');
          panel.style.removeProperty('--v4-zoom');
        });
        const centre = window.innerHeight * .45;
        const i = panels.findIndex(panel => {
          const box = panel.getBoundingClientRect();
          return box.top <= centre && box.bottom > centre;
        });
        activate(Math.max(i, 0));
      }
    }
    const size = new ResizeObserver(schedule);
    size.observe(frame);
    size.observe(runway);
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    const visibility = () => {
      frame.dataset.tabVisible = String(!document.hidden);
      schedule();
    };
    document.addEventListener('visibilitychange', visibility);
    query.addEventListener('change', refresh);
    refresh();
    return () => {
      cancelAnimationFrame(raf);
      viewport.disconnect(); activity.disconnect(); mobile.disconnect(); artObserver.disconnect(); size.disconnect();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      document.removeEventListener('visibilitychange', visibility);
      query.removeEventListener('change', refresh);
    };
  }, []);

  function jump(event: MouseEvent<HTMLAnchorElement>, i: number) {
    const runway = track.current, frame = stage.current;
    if (!runway || !frame || !window.matchMedia(desktopQuery).matches || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const inset = parseFloat(getComputedStyle(frame).top) || 0;
    const top = window.scrollY + runway.getBoundingClientRect().top - inset;
    const run = Math.max(1, runway.offsetHeight - frame.offsetHeight);
    window.scrollTo({top: top + run * i / (chapters.length - 1), behavior: 'smooth'});
  }

  return (
    <section id="cinematic-v4" className={styles.journey} aria-labelledby="v4-title">
      <div className={styles.intro}>
        <div>
          <span className={styles.kicker}>SILICON JOURNEY / V4</span>
          <h2 id="v4-title">Cinematic Engineering Edition</h2>
        </div>
        <p>Five chapters, from the circuit board down to the transistor.</p>
      </div>
      <div className={styles.runway} ref={track}>
        <div ref={stage} className={styles.stage}>
          <nav aria-label="Silicon journey chapters" className={styles.rail}>
            {chapters.map((item, i) => (
              <a key={item.id} href={`#v4-${item.id}`} data-v4-link={i} aria-current={chapter === i ? 'step' : undefined}
                onClick={event => jump(event, i)}><span>{number(i)}</span> {item.short}</a>
            ))}
            <a href="#v4-workflow" className={styles.workflowLink}>Workflow ↓</a>
          </nav>
          <div className={styles.scenes}>
            {chapters.map((item, i) => (
              <section className={styles.scene} key={item.id} id={`v4-${item.id}`}
                aria-labelledby={`v4-${item.id}-title`} data-v4-chapter={i}>
                <div className={styles.copy}>
                  <p className={styles.kicker}>{number(i)} / SEMICONDUCTOR ENGINEERING</p>
                  <h3 id={`v4-${item.id}-title`}>{item.title[0]}<em>{item.title[1]}</em></h3>
                  <p className={styles.description}>{item.description}</p>
                </div>
                <div className={styles.visual}>
                  {'image' in item ? (
                    <div className={styles.render} data-v4-artwork="">
                      {(artwork & (1 << i)) !== 0 && <Image {...item.image} unoptimized decoding="async" />}
                      <noscript><Image {...item.image} unoptimized loading="lazy" decoding="async" /></noscript>
                      <span className={styles.target} aria-hidden="true"><span/>{number(i)} / CONCEPT VIEW</span>
                    </div>
                  ) : (
                    <div className={styles.diagram} data-separated={separated} data-conducting={conducting}>
                      {item.id === 'interconnects' ? <MetalStack/> : <FinFet/>}
                    </div>
                  )}
                </div>
                <aside className={styles.notes} aria-label={`${item.short} annotations`}>
                  <div className={styles.noteHeader}>{item.label}<span>{item.kind}</span></div>
                  <ol>
                    {item.annotations.map(([name, body], j) => (
                      <li key={name}><span aria-hidden="true">{number(j)}</span><div><strong>{name}</strong><p>{body}</p></div></li>
                    ))}
                  </ol>
                </aside>
                {!('image' in item) && (
                  <div className={styles.control}>
                    {item.id === 'interconnects'
                      ? <button type="button" aria-pressed={separated} onClick={() => setSeparated(value => !value)}>Separate metal layers</button>
                      : <button type="button" aria-pressed={conducting} onClick={() => setConducting(value => !value)}>Illustrate channel conduction</button>}
                  </div>
                )}
              </section>
            ))}
          </div>
          <div className={styles.meter} aria-hidden="true">
            <span>SCROLL TO EXPLORE</span><div className={styles.meterTrack}><div ref={progress}/></div>
            <span>{number(chapter)} / {String(chapters.length).padStart(2, '0')}</span>
          </div>
        </div>
      </div>
      <div className={styles.workflow} id="v4-workflow">
        <span className={styles.kicker}>SILIQUANTA TECHNOLOGIES</span>
        <h3>From RTL to GDSII</h3>
        <p>The six stages of the physical design workflow.</p>
        <ol>
          {workflow.map(([name, body], i) => (
            <li key={name}><span className={styles.kicker} aria-hidden="true">{number(i)}</span><h4>{name}</h4><p>{body}</p></li>
          ))}
        </ol>
        <p className={styles.disclaimer}>Concept imagery and interactive schematics are illustrative, not verified chip layouts or device simulations.</p>
      </div>
    </section>
  );
}
