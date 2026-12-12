// The exact reference geometry, with coincident static details batched by paint.
// Separate SVG elements remain for each independently animated pin, cell and via.
export function makeAssembly(root){
 const q=s=>root.querySelector(s),ns='http://www.w3.org/2000/svg';
function el(g,t,a){let e=document.createElementNS(ns,t);for(let k in a)e.setAttribute(k,a[k]);(typeof g==='string'?q(g):g).append(e);return e}
let pins=[],cells=[],memory=[],vias=[],outer=[],routes=[],clock=[],waves=[],micro=[];
const combined=(start,end,step,fn)=>Array.from({length:Math.ceil((end-start)/step)},(_,i)=>fn(start+i*step)).join(' ');
el('#grid12','path',{d:combined(0,620,25,i=>`M${i} 0V460 M0 ${i}H620`),stroke:'#82d9f3','stroke-width':.5});
for(const i of [0,1]){
 el('#brush12','path',{d:combined(i,39,2,n=>`M271 ${207+n*2}H349`),stroke:i?'#ffffff':'#795e38','stroke-width':.3,opacity:.13});
 el('#backbrush12','path',{d:combined(i,130,2,n=>`M180 ${115+n*2}H440`),stroke:i?'#fff0ce':'#8b7047','stroke-width':.35,opacity:.17});
}
for(let s=0;s<4;s++){const g=el('#machine12','g',{transform:`rotate(${s*90} 310 245)`});for(const i of [0,1])el(g,'path',{d:combined(i,70,2,n=>`M${174+n*3.9} 96v2`),stroke:i?'#fff':'#081827','stroke-width':.4,opacity:.3})}
function route(g,d,color,w){let a={d,fill:'none',pathLength:100,'stroke-linejoin':'round'};return{b:el(g,'path',{...a,stroke:color,'stroke-width':w}),p:el(g,'path',{...a,stroke:'#d9f8ff','stroke-width':w+.55,'stroke-dasharray':'3 97','stroke-linecap':'round'})}}
for(let s=0;s<4;s++){
let pg=el('#pins12','g',{transform:`rotate(${s*90} 310 245)`}),og=el('#outer12','g',{transform:`rotate(${s*90} 310 245)`}),ig=el('#routes12','g',{transform:`rotate(${s*90} 310 245)`});
for(let i=0;i<6;i++){
let x=190+i*48,p=el(pg,'g',{'data-gold-pin':pins.length+1});
el(p,'rect',{x:x-7,y:94,width:14,height:21,rx:2,fill:'#081a28',stroke:'#6b8596','stroke-width':.5});
el(p,'path',{d:`M${x-5} 95H${x+5}V109L${x+3.5} 112H${x-3.5}L${x-5} 109Z`,fill:'url(#g12)',stroke:'#e4d0a4','stroke-width':.45});
el(p,'path',{d:`M${x-4} 96H${x+4} M${x-4} 97V107`,stroke:'#fff1d2','stroke-width':.6,opacity:.75});
el(p,'path',{d:`M${x-4} 109H${x+4}`,stroke:'#665032','stroke-width':.8});pins.push(p);
let end=x+(i-2.5)*7,o=route(og,`M${x} 94V66L${end} 39V24`,'#7193a9',1);
o.n=el(og,'circle',{cx:end,cy:24,r:2.3,fill:'#142d4e',stroke:'#82d9f3','stroke-width':.7});outer.push(o);
routes.push(route(ig,`M${x} 112V124H${x+(i<3?12:-12)}V${180+i%3*6}H${280+i*12}V198`,i%3===0?'#c6ae7e':'#7fb8ca',.75));
}}
for(let x of [192,376])for(let y of [127,311]){
let g=el('#arch12','g',{'data-gold-sram':memory.length+1});memory.push(g);
el(g,'rect',{x,y,width:52,height:52,rx:2,fill:'#142b40',stroke:'#829da9','stroke-width':.6});
const bits=['',''];let lines='';
for(let i=0;i<14;i++)for(let j=0;j<12;j++){
 const xx=x+3+j*3.9,yy=y+3+i*3.3;
 bits[(i+j)%5?0:1]+=`M${xx} ${yy}h2.8v2.4h-2.8Z `;
 lines+=`M${xx+.6} ${yy+.5}v1.5h1.5 `;
}
for(const i of [0,1])el(g,'path',{d:bits[i],fill:i?'#a1a5b5':'#4c6e80'});
el(g,'path',{d:lines,stroke:'#aac1c9','stroke-width':.25,fill:'none'});
el(g,'path',{d:combined(0,6,1,i=>`M${x+2} ${y+4+i*8.7}H${x+50}`),stroke:'#bda77d','stroke-width':.5});
el(g,'rect',{x:x+5,y:y+21,width:42,height:11,rx:1,fill:'#10263a'});
el(g,'text',{x:x+26,y:y+29,'text-anchor':'middle','font-size':6,fill:'#bde5f5'}).textContent='SRAM';
}
let regions=[[249,127,122,52],[192,184,66,122],[362,184,66,122],[249,311,122,52]];
regions.forEach(([x,y,w,h],k)=>{
let g=el('#arch12','g',{});
el(g,'rect',{x,y,width:w,height:h,rx:2,fill:'#0d2537',stroke:'#5c8296','stroke-width':.5});
for(let yy=y+4;yy<y+h-7;yy+=8){
let xx=x+3,n=0;
while(xx<x+w-9){
let cw=Math.min([7,11,15,9,19][(n+k+Math.floor(yy/8))%5],x+w-xx-2),c=el(g,'g',{'data-gold-logic':cells.length+1});cells.push(c);
el(c,'rect',{x:xx,y:yy,width:cw,height:5.8,rx:.35,fill:'url(#c12)',stroke:'#7595a0','stroke-width':.25});
let fins='',finShadows='';
for(let a=xx+1.5;a<xx+cw-1;a+=2.2){fins+=`M${a} ${yy+.6}v4.6 `;finShadows+=`M${a+.6} ${yy+1}v3.8 `;}
el(c,'path',{d:fins,stroke:n%3?'#789ba7':'#c6ad7d','stroke-width':.7});
el(c,'path',{d:finShadows,stroke:'#0b2335','stroke-width':.4});
let d=`M${xx+.5} ${yy+2}H${xx+cw*.55}v2H${xx+cw-.5}`;
el(c,'path',{d,stroke:'#cdb681','stroke-width':.5,fill:'none'});
if(n%4===0)micro.push(el(c,'path',{d,stroke:'#bceeff','stroke-width':.65,fill:'none',opacity:0}));
if(n%2===0){let v=el('#vias12','g',{});vias.push(v);el(v,'circle',{cx:xx+cw/2,cy:yy+6.9,r:1.1,fill:'#6e5b3c'});el(v,'circle',{cx:xx+cw/2,cy:yy+6.9,r:.7,fill:'#d6bc8c'});el(v,'circle',{cx:xx+cw/2,cy:yy+6.9,r:.3,fill:'#fff0ce'})}
xx+=cw+1.8;n++;
}
el(g,'path',{d:`M${x+2} ${yy-1}H${x+w-2}`,stroke:'#a28d68','stroke-width':.45});
}
});
for(let s of [-1,1])for(let v of [-1,1]){let x=310+s*62,y=245+v*61;clock.push(route('#clock12',`M${310+s*47} 245H${x}V${y}H${310+s*110} M${x} ${y}V${245+v*108}`,'#cdb482',1))}
for(let i=0;i<2;i++)waves.push(el('#waves12','rect',{x:160,y:95,width:300,height:300,rx:13,fill:'none',stroke:'#82d9f3'}));

 const clamp=x=>Math.max(0,Math.min(1,x));
 const ease=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)};
 const writes=new WeakMap();
 const set=(e,k,v)=>{
   let values=writes.get(e);
   if(!values){values=Object.create(null);writes.set(e,values);}
   if(values[k]!==v){values[k]=v;e.setAttribute(k,v);}
 };
 const number=n=>Math.round(n*1000)/1000;
 const op=(e,v)=>set(e,'opacity',number(v));
 const shift=(e,y)=>set(e,'transform',`translate(0 ${number(y)})`);
 const track=[['base12',0,.55,20],['back12',.55,.65,-32],['ins12',1.4,.35,-20],['die12',1.75,.45,-18],['core12',8.85,.4,-20]];
 const [chip,arch,labels,caption,led,reflection]=['chip12','arch12','labels12','count12','led12','reflect12'].map(id=>q('#'+id));
 const layers=track.map(a=>[q('#'+a[0]),...a.slice(1)]);
 // All elements are at rest for this one measurement, before any phase is painted.
 // Launch offsets are bounded by 32 units. External routing already extends past
 // every moving layer; the extra padding covers animated translations and shadows.
 const bounds=()=>{
  const a=chip.getBBox(),b=labels.getBBox(),c=caption.getBBox();
  const wave=[114,49,506,441];
  const l=Math.min(a.x-16,b.x,c.x,wave[0]),t=Math.min(a.y-16,b.y,c.y,wave[1]);
  const r=Math.max(a.x+a.width+16,b.x+b.width,c.x+c.width,wave[2]),bott=Math.max(a.y+a.height+16,b.y+b.height,c.y+c.height,wave[3]);
  return {x:l,y:t,width:r-l,height:bott-t};
 };
 function animatePath(arr,t,start,delay,duration){
  arr.forEach((o,i)=>{
   const wave=ease((t-start-i*delay)/duration);
   set(o.b,'stroke-dasharray',`${number(wave*100)} 100`);
   if(o.n)op(o.n,wave);
  });
 }
 let ready=false,done=false,lastLabel='';
 function draw(t,lowPower=false,still=false){
  const power=ease((t-10.9)/1.1);
  if(!done){
   for(const [e,start,dt,from] of layers){const a=ease((t-start)/dt);op(e,a);shift(e,from*(1-a));}
   let np=0,nc=0,nv=0;
   pins.forEach((p,i)=>{const a=ease((t-2.2-i*.125)/.125);op(p,a);shift(p,-16*(1-a));if(a>.999)np++});
   op(arch,ease((t-5.2)/.35));
   // Original reveal stagger, normalized to the endpoints specified by the owner.
   memory.forEach((e,i)=>op(e,ease((t-5.2-i*.15)/.20)));
   cells.forEach((e,i)=>{const a=ease((t-5.85-i*1.15/Math.max(1,cells.length-1))/.2);op(e,a);if(a>.999)nc++});
   vias.forEach((e,i)=>{const a=ease((t-7.4-i*.45/vias.length)/.15);op(e,a);if(a>.999)nv++});
   animatePath(routes,t,8,.045,.2);animatePath(outer,t,9.25,.035,.2);animatePath(clock,t,10.25,.14,.22);
   op(labels,ease((t-11.25)/.65));
   const text=t>=12?'SILICON ARCHITECTURE ONLINE':t>=11.25?'PRECISION CHIP ENGINEERING':t>=10.25?'CLOCK AND ELECTRICAL ACTIVATION':t>=8?'ESTABLISHING SIGNAL PATHS':t>=5.2?'BUILDING INTERNAL ARCHITECTURE':t>=2.2?`${np} / 24 GOLD CONTACTS CONNECTED`:t>=.55&&t<1.4?'GOLDEN BACKING PLATE FORMATION':'PRECISION CHIP ENGINEERING';
   if(lastLabel!==text){caption.textContent=text;lastLabel=text;}
   root.dataset.goldPins=String(np);root.dataset.goldCells=String(nc);root.dataset.goldVias=String(nv);
   if(t>=12){done=true;root.dataset.goldComplete='true';}
  }
  if(power>0||!ready){
   [routes,outer,clock].forEach((arr,j)=>arr.forEach((o,i)=>{
    const show=(!still&&(!lowPower||i%2===0))?.75:0;
    op(o.p,power*show);if(show)set(o.p,'stroke-dashoffset',number(-((t*(j===2?20:17)+i*9)%100)));
    if(o.n)set(o.n,'fill',power>.9?'#82d9f3':'#142d4e');
   }));
   micro.forEach((e,i)=>op(e,still||lowPower&&i%2?0:power*Math.pow(Math.max(0,Math.sin(t*1.5-i*.25)),6)*.65));
   op(led,power);
   op(reflection,still?0:power*.65);if(!still)set(reflection,'x',number(220+((t*15)%190)));
   waves.forEach((e,i)=>{
    const f=((t+i*2.8)%5.6)/5.6,s=1+f*.3;
    op(e,still||lowPower?0:power*.12*(1-f)**2);if(!still&&!lowPower)set(e,'transform',`translate(310 245) scale(${number(s)}) translate(-310 -245)`);
   });
   shift(chip,still?0:power*Math.sin(t*.5)*1.5);
  }
  ready=true;
 }
 return {draw,bounds};
}
