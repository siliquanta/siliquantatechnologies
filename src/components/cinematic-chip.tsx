'use client';

import { useEffect, useId, useRef, useState } from 'react';
import styles from './cinematic-chip.module.css';

// Geometry, ordering and easing from the approved SiliQuanta V3.3 HTML.
const pins = Array.from({ length: 24 }, (_, index) => {
  const side = Math.floor(index / 6);
  const i = index % 6;
  const t = 148 + i * 27;
  const rect = [
    { x: t, y: 64, width: 7, height: 18 },
    { x: 304, y: t - 54, width: 18, height: 7 },
    { x: 283 - i * 27, y: 250, width: 7, height: 18 },
    { x: 118, y: 229 - i * 27, width: 18, height: 7 },
  ][side];
  return { ...rect, dx: [0, 22, 0, -22][side], dy: [-22, 0, 22, 0][side] };
});
const cells = Array.from({ length: 100 }, (_, index) => {
  const i = Math.floor(index / 10), j = index % 10;
  return i >= 3 && i <= 6 && j >= 3 && j <= 6 ? [] : [{
    x: 155 + j * 13.2, y: 101 + i * 13.2, fill: (i + j) % 3 === 0 ? '#007FA8' : '#345E7A',
  }];
}).flat();
const internal = Array.from({ length: 4 }, (_, i) => {
  const y = 119 + i * 30;
  return `M158 ${y}H190V166H196 M282 ${y}H250V166H244`;
});
const traces = Array.from({ length: 12 }, (_, index) => {
  const i = Math.floor(index / 2), side = index % 2;
  const y = 30 + i * 53, end = 97 + i * 27;
  const x = side ? 432 : 8, m = side ? 390 - i * 7 : 50 + i * 7, e = side ? 322 : 118;
  return { x, y, d: `M${e} ${end}H${side ? e + 14 : e - 14}L${m} ${y}H${x}` };
});
const labels = ['Foundation', 'Pins', 'Cells', 'Routing', 'Active'];
const descriptions = ['01 / SUBSTRATE FORMATION', '02 / PRECISION PIN ASSEMBLY', '03 / CELL PLACEMENT', '04 / CIRCUIT ROUTING', '05 / CHIP ACTIVATED'];
const endOfAssembly = 10.5;
const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => { const v = clamp(x); return v * v * (3 - 2 * v); };
const attr = (node: Element, key: string, value: string | number) => {
  const next = String(value);
  if (node.getAttribute(key) !== next) node.setAttribute(key, next);
};

