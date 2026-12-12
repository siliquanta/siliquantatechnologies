// Processor artwork and perspective camera from the recovered original Mark 1 demo.
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=v=>Math.max(0,Math.min(1,v));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const gold=['#a58a5d','#705d40','#d5bd8c'], base=['#18374b','#10283a','#3b5969'];
const body=['#344f61','#152f43','#7894a2'], fin=['#647e8e','#324b5e','#a9bbc2'];
const gate=['#a58a5d','#715d40','#e8d5ac'], sram=['#384e5d','#1a3547','#557685'];
const pins=[];
for(let side=0;side<4;side++){
 const v=side*Math.PI/2,a=Math.cos(v),b=Math.sin(v);
 for(let i=0;i<6;i++){
  const x=-125+i*50,tail=x+(i-2.5)*8;
  const points=[[x,-156],[x,-180],[tail,-205],[tail,-245]].map(([x,y])=>[x*a-y*b,x*b+y*a]);
  const lengths=points.slice(1).map(([x,y],j)=>Math.hypot(x-points[j][0],y-points[j][1]));
  pins.push({points,lengths,total:lengths.reduce((a,b)=>a+b,0)});
 }
}
export function processorFit(rect){
 const [l,t,r,b]=rect,padX=(r-l)*.10,padY=(b-t)*.10;
 // Envelope from the actual four rotated paths (24), terminal strokes, and package.
 let minX=-156,maxX=156,minY=-156,maxY=166;
 for(const pin of pins) for(const [x,y] of pin.points){minX=Math.min(minX,x-1);maxX=Math.max(maxX,x+1);minY=Math.min(minY,y-1);maxY=Math.max(maxY,y+1);}
 const scale=Math.max(.0001,Math.min((r-l-2*padX)/(maxX-minX),(b-t-2*padY)/(maxY-minY)));
 return {scale,x:(l+r-scale*(minX+maxX))*.5,y:(t+b-scale*(minY+maxY))*.5,bounds:[minX,minY,maxX,maxY]};
}
function modelRow(z,fins){
 const tiles=[];
 for(let x=-12;x<=12;x+=3){
  if(x===0)continue;
  const h=.5+(Math.abs(x*7+z*3)%7)/5, isSram=!fins&&Math.abs(x*11+z*7)%5===0;
  const detail=[[x,-2,z,2.7,.25,1.9,base]];
  if(fins){
   for(let k=0;k<3;k++)detail.push([x+k*.72,-1.75,z+.15,.28,h+1,1.4,fin]);
   detail.push([x-.1,-.5,z+.6,2.3,.3,.5,gate]);
  }else if(isSram){
   detail.push([x+.13,-1.75,z+.15,2.46,.60,1.57,sram]);
  }else{
   // Keep the reference foundations and silhouettes, but give adjacent cell
   // groups different widths and leave visibly routed gaps.
   const w=(z+x)%3===0?2.36:1.45;
   detail.push([x+.15,-1.75,z+.15,w,h,1.50,body]);
   if(w<2)detail.push([x+1.75,-1.75,z+.25,.60,h*.65,1.28,body]);
   for(let k=0;k<5;k++){let a=x+.3+k*.42;
    detail.push([a,-1.72+(a<x+w?h:h*.65),z+.25,.14,.055,1.19,gold]);}
  }
  tiles.push({x,z,h,isSram,detail});
 }
 return tiles;
}
const rows=[new Map(),new Map()];
for(let z=0;z<=82;z+=2){rows[0].set(z,modelRow(z,false));rows[1].set(z,modelRow(z,true));}

export function makeJourney(canvas){
 let ctx=canvas.getContext('2d');
 if(!ctx)return null;
 let W=800,H=540,narrow=false,fit=processorFit([300,0,800,540]),artCache=null,background=null;
 function metal(x,y,w,h){let g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,'#f2e1b8');g.addColorStop(.3,'#9a8052');g.addColorStop(.55,'#e8d5ac');g.addColorStop(1,'#8a7048');return g}
