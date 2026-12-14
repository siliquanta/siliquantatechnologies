'use client';
import {useEffect,useRef} from 'react';
import {artwork} from './artwork.mjs';
import styles from './visual.module.css';

export default function GoldenPrecision(){
 const ref=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const root=ref.current,hero=root?.closest<HTMLElement>('[data-gold-hero]');
  const svg=root?.querySelector<SVGSVGElement>('svg');
  if(!root||!hero||!svg)return;
  const copy=hero.querySelector<HTMLElement>('.original-hero-copy');
  const header=document.querySelector<HTMLElement>('header');
  const view=window.visualViewport;
  const portrait=matchMedia('(max-width:720px) and (orientation:portrait)');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  let engine:ReturnType<typeof import('./engine.mjs')['makeAssembly']>|null=null;
  let bounds:ReturnType<ReturnType<typeof import('./engine.mjs')['makeAssembly']>['bounds']>|null=null;
  let alive=true,visible=false,loading=false,failed=false,layout=true,raf=0,delay=0,prev=0,elapsed=0,painted=0,slow=0;
  const schedule=()=>{if(!raf&&engine&&visible&&!document.hidden&&!reduced.matches)raf=requestAnimationFrame(frame)};
  function fit(){
   if(!bounds||!root||!svg||!hero)return;
   const art=root.parentElement!.getBoundingClientRect(),stage=hero.getBoundingClientRect();
   const availableHeight=Math.min(art.height,(view?.height??innerHeight)-(header?.getBoundingClientRect().height??0));
   const visualLeft=view?.offsetLeft??0,visualRight=visualLeft+(view?.width??innerWidth);
   const left=Math.max(0,stage.left-art.left,visualLeft-art.left),right=Math.min(art.width,stage.right-art.left,visualRight-art.left);
   const top=Math.max(0,stage.top-art.top),bottom=Math.min(art.height,stage.bottom-art.top,availableHeight);
   let copyRight=left,copyTop=bottom;
   copy?.querySelectorAll<HTMLElement>('.eyebrow,h1,.original-intro,a').forEach(el=>{
    const range=document.createRange();range.selectNodeContents(el);
    const rect=el.matches('a')?el.getBoundingClientRect():range.getBoundingClientRect();
    if(rect.height&&rect.width){copyRight=Math.max(copyRight,rect.right-art.left);copyTop=Math.min(copyTop,rect.top-art.top);}
   });
   const gap=Math.max(9,Math.min(20,(right-left)*.03));
   const x0=portrait.matches?left:Math.max(left,Math.min(right-2,copyRight+gap));
   const y1=portrait.matches?Math.max(top+2,Math.min(bottom,copyTop-gap)):bottom;
   const width=Math.max(2,right-x0),height=Math.max(2,y1-top);
   const scale=Math.max(.0001,Math.min(width*.8/bounds.width,height*.8/bounds.height));
   const w=bounds.width*scale,h=bounds.height*scale;
   svg.style.width=w.toFixed(2)+'px';svg.style.height=h.toFixed(2)+'px';
   svg.style.left=(x0+(width-w)/2).toFixed(2)+'px';svg.style.top=(top+(height-h)/2).toFixed(2)+'px';
   layout=false;
  }
  function frame(now:number){
   raf=0;
   if(!engine||!root||!visible||document.hidden||reduced.matches)return;
   if(layout)fit();
   if(!prev){prev=now;if(!root.dataset.goldStarted)root.dataset.goldStarted=String(performance.timeOrigin+now);}
   const dt=now-prev;prev=now;elapsed+=dt/1000;
   slow=dt>26?Math.min(35,slow+1):Math.max(0,slow-1);
   // Full rate for the twelve-second assembly. Only decorative final pulses
   // are decimated on slower devices; static detail is never downsampled.
   if(elapsed<12||!root.dataset.goldComplete||now-painted>=38){
    engine.draw(elapsed,slow>12);root.dataset.goldElapsed=String(Math.min(elapsed,12).toFixed(3));painted=now;
   }
   schedule();
  }
  function pause(){if(raf)cancelAnimationFrame(raf);raf=0;prev=0}
  const resize=()=>{
    layout=true;
    if(reduced.matches&&engine)fit();else schedule();
  };
  async function start(){
   if(!alive||!visible||loading||failed||document.hidden||!root||!svg)return;
   if(engine){if(reduced.matches){fit();engine.draw(12,false,true);elapsed=12;root.dataset.goldElapsed='12.000';}else schedule();return;}
   loading=true;
   try{
    const {makeAssembly}=await import('./engine.mjs');
    if(!alive||!visible)return;
    engine=makeAssembly(root);
    bounds=engine.bounds();
    svg.setAttribute('viewBox',`${bounds.x} ${bounds.y} ${bounds.width} ${bounds.height}`);
    fit();
    if(reduced.matches){engine.draw(12,false,true);elapsed=12;root.dataset.goldElapsed='12.000';}
    else engine.draw(0);
    root.dataset.goldReady='true';if(!reduced.matches)schedule();
   }catch{failed=true;root.dataset.goldFailed='true';}
   finally{loading=false;}
  }
  const request=()=>{if(engine)void start();else if(!delay&&!loading&&!failed)delay=window.setTimeout(()=>{delay=0;void start()},80)};
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)request();else pause()});
  io.observe(hero);
  const ro=new ResizeObserver(resize);ro.observe(hero);if(header)ro.observe(header);if(copy)ro.observe(copy);
  const fontReady=()=>{if(alive)resize()};
  void document.fonts.ready.then(fontReady);copy?.addEventListener('animationend',fontReady);
  const visibility=()=>{if(document.hidden)pause();else request()};
  const motion=()=>{pause();if(reduced.matches&&engine){fit();engine.draw(12,false,true);elapsed=12;root.dataset.goldElapsed='12.000';}else request()};
  window.addEventListener('resize',resize,{passive:true});view?.addEventListener('resize',resize,{passive:true});portrait.addEventListener('change',resize);
  document.addEventListener('visibilitychange',visibility);reduced.addEventListener('change',motion);
  return ()=>{
   alive=false;pause();clearTimeout(delay);io.disconnect();ro.disconnect();
   window.removeEventListener('resize',resize);view?.removeEventListener('resize',resize);portrait.removeEventListener('change',resize);
   document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener('change',motion);copy?.removeEventListener('animationend',fontReady);
  };
 },[]);
 return <div className={styles.art}>
   <div ref={ref} className={styles.drawing} role="img" aria-label="Golden Precision Signature: automatic processor assembly with 24 metallic contacts, four SRAM arrays, clock routing and electrical activation" dangerouslySetInnerHTML={{__html:artwork}}/>
   <noscript><img src="/art/gold12/assembled.svg" alt="The completed Golden Precision processor" width={620} height={520}/></noscript>
 </div>;
}
