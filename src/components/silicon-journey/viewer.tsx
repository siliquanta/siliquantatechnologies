'use client';
import {useEffect,useRef} from 'react';
import {chapters} from './chapters.mjs';
import styles from './story.module.css';

const clamp=(v:number)=>Math.min(1,Math.max(0,v));
export default function Mark1Viewer(){
 const ref=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const canvas=ref.current,root=canvas?.closest<HTMLElement>('#mark1-journey');
  const stage=canvas?.closest<HTMLElement>('[data-mark1-stage]');
  if(!canvas||!root||!stage)return;
  const header=document.querySelector<HTMLElement>('header');
  const hero=stage.querySelector<HTMLElement>('[data-mark1-hero] .original-hero-copy');
  const indicator=stage.querySelector<HTMLElement>('[data-mark1-counter]');
  const first=stage.querySelector<HTMLElement>('[data-mark1-caption="1"]');
  const mobile=matchMedia('(max-width:720px)'),portrait=matchMedia('(max-width:720px) and (orientation:portrait)');
  const reduce=matchMedia('(prefers-reduced-motion:reduce)'),viewport=window.visualViewport;
  let engine:ReturnType<typeof import('./engine.mjs')['makeJourney']>=null;
  let raf=0,timer=0,alive=true,visible=false,loading=false,failed=false,dirty=true,last=0,paint=0,p=-1,idx=-1,quality=1,slow=0,headroom=0,top=0,length=1;
  function schedule(){
   if(!raf&&engine&&visible&&!reduce.matches&&!document.hidden)raf=requestAnimationFrame(frame);
  }
  function measure(){
   if(!root||!canvas||!stage||!engine)return;
   const h=viewport?.height??innerHeight,w=viewport?.width??innerWidth;
   const nav=header?.getBoundingClientRect().height??83;
   root.style.setProperty('--view',h.toFixed(2)+'px');
   root.style.setProperty('--nav',nav.toFixed(2)+'px');
   const newC=canvas.getBoundingClientRect(),newA=canvas.parentElement!.getBoundingClientRect(),st=stage.getBoundingClientRect();
   top=root.getBoundingClientRect().top+scrollY-nav;
   length=Math.max(1,root.offsetHeight-stage.offsetHeight);
   const W=mobile.matches?500:800,H=mobile.matches?410:540;
   const k=Math.max(.001,Math.min(newC.width/W,newC.height/H)),x=newC.left+(newC.width-W*k)*.5,y=newC.top+(newC.height-H*k)*.5;
   const edgeLeft=Math.max(0,x,st.left,newA.left),edgeRight=Math.min(w,x+W*k,st.right,newA.right);
   const edgeTop=Math.max(y,st.top,newA.top),edgeBottom=Math.min(newA.bottom,st.bottom,st.top+Math.max(1,h-nav),y+H*k);
   let copyRight=edgeLeft,copyTop=edgeBottom;
   hero?.querySelectorAll('.eyebrow,h1,.original-intro,a').forEach(el=>{
    const range=document.createRange();range.selectNodeContents(el);
    const r=el.matches('a')?el.getBoundingClientRect():range.getBoundingClientRect();
    if(r.width&&r.height){copyRight=Math.max(copyRight,r.right);copyTop=Math.min(copyTop,r.top);}
   });
   const gap=Math.max(10,Math.min(22,(edgeRight-edgeLeft)*.035));
   const l=portrait.matches?edgeLeft:Math.max(edgeLeft,Math.min(edgeRight-2,copyRight+gap));
   const pTop=first?.getBoundingClientRect();
   const reserve=pTop?.height&&pTop.top>edgeTop?pTop.top-10:edgeBottom;
   const b=Math.max(edgeTop+2,Math.min(edgeBottom,portrait.matches?copyTop-gap:reserve));
   const ratio=Math.min(mobile.matches?1.08:1.25,Math.max(.40,canvas.offsetWidth/W*Math.min(devicePixelRatio||1,1.20)*quality));
   engine.resize(mobile.matches,ratio,[(l-x)/k,(edgeTop-y)/k,(edgeRight-x)/k,(b-y)/k]);dirty=false;
  }
  function frame(now:number){
   raf=0;
   if(!engine||!root||!visible||document.hidden||reduce.matches)return;
   if(dirty)measure();
   const target=clamp((scrollY-top)/length), dt=last?Math.min(85,now-last):16.7;last=now;
   p=p<0||Math.abs(target-p)<.0007?target:p+(target-p)*(1-Math.exp(-dt/24));
   let next=0;while(next+1<chapters.length&&p>=chapters[next+1][0])next++;
   if(next!==idx){idx=next;root.dataset.mark1Chapter=String(next+1);if(indicator)indicator.textContent=String(next+1).padStart(2,'0')+' / 05';}
   const moving=Math.abs(target-p)>.0007;
   if(moving||now-paint>40){
    const at=performance.now();engine.draw(p,now);paint=now;
    const duration=performance.now()-at, progress=String(p);
    if(root.style.getPropertyValue('--journey-progress')!==progress)root.style.setProperty('--journey-progress',progress);
    slow=moving&&(duration>20||dt>31)?slow+1:Math.max(0,slow-1);
    headroom=moving&&duration<9&&dt<21?headroom+1:0;
    if(slow>=8&&quality>.62){quality=Math.max(.60,quality-.17);slow=0;headroom=0;dirty=true;}
    else if(headroom>=110&&quality<1){quality=Math.min(1,quality+.12);headroom=0;dirty=true;}
   }
   schedule();
  }
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0}
  async function start(){
   if(!alive||!visible||failed||document.hidden||reduce.matches||loading)return;
   if(engine){schedule();return}
   loading=true;
   try{
    const {makeJourney}=await import('./engine.mjs');
    if(!alive||!visible||reduce.matches||!root||!canvas)return;
    engine=makeJourney(canvas);
    if(!engine){failed=true;return}
    root.dataset.mark1Renderer='canvas';dirty=true;schedule();
   }catch{failed=true}finally{loading=false}
  }
  const request=()=>{if(engine)schedule();else if(!timer&&!failed)timer=window.setTimeout(()=>{timer=0;void start()},90)};
  const io=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)request();else stop()});io.observe(root);
  const resize=()=>{dirty=true;schedule()};
  const ro=new ResizeObserver(resize);ro.observe(root);ro.observe(stage);if(header)ro.observe(header);if(hero)ro.observe(hero);
  const onFont=()=>{if(alive)resize()};
  void document.fonts.ready.then(onFont);hero?.addEventListener('animationend',onFont);
  const hide=()=>{if(document.hidden)stop();else request()};
  const motion=()=>{if(reduce.matches){stop();p=-1;idx=-1;delete root.dataset.mark1Renderer;delete root.dataset.mark1Chapter}else {if(engine)root.dataset.mark1Renderer='canvas';dirty=true;request()}};
  window.addEventListener('resize',resize,{passive:true});viewport?.addEventListener('resize',resize,{passive:true});
  document.addEventListener('visibilitychange',hide);reduce.addEventListener('change',motion);mobile.addEventListener('change',resize);
  return ()=>{alive=false;stop();clearTimeout(timer);io.disconnect();ro.disconnect();engine?.dispose();hero?.removeEventListener('animationend',onFont);window.removeEventListener('resize',resize);viewport?.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',hide);reduce.removeEventListener('change',motion);mobile.removeEventListener('change',resize);};
 },[]);
 return <canvas ref={ref} width={800} height={540} className={styles.canvas} aria-hidden="true"/>;
}