function processorArtwork(){
ctx.save();
ctx.shadowColor='#020b15';ctx.shadowBlur=22;ctx.shadowOffsetY=10;
ctx.fillStyle='#10283e';ctx.fillRect(-155,-155,310,320);ctx.shadowBlur=0;ctx.shadowOffsetY=0;
let g=ctx.createLinearGradient(-155,-155,155,155);g.addColorStop(0,'#c5d9e4');g.addColorStop(.25,'#39566c');g.addColorStop(.5,'#a3b8c7');g.addColorStop(1,'#20394d');
ctx.fillStyle=g;ctx.fillRect(-155,-155,310,310);
ctx.fillStyle=metal(-146,-146,292,292);ctx.fillRect(-146,-146,292,292);
ctx.fillStyle='#102b3d';ctx.fillRect(-141,-141,282,282);
for(let side=0;side<4;side++){ctx.save();ctx.rotate(side*Math.PI/2);for(let i=0;i<6;i++){let x=-125+i*50;ctx.fillStyle='#071a2b';ctx.fillRect(x-8,-156,16,22);ctx.fillStyle=metal(x-5,-154,10,18);ctx.fillRect(x-5,-154,10,18);ctx.strokeStyle='#729ab6';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,-156);ctx.lineTo(x,-180);ctx.lineTo(x+(i-2.5)*8,-205);ctx.lineTo(x+(i-2.5)*8,-245);ctx.stroke()}ctx.restore()}
for(let i=0;i<22;i++)for(let j=0;j<22;j++){
let x=-134+j*12.2,y=-134+i*12.2;if(Math.abs(x)<49&&Math.abs(y)<49)continue;
ctx.fillStyle=(i+j)%3?'#294b5c':'#527584';ctx.fillRect(x,y,10,9);
ctx.strokeStyle='#bda77d';ctx.lineWidth=.5;ctx.beginPath();ctx.moveTo(x+1,y+2);ctx.lineTo(x+6,y+2);ctx.lineTo(x+6,y+7);ctx.lineTo(x+9,y+7);ctx.stroke();
for(let k=0;k<3;k++){ctx.fillStyle='#7397a9';ctx.fillRect(x+2+k*2.5,y+3,1,3)}
}
ctx.fillStyle='#071a2b';ctx.fillRect(-49,-45,98,98);ctx.fillStyle=metal(-46,-46,92,92);ctx.fillRect(-46,-46,92,92);
ctx.strokeStyle='#fff0ce';ctx.strokeRect(-41,-41,82,82);ctx.fillStyle='#594323';ctx.textAlign='center';ctx.font='bold 23px Arial';ctx.fillText('VLSI',0,2);ctx.font='8px Arial';ctx.fillText('LOGIC CORE',0,17);
ctx.restore();
}

 function getArt(){
  if(artCache)return artCache;
  artCache=document.createElement('canvas');artCache.width=artCache.height=1040;
  const live=ctx;ctx=artCache.getContext('2d');ctx.setTransform(2,0,0,2,520,520);processorArtwork();ctx=live;
  return artCache;
 }
 function at(pin,t){
  let d=clamp(t)*pin.total;
  for(let j=0;j<3;j++){const n=pin.lengths[j],a=pin.points[j],b=pin.points[j+1];
   if(d<=n)return [mix(a[0],b[0],d/n),mix(a[1],b[1],d/n)];
   d-=n;
  }
  return pin.points[3];
 }
 function chip(p,alpha,now){
  const t=clamp((p-.12)/.18),z=ease(t),s=fit.scale*Math.exp(z*2.8);
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(mix(fit.x,W*.53,z),mix(fit.y,H*.49,z));ctx.scale(s,s);
  if(z>.71)processorArtwork();else ctx.drawImage(getArt(),-260,-260,520,520);
  ctx.beginPath();
  for(let k=0;k<pins.length;k++){
   const raw=(now*.00046+k*.311)%1,q=k%2?raw:1-raw;
   const a=at(pins[k],q), b=at(pins[k],clamp(q+(k%2?.075:-.075)));
   ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);
  }
  ctx.strokeStyle='#bceeff';ctx.lineWidth=1.9;ctx.stroke();
  ctx.restore();
 }
 function world(t,alpha,now,p){
  ctx.save();ctx.globalAlpha=alpha;
  const cam=t*36,turn=Math.sin(t*4.2)*2.2,cx=W*(narrow?.5:.62),cy=H*.42,focus=H*.85;
  const a=new Float64Array(16);
  function project(x,y,z,i){
   const f=focus/(Math.max(.35,z-cam));a[i]=cx+(x-turn)*f;a[i+1]=cy-y*f;
  }
  function face(i,j,k,l,fill,edge,cap=.65){
   const x=a[i],y=a[i+1],xx=a[j],yy=a[j+1],u=a[k],v=a[k+1],uu=a[l],vv=a[l+1];
   if(Math.max(x,xx,u,uu)<-2||Math.min(x,xx,u,uu)>W+2||Math.max(y,yy,v,vv)<-2||Math.min(y,yy,v,vv)>H+2)return;
   ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(xx,yy);ctx.lineTo(u,v);ctx.lineTo(uu,vv);ctx.closePath();ctx.fillStyle=fill;ctx.fill();
   if(edge){ctx.strokeStyle=edge;ctx.lineWidth=cap;ctx.stroke()}
  }
  function block(x,y,z,w,h,l,colors,stroke){
   if(z+l<cam+.35)return;
   project(x,y,z,0);project(x+w,y,z,2);project(x+w,y,z+l,4);project(x,y,z+l,6);
   project(x,y+h,z,8);project(x+w,y+h,z,10);project(x+w,y+h,z+l,12);project(x,y+h,z+l,14);
   if(z>=cam+.36)face(0,2,10,8,colors[0],stroke?'#8ca8b155':null);
   if(x>turn)face(0,6,14,8,colors[1],stroke?'#8ca8b155':null);
   else if(x+w<turn)face(2,4,12,10,colors[1],stroke?'#8ca8b155':null);
   face(8,10,12,14,colors[2],stroke?'#c7d5da66':null);
  }
  function wire(x,y,z,xx,yy,zz){
   if(Math.max(z,zz)<cam+.35)return;
   project(x,y,z,0);project(xx,yy,zz,2);
   if(Math.max(a[0],a[2])<0||Math.min(a[0],a[2])>W||Math.max(a[1],a[3])<0||Math.min(a[1],a[3])>H)return;
   ctx.moveTo(a[0],a[1]);ctx.lineTo(a[2],a[3]);
  }
  const first=Math.floor(cam/2)*2;
  // Swap to the reference's transistor geometry row by row, so no entire
  // frame changes at once while the camera crosses into the transistor scale.
  const intro=ease((p-.62)/.14);
  for(let z=first+44;z>=first;z-=2){
   if(z+1.9<cam+.35)continue;
   const fins=intro>(.08+(((z*19)%41)/41)*.89);
   const list=rows[fins?1:0].get(z);
   const scale=focus/Math.max(.35,z+1-cam),near=scale>=20;
   for(const tile of list){
    project(tile.x,-2,z,0);project(tile.x+2.7,-2,z,2);project(tile.x,-2,z+1.9,4);project(tile.x+2.7,-2,z+1.9,6);
    if(Math.max(a[0],a[2],a[4],a[6])<-3||Math.min(a[0],a[2],a[4],a[6])>W+3)continue;
    for(let i=0;i<tile.detail.length;i++){const f=tile.detail[i];
     if(!near&&!fins&&i>=3)break;
     block(f[0],f[1],f[2],f[3],f[4],f[5],f[6],near);
    }
    ctx.beginPath();
    if(tile.isSram){
     const cols=near?9:5,lines=near?7:3;
     for(let i=0;i<cols;i++){const x=tile.x+.26+i*2.19/cols;wire(x,-1.14,z+.23,x,-1.14,z+1.62);}
     for(let i=0;i<lines;i++){const at=z+.28+i*1.28/lines;wire(tile.x+.24,-1.13,at,tile.x+2.47,-1.13,at);}
    }else if(!fins){
     wire(tile.x+.03,-1.70,z+.13,tile.x+.03,-1.70,z+.85);
     wire(tile.x+.03,-1.70,z+.85,tile.x+2.6,-1.70,z+.85);
     wire(tile.x+2.6,-1.70,z+.85,tile.x+2.6,-1.70,z+1.86);
    }else{
     wire(tile.x-.02,-.16,z+.76,tile.x+2.24,-.16,z+.76);
     wire(tile.x+2.24,-.16,z+.76,tile.x+2.40,-.16,z+1.31);
    }
    ctx.strokeStyle=tile.isSram?'#b2b6a4':'#af966b';ctx.lineWidth=near?.86:.58;ctx.stroke();
   }
  }
  const traces=[-1.4,-.9,.9,1.4];
  ctx.beginPath();for(const x of traces)wire(x,-1.95,cam+.5,x,-1.95,cam+46);
  for(let z=first+2;z<first+44;z+=4){wire(-1.4,-1.947,z,1.4,-1.947,z);}
  ctx.strokeStyle='#b9a276';ctx.lineWidth=1.05;ctx.stroke();
  ctx.beginPath();
  for(let j=0;j<4;j++)for(let i=0;i<8;i++){
   const dir=j%2?1:-1,z=cam+1+((i*6+dir*now*.004)%45+45)%45;
   wire(traces[j],-1.92,z,traces[j],-1.92,z+dir*.27);
  }
  for(let z=first+2,i=0;z<first+26;z+=4,i++){
   const a=((now*.0012+i*.91)%1)*2.8-1.4,x=i%2?a:-a;
   wire(x,-1.947,z,x+(i%2?.24:-.24),-1.947,z);
  }
  ctx.strokeStyle='#bceeff';ctx.lineWidth=1.5;ctx.stroke();ctx.restore();
 }
 /** @param {boolean} portrait @param {number} ratio @param {number[]} box */
 function resize(portrait,ratio,box){
  narrow=portrait;W=narrow?500:800;H=narrow?410:540;
  fit=processorFit(box);
  const w=Math.round(W*ratio),h=Math.round(H*ratio);
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  ctx.setTransform(w/W,0,0,h/H,0,0);
  background=ctx.createRadialGradient(W*.62,H*.40,8,W*.62,H*.40,W*.76);
  background.addColorStop(0,'#34566b9c');background.addColorStop(.55,'#142d4e8a');background.addColorStop(1,'#08182700');
 }
 function draw(p,now){
  ctx.clearRect(0,0,W,H);
  const blend=ease((p-.17)/.13);
  if(blend>0){ctx.fillStyle=background;ctx.fillRect(0,0,W,H);world(clamp((p-.2)/.8),blend,now,p);}
  if(blend<1)chip(p,1-blend,now);
 }
 return {draw,resize,dispose:()=>{if(artCache){artCache.width=1;artCache.height=1;artCache=null}}};
}
