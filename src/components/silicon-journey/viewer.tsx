'use client';

import { useEffect, useRef } from 'react';
import styles from './story.module.css';

export default function JourneyCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const el=canvas.current;
    const root=el?.closest<HTMLElement>('#silicon-journey');
    const track=root?.querySelector<HTMLElement>('[data-journey-track]');
    if(!el||!root||!track) return;
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
    const phone=window.matchMedia('(max-width: 720px)');
    const net=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection;
    const ram=(navigator as Navigator & {deviceMemory?:number}).deviceMemory;
    const badge=root.querySelector('.'+styles.indicator)?.lastElementChild;
    const stages=Array.from(track.querySelectorAll<HTMLElement>('[data-journey-stage]'));
    let visible=false, revoked=false, failed=false, loading=false, frame=0, world:ReturnType<typeof import('./world')['createWorld']>|null=null;
    let density=1, mobile=phone.matches, p=-1, prior=0, last=-1, slow=0, layout=true;
    let timeout=0, navHeight=80;
    const sync=()=>{
      if(world&&visible&&!frame&&!document.hidden) frame=window.requestAnimationFrame(draw);
    };
    function renderSize(){
      if(!root||!world) return;
      const nav=navHeight=parseFloat(getComputedStyle(root).getPropertyValue('--nav'));
      const h=el?.parentElement?.clientHeight||Math.max(260,window.innerHeight-nav);
      world.resize(root.clientWidth,h,Math.min(density,1600/root.clientWidth,1080/h));
    }
    const draw=(now:number)=>{
      frame=0;
      if(!world||!visible||document.hidden) return;
      if(layout){renderSize();layout=false}
      const nav=navHeight;
      const trackTop=track!.getBoundingClientRect().top;
      const y=Math.max(0,nav-trackTop);
      let segment=0;
      for(let i=1;i<stages.length;i++) if(y>=stages[i].offsetTop-1) segment=i;
      const start=stages[segment].offsetTop;
      const end=stages[segment+1]?.offsetTop??(start+stages[segment].offsetHeight*.65);
      const stops=[0,.32,.52,.74,.94,1];
      const local=Math.max(0,Math.min(1,(y-start)/Math.max(1,end-start)));
      const target=stops[segment]+local*(stops[segment+1]-stops[segment]);
      const dt=prior?now-prior:16.7;
      const moving=p>=0&&Math.abs(target-p)>.002;
      p= moving ? p+(target-p)*(1-Math.exp(-Math.min(70,dt)/86)) : target;
      if(moving&&prior){
        slow=dt>36?slow+1:Math.max(0,slow-2);
        if(slow>=20&&density>.78){density=.72;renderSize();slow=0}
        else if(slow>=42){fallback('low-performance');return}
      }
      prior=now;
      if(segment!==last){
        if(badge)badge.textContent=`0${segment+1} / 05`;
        root!.dataset.activeStage=String(segment);
        last=segment;
      }
      root!.style.setProperty("--journey-progress",String(p));
      world.draw(p);
      if(Math.abs(p-target)>.0018) sync();
    };
    function fallback(mode:string){
      if(!root) return;
      cancelAnimationFrame(frame);frame=0;world?.dispose();world=null;
      root.dataset.renderer=mode;
      if(mode!=='reduced') failed=true;
    }
    const start=async()=>{
      if(revoked||failed||loading||world||!visible) return;
      if(reduce.matches){root.dataset.renderer='reduced';return}
      if(net?.saveData||(ram&&ram<=2)){fallback('low-performance');return}
      // Keep renderer parsing and context allocation off the critical hero paint.
      loading=true;
      try{
        const gl=el.getContext('webgl2',{antialias:!mobile,alpha:false,powerPreference:'low-power',failIfMajorPerformanceCaveat:true});
        if(!gl){fallback('static');return}
        const {createWorld}=await import('./world');
        if(revoked||reduce.matches||!visible) return;
        world=createWorld(el,gl,mobile);
        density=mobile?Math.min(1,devicePixelRatio):Math.min(1.25,devicePixelRatio);
        p=-1;prior=0;layout=true;
        root.dataset.renderer='webgl';
        sync();
      }catch{fallback('static')}
      finally{loading=false}
    };
    const schedule=()=>{
      if(!visible) return;
      if(world){prior=0;sync()}
      else if(!timeout&&!failed) timeout=window.setTimeout(()=>{timeout=0;void start()},140);
    };
    const observe=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule();else {cancelAnimationFrame(frame);frame=0;prior=0}}, {rootMargin:'90px 0px'});
    observe.observe(root);
    const resize=()=>{
      if(mobile!==phone.matches && world){world.dispose();world=null;mobile=phone.matches;void start()}
      else mobile=phone.matches;
      layout=true;sync();
    };
    const reduced=()=>{if(reduce.matches)fallback('reduced');else if(!failed){delete root.dataset.renderer;schedule()}};
    const lost=(event:Event)=>{event.preventDefault();fallback('context-lost')};
    const visibility=()=>{prior=0;if(!document.hidden)schedule()};
    window.addEventListener('scroll',sync,{passive:true});window.addEventListener('resize',resize,{passive:true});
    document.addEventListener('visibilitychange',visibility);
    reduce.addEventListener('change',reduced);el.addEventListener('webglcontextlost',lost);
    return ()=>{
      revoked=true;clearTimeout(timeout);cancelAnimationFrame(frame);observe.disconnect();world?.dispose();
      window.removeEventListener('scroll',sync);window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);
      reduce.removeEventListener('change',reduced);el.removeEventListener('webglcontextlost',lost);
      delete root.dataset.renderer;delete root.dataset.activeStage;root.style.removeProperty("--journey-progress");
    };
  },[]);
  return <div className={styles.canvasLayer} aria-hidden="true"><canvas ref={canvas}/></div>;
}
