'use client';
import {useEffect,useRef} from 'react';
import {chapters} from './chapters.mjs';
import styles from './grand.module.css';

const clamp=(v:number)=>Math.min(1,Math.max(0,v));
const pixels=(v:string,fallback=0)=>Number.parseFloat(v)||fallback;
type Frame=[number,number,number,number];
type Framing={open:Frame;exploded:Frame;finale:Frame};

export default function Viewer(){
 const canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=canvas.current;
  const root=el?.closest<HTMLElement>('#silicon-grand-finale');
  const stage=el?.closest<HTMLElement>('[data-grand-sticky]');
  if(!el||!root||!stage)return;
  const status=root.querySelector<HTMLElement>('[data-grand-counter]');
 const art=el.parentElement!;
 const header=document.querySelector<HTMLElement>('header');
 const hero=stage.querySelector<HTMLElement>('[data-grand-hero] .original-hero-copy');
 const desktopCaption=stage.querySelector<HTMLElement>('[data-grand-caption="2"]');
 const portrait=matchMedia('(max-width:720px) and (orientation:portrait)');
 const viewport=window.visualViewport;
  const layout=matchMedia('(max-width:720px)'), reduce=matchMedia('(prefers-reduced-motion:reduce)');
  let engine:ReturnType<typeof import('./engine.mjs')['makeGrandFinale']>=null;
  let alive=true,visible=false,loading=false,failed=false,dirty=true,raf=0,last=0,paintedAt=0,top=0,length=1,p=-1,chapter=-1,quality=1,slow=0,headroom=0,renderMode="";
  const wake=()=>{if(!raf&&visible&&engine&&!reduce.matches&&!document.hidden)raf=requestAnimationFrame(frame)};
  function measure(){
    if(!root||!stage||!el||!engine)return;
    const viewHeight=viewport?.height??innerHeight;
    const viewWidth=viewport?.width??innerWidth;
    const viewLeft=viewport?.offsetLeft??0,viewTop=viewport?.offsetTop??0;
    const navHeight=header?.getBoundingClientRect().height;
    root.style.setProperty('--grand-viewport',viewHeight.toFixed(2)+'px');
    if(navHeight)root.style.setProperty('--nav-inset',navHeight.toFixed(2)+'px');
    const inset=pixels(getComputedStyle(stage).top);
    top=root.getBoundingClientRect().top+scrollY-inset;
    length=Math.max(1,root.offsetHeight-stage.offsetHeight);
    const size=layout.matches?[500,410]:[800,540];
    const [W,H]=size;
    const frameRect=el.getBoundingClientRect(), artRect=art.getBoundingClientRect(), stageRect=stage.getBoundingClientRect();
    const bitmapScale=Math.max(.001,Math.min(frameRect.width/W,frameRect.height/H));
    const bitmapLeft=frameRect.left+(frameRect.width-W*bitmapScale)*.5;
    const bitmapTop=frameRect.top+(frameRect.height-H*bitmapScale)*.5;
    // Measure in sticky-stage coordinates so a resize or fast scroll at the final
    // boundary does not treat an already departing stage as a shorter viewport.
    const left=Math.max(viewLeft,artRect.left,stageRect.left,bitmapLeft);
    const right=Math.min(viewLeft+viewWidth,artRect.right,stageRect.right,bitmapLeft+W*bitmapScale);
    const upper=Math.max(artRect.top,stageRect.top,bitmapTop);
    const lower=Math.min(stageRect.top+Math.max(1,viewTop+viewHeight-inset),artRect.bottom,stageRect.bottom,bitmapTop+H*bitmapScale);
    const gap=Math.max(10,Math.min(22,(right-left)*.035));
    let textRight=left,textTop=lower;
    if(hero){
      for(const block of hero.querySelectorAll<HTMLElement>('.eyebrow,h1,.original-intro,a')){
       const range=document.createRange();range.selectNodeContents(block);
       const rect=block.matches('a')?block.getBoundingClientRect():range.getBoundingClientRect();
       if(rect.width&&rect.height){textRight=Math.max(textRight,rect.right);textTop=Math.min(textTop,rect.top);}
      }
    }
    const captionStyle=desktopCaption?getComputedStyle(desktopCaption):null;
    const captionRight=stageRect.left+pixels(captionStyle?.left??'',20)+pixels(captionStyle?.maxWidth??'',365);
    const captionBottom=pixels(captionStyle?.bottom??'',126);
    const isPortrait=portrait.matches;
    const convert=(l:number,t:number,r:number,b:number):Frame=>{
      const u=Math.max(left,Math.min(l,right-2)),v=Math.max(upper,Math.min(t,lower-2));
      return [(u-bitmapLeft)/bitmapScale,(v-bitmapTop)/bitmapScale,(Math.max(u+2,Math.min(r,right))-bitmapLeft)/bitmapScale,(Math.max(v+2,Math.min(b,lower))-bitmapTop)/bitmapScale];
    };
    // On desktop the copy is beside the art. On portrait phones it is underneath.
    const topOfPortraitCaption=stageRect.bottom-captionBottom-154;
    const framing:Framing={
      open:isPortrait?convert(left,upper,right,Math.min(lower,textTop-gap)):convert(textRight+gap,upper,right,lower),
      exploded:isPortrait?convert(left,upper,right,Math.min(lower,topOfPortraitCaption-gap)):convert(Math.max(textRight,captionRight)+gap,upper,right,lower),
      finale:isPortrait?convert(left,upper,right,Math.min(lower,topOfPortraitCaption-gap)):convert(Math.max(textRight,captionRight)+gap,upper,right,lower)
    };
    const dpr=Math.min(devicePixelRatio||1,1.25);
    engine.resize(layout.matches,Math.min(layout.matches?1.15:1.25,Math.max(.42,el.offsetWidth/W*dpr*quality)),framing);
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
  const ro=new ResizeObserver(resize);ro.observe(root);ro.observe(stage);if(header)ro.observe(header);if(hero)ro.observe(hero);
  const onTypeReady=()=>{if(alive)resize()};void document.fonts.ready.then(onTypeReady);
  hero?.addEventListener('animationend',onTypeReady);
  const onVisible=()=>{if(document.hidden)suspend();else void enter()};
  const motion=()=>{
    if(reduce.matches){suspend();p=-1;chapter=-1;delete root.dataset.grandRenderer;delete root.dataset.grandPhase;root.style.removeProperty('--grand-progress');}
    else{dirty=true;void enter()}
  };
  window.addEventListener('resize',resize,{passive:true});viewport?.addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',onVisible);
  reduce.addEventListener('change',motion);layout.addEventListener('change',resize);
  return ()=>{
    alive=false;suspend();io.disconnect();ro.disconnect();engine?.dispose();
    window.removeEventListener('resize',resize);viewport?.removeEventListener('resize',resize);hero?.removeEventListener('animationend',onTypeReady);document.removeEventListener('visibilitychange',onVisible);
    reduce.removeEventListener('change',motion);layout.removeEventListener('change',resize);
  };
 },[]);
 return <canvas width={800} height={540} className={styles.canvas} ref={canvas} aria-hidden="true"/>;
}
