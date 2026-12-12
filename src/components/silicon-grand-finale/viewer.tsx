'use client';
import {useEffect,useRef} from 'react';
import {chapters} from './chapters.mjs';
import styles from './grand.module.css';

const clamp=(v:number)=>Math.min(1,Math.max(0,v));

export default function Viewer(){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=canvas.current;
  const root=el?.closest<HTMLElement>('#silicon-grand-finale');
  const stage=el?.closest<HTMLElement>('[data-grand-sticky]');
  if(!el||!root||!stage)return;
  const status=root.querySelector<HTMLElement>('[data-grand-counter]');
  const layout=matchMedia('(max-width:720px)'), reduce=matchMedia('(prefers-reduced-motion:reduce)');
  let engine:ReturnType<typeof import('./engine.mjs')['makeGrandFinale']>=null;
  let alive=true,visible=false,loading=false,failed=false,dirty=true,raf=0,last=0,paintedAt=0,top=0,length=1,p=-1,chapter=-1,quality=1,slow=0,headroom=0,renderMode="";
  const wake=()=>{if(!raf&&visible&&engine&&!reduce.matches&&!document.hidden)raf=requestAnimationFrame(frame)};
  function measure(){
    if(!root||!stage||!el||!engine)return;
    const inset=parseFloat(getComputedStyle(stage).top)||0;
    top=root.getBoundingClientRect().top+scrollY-inset;
    length=Math.max(1,root.offsetHeight-stage.offsetHeight);
    const dpr=Math.min(devicePixelRatio||1,1.25);
    engine.resize(layout.matches,Math.min(layout.matches?1.15:1.25,Math.max(.42,el.offsetWidth/(layout.matches?500:800)*dpr*quality)));
    dirty=false;
  }
  function frame(now:number){
    raf=0;
    if(!root||!engine||!visible||reduce.matches||document.hidden)return;
    if(dirty)measure();
    const target=clamp((scrollY-top)/length);
    const dt=last?Math.min(85,now-last):16.7;last=now;
    p=p<0||Math.abs(p-target)<.0005?target:p+(target-p)*(1-Math.exp(-dt/23));
    let i=0;while(i+1<chapters.length&&p>=chapters[i+1][0])i++;
    if(i!==chapter){
      chapter=i;root.dataset.grandPhase=String(i+1);
      if(status)status.textContent=String(i+1).padStart(2,'0')+' / 09';
    }
    // Retain live electrical activity, but do not repaint the expensive microcircuit scene
    // while the reader is idle at full monitor refresh.
    const moving=Math.abs(target-p)>.0005;
    if(moving||now-paintedAt>32||root.dataset.grandRenderer!=='canvas'){
     const start=performance.now();engine.draw(p,now);paintedAt=now;
     if(root.dataset.grandRenderer!=='canvas')root.dataset.grandRenderer='canvas';
     if(renderMode!==engine.mode){renderMode=engine.mode;root.dataset.grandPipeline=renderMode;}
     const progress=String(p);
     if(root.style.getPropertyValue('--grand-progress')!==progress)root.style.setProperty('--grand-progress',progress);
     const duration=performance.now()-start;
     slow=moving&&(duration>20||dt>29)?slow+1:Math.max(0,slow-1);
     headroom=moving&&duration<10&&dt<21?headroom+1:0;
     if(slow>=7&&quality>.61){quality=Math.max(.6,quality-.16);dirty=true;slow=0;headroom=0}
     else if(headroom>=100&&quality<1){quality=Math.min(1,quality+.12);dirty=true;headroom=0}
    }
    wake();
  }
  function suspend(){if(raf)cancelAnimationFrame(raf);raf=0;last=0}
  async function enter(){
    if(!alive||!visible||document.hidden||reduce.matches||failed)return;
    if(engine){wake();return}
    if(loading)return;
    loading=true;
    try{
      const {makeGrandFinale}=await import('./engine.mjs');
      if(!alive||!visible||reduce.matches)return;
      engine=makeGrandFinale(el!);
      if(!engine){failed=true;return}
      root!.dataset.grandRenderer='canvas';
      dirty=true;wake();
    }catch{failed=true;}finally{loading=false}
  }
  const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)void enter();else suspend()});
  io.observe(root);
  const resize=()=>{dirty=true;wake()};
  const ro=new ResizeObserver(resize);ro.observe(root);ro.observe(stage);
  const onVisible=()=>{if(document.hidden)suspend();else void enter()};
  const motion=()=>{
    if(reduce.matches){suspend();p=-1;chapter=-1;delete root.dataset.grandRenderer;delete root.dataset.grandPhase;root.style.removeProperty('--grand-progress');}
    else{dirty=true;void enter()}
  };
  window.addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',onVisible);
  reduce.addEventListener('change',motion);layout.addEventListener('change',resize);
  return ()=>{
    alive=false;suspend();io.disconnect();ro.disconnect();engine?.dispose();
    window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',onVisible);
    reduce.removeEventListener('change',motion);layout.removeEventListener('change',resize);
  };
 },[]);
 return <canvas width={800} height={540} className={styles.canvas} ref={canvas} aria-hidden="true"/>;
}
