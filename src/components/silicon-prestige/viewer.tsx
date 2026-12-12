'use client';
import {useEffect,useRef} from 'react';
import styles from './prestige.module.css';

const stops=[0,.18,.42,.64,.977,1];
const unit=(v:number)=>Math.max(0,Math.min(1,v));

export default function PrestigeViewer(){
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const el=canvas.current;
    const root=el?.closest<HTMLElement>('#silicon-prestige');
    const track=root?.querySelector<HTMLElement>('[data-prestige-track]');
    if(!el||!root||!track)return;
    const landmarks=Array.from(track.querySelectorAll<HTMLElement>('[data-prestige-chapter],[data-prestige-reveal]'));
    const art=el.parentElement!;
    const indicator=art.querySelector<HTMLElement>('[data-prestige-counter]')!;
    const narrow=matchMedia('(max-width:720px)'), reduced=matchMedia('(prefers-reduced-motion:reduce)');
    let engine: ReturnType<typeof import('./engine.mjs')['createPrestige']>=null;
    let alive=true,visible=false,loading=false,failed=false,layout=true,raf=0,timer=0;
    let top=0,nav=82,points:number[]=[],p=-1,frameTime=0,stage=-1,slow=0,quality=1;
    const wake=()=>{if(!raf&&visible&&engine&&!reduced.matches&&!document.hidden)raf=requestAnimationFrame(frame)};
    function geometry(){
      if(!root||!track||!el||!engine)return;
      nav=parseFloat(getComputedStyle(root).getPropertyValue('--sticky-nav'))||82;
      top=track.getBoundingClientRect().top+scrollY;
      points=landmarks.map(n=>n.getBoundingClientRect().top+scrollY-top);
      points.push(points[4]+Math.max(180,landmarks[4].offsetHeight*.54));
      const cssWidth=el.clientWidth||art.clientWidth;
      const px=Math.min(1.5,(window.devicePixelRatio||1)*(narrow.matches?1:.92));
      engine.resize(Math.min(narrow.matches?1.1:1.48,Math.max(.42,cssWidth/720*px*quality)));
      layout=false;
    }
    function frame(now:number){
      raf=0;
      if(!engine||!root||!visible||reduced.matches||document.hidden)return;
      if(layout)geometry();
      const distance=scrollY+nav-top;
      let idx=0;
      for(let i=1;i<landmarks.length;i++)if(distance>=points[i])idx=i;
      const segment=unit((distance-points[idx])/Math.max(1,points[idx+1]-points[idx]));
      const target=stops[idx]+(stops[idx+1]-stops[idx])*segment;
      const dt=frameTime?Math.min(80,now-frameTime):16.7;
      p=p<0||Math.abs(target-p)<.0014?target:p+(target-p)*(1-Math.exp(-dt/73));
      const begin=performance.now();
      engine.draw(p);
      root.dataset.prestigeRenderer='canvas';
      root.style.setProperty('--prestige-progress',String(p));
      slow=performance.now()-begin>26?slow+1:Math.max(0,slow-1);
      if(slow>=8&&quality>.74){quality=.72;layout=true;slow=0}
      frameTime=now;
      if(stage!==idx){
        stage=idx;
        const chapter=Math.min(4,idx+1);
        indicator.textContent=`0${chapter} / 04`;
        root.dataset.prestigeStage=String(chapter);
        root.dataset.prestigeReveal=String(idx===4);
      }
      if(Math.abs(p-target)>.0014||layout)wake();else frameTime=0;
    }
    function reset(mode:string){
      cancelAnimationFrame(raf);raf=0;engine=null;p=-1;frameTime=0;stage=-1;
      if(root){root.dataset.prestigeRenderer=mode;delete root.dataset.prestigeStage;delete root.dataset.prestigeReveal;}
    }
    async function start(){
      if(!alive||!visible||loading||engine||failed||document.hidden)return;
      if(reduced.matches){root!.dataset.prestigeRenderer='reduced';return}
      loading=true;
      try{
        const make=await import('./engine.mjs');
        if(!alive||reduced.matches||!visible)return;
        engine=make.createPrestige(el!);
        if(!engine){failed=true;reset('still');return}
        layout=true;wake();
      }catch{failed=true;reset('still')}
      finally{loading=false}
    }
    function request(){
      if(engine)wake();
      else if(!timer&&!failed)timer=window.setTimeout(()=>{timer=0;void start()},140);
    }
    const io=new IntersectionObserver(([entry])=>{
      visible=entry.isIntersecting;
      if(visible)request();else{cancelAnimationFrame(raf);raf=0;frameTime=0}
    },{rootMargin:'65px 0px'});
    io.observe(root);
    const ro=new ResizeObserver(()=>{layout=true;wake()});ro.observe(track);
    const onResize=()=>{layout=true;wake()};
    const onReduce=()=>{if(reduced.matches)reset('reduced');else request()};
    const onHide=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;}else request()};
    window.addEventListener('scroll',wake,{passive:true});
    window.addEventListener('resize',onResize,{passive:true});
    document.addEventListener('visibilitychange',onHide);
    reduced.addEventListener('change',onReduce);
    return ()=>{
      alive=false;clearTimeout(timer);cancelAnimationFrame(raf);io.disconnect();ro.disconnect();
      window.removeEventListener('scroll',wake);window.removeEventListener('resize',onResize);
      document.removeEventListener('visibilitychange',onHide);reduced.removeEventListener('change',onReduce);
      delete root.dataset.prestigeRenderer;delete root.dataset.prestigeStage;delete root.dataset.prestigeReveal;
      root.style.removeProperty('--prestige-progress');
    };
  },[]);
  return <div className={styles.art} aria-hidden="true">
    <canvas ref={canvas} width={720} height={500}/>
    <div className={styles.counter}><span>SILICON PRESTIGE</span><i/><span data-prestige-counter>01 / 04</span></div>
  </div>;
}