export default function CinematicChip() {
  const id = `chip-v33-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLProgressElement>(null);
  const controller = useRef<{ replay(): void; pause(value: boolean): void; speed(value: number): void } | null>(null);
  const [paused, setPaused] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [reduced, setReduced] = useState(false);
  const [ready, setReady] = useState(false);
  const [phase, setPhase] = useState(4);

  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const query = (name: string) => container.querySelector(`[data-part="${name}"]`)!;
    const nodes = {
      base: query('base'), die: query('die'), pins: Array.from(query('pins').children),
      cells: Array.from(query('cells').children), internal: Array.from(query('internal').children),
      core: query('core'), traces: Array.from(query('traces').children, group => Array.from(group.children)),
      waves: Array.from(query('waves').children), scanner: query('scanner'), flash: query('flash'),
      assembly: query('assembly'), counter: query('counter'),
    };
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let elapsed = 0, last: number | null = null, raf = 0, currentPhase = -1;
    let visible = typeof IntersectionObserver === 'undefined', playing = true, rate = 1;
    let needsAssembly = true;

    function draw(input: number, still = false) {
      const t = still ? 12 : input;
      if (needsAssembly || t < endOfAssembly) {
        const base = ease(t / .55), die = ease((t - .55) / .45);
        attr(nodes.base, 'opacity', base);
        attr(nodes.base, 'transform', `translate(0 ${18 * (1 - base)})`);
        attr(nodes.die, 'opacity', die);
        attr(nodes.die, 'transform', `translate(0 ${-14 * (1 - die)})`);
        nodes.pins.forEach((node, i) => {
          const a = ease((t - 1 - i * .16) / .16);
          attr(node, 'opacity', a);
          attr(node, 'transform', `translate(${pins[i].dx * (1 - a)} ${pins[i].dy * (1 - a)})`);
        });
        nodes.cells.forEach((node, i) => attr(node, 'opacity', ease((t - 4.9 - i * .012) / .28)));
        nodes.internal.forEach((node, i) => {
          const a = ease((t - 6.15 - i * .1) / .4);
          attr(node, 'stroke-dasharray', `${a * 100} 100`);
          attr(node, 'opacity', a * .65);
        });
        attr(nodes.core, 'opacity', ease((t - 6.3) / .4));
        nodes.traces.forEach(([line, , , node], i) => {
          const a = ease((t - 6.9 - i * .19) / .19);
          attr(line, 'stroke-dasharray', `${a * 100} 100`);
          attr(node, 'opacity', a);
        });
        if (bar.current) bar.current.value = clamp(t / endOfAssembly);
        needsAssembly = t < endOfAssembly;
      }
      nodes.traces.forEach(([, tail, packet, node], i) => {
        const power = ease((t - 9.25 - i * .09) / .65);
        const off = -((t * 32 + i * 11) % 100);
        attr(tail, 'opacity', power * .4);
        attr(packet, 'opacity', power);
        if (power > 0) {
          attr(tail, 'stroke-dashoffset', off);
          attr(packet, 'stroke-dashoffset', off);
        }
        attr(node, 'fill', power > 0 ? `rgba(130,217,243,${.35 + .25 * Math.sin(t * 2 + i)})` : '#142D4E');
      });
      const power = ease((t - 9.25) / .8);
      attr(nodes.flash, 'opacity', t < 9.25 || t >= 10.45 ? 0 : Math.sin(Math.PI * clamp((t - 9.25) / 1.2)) * .75);
      nodes.waves.forEach((node, i) => {
        const f = (((t - 9.25 + i * 2) % 4 + 4) % 4) / 4;
        attr(node, 'opacity', power * .55 * (1 - f));
        attr(node, 'transform', `translate(220 166) scale(${.95 + f * .65}) translate(-220 -166)`);
      });
      attr(nodes.scanner, 'opacity', power * .7);
      attr(nodes.scanner, 'transform', `translate(0 ${65 + 65 * Math.sin(t * 1.2)})`);
      attr(nodes.assembly, 'transform', `translate(0 ${power * Math.sin((t - 9.25) * .85) * 3.5})`);

      const stage = t < 1 ? 0 : t < 4.9 ? 1 : t < 6.9 ? 2 : t < 9.25 ? 3 : 4;
      if (currentPhase !== stage) { currentPhase = stage; setPhase(stage); }
      const count = pins.filter((_, i) => ease((t - 1 - i * .16) / .16) >= .999).length;
      const counter = t >= endOfAssembly ? 'LIVE CIRCUIT VISUALIZATION' :
        stage === 4 ? 'POWERING UP CIRCUIT NETWORK' : stage === 3 ? 'CONNECTING SIGNAL PATHS' : `${count} / 24 PINS CONNECTED`;
      if (nodes.counter.textContent !== counter) nodes.counter.textContent = counter;
    }
    function canAnimate() { return playing && visible && !media.matches && !document.hidden; }
    function sync() {
      if (canAnimate()) {
        if (!raf) raf = requestAnimationFrame(frame);
      } else {
        cancelAnimationFrame(raf);
        raf = 0;
        last = null;
      }
    }
    function frame(now: number) {
      raf = 0;
      if (!canAnimate()) { last = null; return; }
      if (last !== null) elapsed += Math.min((now - last) / 1000, .05) * rate;
      last = now;
      draw(elapsed);
      sync();
    }
    function changeMotion() {
      setReduced(media.matches);
      if (!media.matches) elapsed = endOfAssembly;
      needsAssembly = true;
      draw(elapsed, media.matches);
      sync();
    }
    controller.current = {
      replay() {
        elapsed = 0;
        last = null;
        playing = true;
        needsAssembly = true;
        draw(0);
        sync();
      },
      pause(value) { playing = !value; sync(); },
      speed(value) { rate = value; },
    };
    const observer = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    observer?.observe(container);
    document.addEventListener('visibilitychange', sync);
    media.addEventListener('change', changeMotion);
    setReduced(media.matches);
    draw(0, media.matches);
    setReady(true);
    sync();
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
      document.removeEventListener('visibilitychange', sync);
      media.removeEventListener('change', changeMotion);
      controller.current = null;
    };
  }, []);

  return <div className={styles.chip} ref={root} data-chip-version="3.3">
<svg viewBox="0 0 440 340" width="440" height="340" role="img" aria-label="Version 3.3 cinematic semiconductor assembly">
      <defs>
      <linearGradient id={id+"-metal"} x2="1" y2="1"><stop stopColor="#B0CDDD"/><stop offset=".22" stopColor="#355C7A"/><stop offset=".6" stopColor="#142D4E"/><stop offset="1" stopColor="#6D99B5"/>
      </linearGradient>
      <linearGradient id={id+"-pin"}><stop stopColor="#D4E8F2"/><stop offset=".5" stopColor="#82A5BE"/><stop offset="1" stopColor="#355C7A"/>
      </linearGradient>
      <radialGradient id={id+"-halo"}><stop stopColor="#82D9F3" stopOpacity=".23"/><stop offset="1" stopColor="#82D9F3" stopOpacity="0"/>
      </radialGradient>
      <filter id={id+"-glow"} x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="2.2"/>
      </filter>
      <linearGradient id={id+"-scan"}><stop stopColor="#82D9F3" stopOpacity="0"/><stop offset=".5" stopColor="#D9F8FF"/><stop offset="1" stopColor="#82D9F3" stopOpacity="0"/>
      </linearGradient>
      </defs>
      <g data-part="assembly">
      <ellipse cx="220" cy="165" rx="210" ry="165" fill={`url(#${id}-halo)`}/>
      <g data-part="waves">{[0,1].map(i=><rect key={i} x={139} y={85} width={162} height={162} rx={10} fill="none" stroke="#82D9F3"/>)}</g>
      <g data-part="traces">{traces.map(({d,x,y},i)=>(
      <g key={i}>
        <path d={d} pathLength={100} fill="none" stroke="#547B98" strokeWidth={1.4}/>
        <path d={d} pathLength={100} fill="none" stroke="#82D9F3" strokeWidth={5} filter={`url(#${id}-glow)`} strokeDasharray="24 76"/>
        <path d={d} pathLength={100} fill="none" stroke="#D9F8FF" strokeWidth={1.8} strokeLinecap="round" strokeDasharray="7 93"/>
        <circle cx={x} cy={y} r={3} fill="#142D4E" stroke="#82D9F3"/>
      </g>
    ))}</g>
      <g data-part="base"><rect x="132" y="87" width="176" height="176" rx="10" fill="#081D31"/><rect x="132" y="78" width="176" height="176" rx="10" fill={`url(#${id}-metal)`} stroke="#82D9F3" strokeOpacity=".7"/>
      </g>
      <g data-part="die"><rect x="144" y="90" width="152" height="152" rx="5" fill="#0D233A" stroke="#547B98"/><rect x="151" y="97" width="138" height="138" rx="3" fill="#183A55" stroke="#82D9F3" strokeOpacity=".5"/>
      </g>
      <g data-part="pins">{pins.map(({x,y,width,height},i)=><rect key={i} x={x} y={y} width={width} height={height} rx={1.5} fill={`url(#${id}-pin)`}/>)}</g>
      <g data-part="cells">{cells.map(({x,y,fill},i)=><rect key={i} x={x} y={y} width={10} height={10} rx={1} fill={fill} stroke="#82D9F3" strokeOpacity={.3} strokeWidth={.5}/>)}</g>
      <g data-part="internal">{internal.map((d,i)=><path key={i} d={d} fill="none" stroke="#82D9F3" strokeWidth={.8} pathLength={100}/>)}</g>
      <g data-part="core"><rect x="196" y="143" width="48" height="48" rx="4" fill="#007FA8" stroke="#82D9F3"/><rect x="200" y="147" width="40" height="40" rx="3" fill="#142D4E"/>
      <text x="220" y="171" fill="white" fontSize="12" fontWeight="bold" textAnchor="middle">VLSI</text>
      </g><rect opacity="0" data-part="scanner" x="151" y="100" width="138" height="2" fill={`url(#${id}-scan)`}/><rect opacity="0" data-part="flash" x="132" y="78" width="176" height="176" rx="10" fill="none" stroke="#D9F8FF" strokeWidth="3" filter={`url(#${id}-glow)`}/>
      </g>
      <text data-part="counter" x="220" y="304" fill="#82D9F3" fontSize="9" textAnchor="middle" letterSpacing="1.5">LIVE CIRCUIT VISUALIZATION</text>
      </svg>
    <div className={styles.status} aria-live="polite">{descriptions[phase]}</div>
    <progress className={styles.progress} ref={bar} max={1} value={1} aria-label="Chip assembly progress"/>
    <ol className={styles.phases} aria-label="Chip assembly stages">{labels.map((label, i) => (
      <li key={label} className={i <= phase ? styles.active : undefined} aria-current={i === phase ? 'step' : undefined}>{label}</li>
    ))}</ol>
    <div className={styles.controls} role="group" aria-label="Chip animation controls">
      <button type="button" disabled={!ready || reduced} onClick={() => { setPaused(false); controller.current?.replay(); }}>Replay assembly</button>
      <button type="button" disabled={!ready || reduced} aria-pressed={paused} onClick={() => {
        const next = !paused; setPaused(next); controller.current?.pause(next);
      }}>{paused ? 'Resume motion' : 'Pause motion'}</button>
      <button type="button" disabled={!ready || reduced} onClick={() => {
        const next = speed === 1 ? .5 : speed === .5 ? 2 : 1; setSpeed(next); controller.current?.speed(next);
      }}>Speed: {speed}×</button>
    </div>
  </div>;
}
