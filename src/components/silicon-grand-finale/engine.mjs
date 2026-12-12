// Drawing and timeline extracted from the approved Mark 2 Grand Finale Canvas 2D reference.
const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*x*(x*(x*6-15)+10)};

export function processorPose(W,H,mobile,sep,zoom,frame=null,allowCrop=true) {
 const rotation=-.12*(1-zoom),aspect=.83-zoom*.29;
 const pull=1-smooth(zoom/.58),plane=1-.56*smooth(sep)*pull;
 const layers=[
  [0,sep*(115+107*pull),330,10],[0,sep*(52-8*pull),308,6],
  [0,sep*(-14-87*pull),294,6],[0,sep*(-84-153*pull),280,6],
  [-sep*13,-sep*(195+145*pull),106,6]
 ];
 const c=Math.cos(rotation),s=Math.sin(rotation);
 const bounds=[Infinity,Infinity,-Infinity,-Infinity];
 const corners=[];
 function include(x,y){const u=x*c-y*s,v=(x*s+y*c)*aspect;bounds[0]=Math.min(bounds[0],u);bounds[1]=Math.min(bounds[1],v);bounds[2]=Math.max(bounds[2],u);bounds[3]=Math.max(bounds[3],v);corners.push([u,v]);}
 for(const [cx,cy,size,depth] of layers){
  const a=size/2;
  for(const u of [-a,a])for(const v of [-a,a+depth])include(cx+u,cy+v*plane);
 }
 for(let side=0;side<4;side++){
  const angle=side*Math.PI/2,cs=Math.cos(angle),sn=Math.sin(angle);
  for(let i=0;i<6;i++){
   const x=-120+i*48,destination=x+(i-2.5)*8;
   // Complete path from the outboard terminal to the board, plus the metal pad.
   for(const [px,py,rx,ry] of [[destination,-218,2.4,2.4],[x,-195,1,1],[x,-170,5.7,1],[x,-148,5.7,1],[x*.88,-136,1,1],[x*.88,-115,1,1]]){
    for(const u of [px-rx,px+rx])for(const v of [py-ry,py+ry])include(u*cs-v*sn,layers[0][1]+(u*sn+v*cs)*plane);
   }
  }
 }
 const [loX,loY,hiX,hiY]=bounds;
 const base=Math.min(W*(mobile?.74:.57),H*(mobile?.54:.70))/350*(1-sep*.20)*(1+zoom*5);
 const x=W*(mobile?.5:.66), y=H*(mobile?.66-.35*(1-smooth(sep))*(1-smooth(zoom)):.54)+sep*20+zoom*60;
 const slot=frame??[W*(mobile?.05:.30),H*.03,W*.96,H*.97];
 // Reserve ten percent on every side of the usable, text-free bitmap slot.
 // The cast shadow is softer than the silhouette; allow a small extra paint pad.
 const padX=(slot[2]-slot[0])*.10,padY=(slot[3]-slot[1])*.10;
 const x0=slot[0]+padX,x1=slot[2]-padX,y0=slot[1]+padY,y1=slot[3]-padY;
 const fit=Math.max(.001,Math.min((x1-x0)/(hiX-loX),(y1-y0)/(hiY-loY)));
 const safeScale=Math.min(base,fit);
 const tx=(x0+x1-safeScale*(loX+hiX))*.5,ty=(y0+y1-safeScale*(loY+hiY))*.5;
 const fitBlend=allowCrop?pull:1;
 const scale=base+(safeScale-base)*fitBlend;
 return {layers,rotation,aspect,plane,scale,x:x+(tx-x)*fitBlend,y:y+(ty-y)*fitBlend,corners};
}

export function makeGrandFinale(canvas) {
let g=canvas.getContext('2d');
if (!g) return null;
let W=800,H=540,narrow=false,scale=1,lastP=-1,cacheP=-1,backdrop=null,overlay=null,framing=null;
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)},mix=(a,b,t)=>a+(b-a)*t;
const hash=n=>{let a=Math.sin(n*127.1+311.7)*43758.5453;return a-Math.floor(a)};
const boardRows=new Map();
for(let z=96;z>=-36;z-=1.5){
 if(z>=0&&z<42)continue;
 const row=[];
 for(const side of [-1,1])for(let j=0;j<5;j++){
  const x=side*(3+j*2.05)-(side<0?1.65:0),seed=j*97+z*13+side*19;
  row.push({x,seed,mem:hash(seed)>.73,width:.45+hash(seed+1)*.55});
 }
 boardRows.set(z,row);
}
const tex=document.createElement('canvas');tex.width=tex.height=1000;const t=tex.getContext('2d');
t.fillStyle='#162d3d';t.fillRect(0,0,1000,1000);
for(let j=0;j<60;j++){let x=8,i=0;while(x<980){let w=[9,17,28,12,35][(i+j)%5];t.fillStyle=['#304955','#263e4b','#465c66'][(i+j)%3];t.fillRect(x,8+j*16,w,12);t.strokeStyle='#a28a60';t.lineWidth=.65;t.strokeRect(x,8+j*16,w,12);for(let k=3;k<w-2;k+=3){t.fillStyle='#a0aead';t.fillRect(x+k,10+j*16,1,8)}t.fillStyle='#d2b278';t.fillRect(x+2,10+j*16,2,2);x+=w+4;i++}}
for(let x of [22,750])for(let y of [22,750]){t.fillStyle='#193546';t.fillRect(x,y,228,228);t.strokeStyle='#c5a56e';t.lineWidth=2;t.strokeRect(x,y,228,228);for(let i=0;i<32;i++)for(let j=0;j<32;j++){t.fillStyle=(i+j)%7?'#405d6a':'#ad9567';t.fillRect(x+5+i*6.8,y+5+j*6.8,4.9,4.9)}}
function gradient(x,y,w,h,colors){let a=g.createLinearGradient(x,y,x+w,y+h);colors.forEach((v,i)=>a.addColorStop(i/(colors.length-1),v));return a}
function rect(x,y,w,h,colors){g.fillStyle=gradient(x,y,w,h,colors);g.fillRect(x,y,w,h)}
function plate(size,depth,colors,texture){let a=-size/2;g.shadowColor='#0009';g.shadowBlur=14;rect(a,a+depth,size,size,colors.slice().reverse());g.shadowBlur=0;rect(a,a,size,size,colors);g.strokeStyle='#e6d5b180';g.lineWidth=1;g.strokeRect(a+1,a+1,size-2,size-2);if(texture)g.drawImage(texture,a+5,a+5,size-10,size-10)}
function path(a,col,w){g.beginPath();a.forEach((q,i)=>i?g.lineTo(...q):g.moveTo(...q));g.strokeStyle=col;g.lineWidth=w;g.stroke()}
function point(a,t){let l=a.slice(1).map((q,i)=>Math.hypot(...q.map((v,j)=>v-a[i][j]))),d=clamp(t)*l.reduce((x,y)=>x+y,0);for(let i=0;i<l.length;i++){if(d<=l[i]){let f=l[i]?d/l[i]:0;return a[i].map((v,j)=>mix(v,a[i+1][j],f))}d-=l[i]}return a[a.length-1]}
function signal(a,now,seed,dir){let t=(now*.00023+seed*.137)%1;if(dir<0)t=1-t;let u=point(a,t),v=point(a,t-dir*.035);g.beginPath();g.moveTo(v[0],v[1]);g.lineTo(u[0],u[1]);g.strokeStyle='#7cdbf535';g.lineWidth=3.4;g.stroke();g.strokeStyle='#b7e7f3';g.lineWidth=1.4;g.stroke()}
function traces(size,now,density,sep){for(let side=0;side<4;side++){g.save();g.rotate(side*Math.PI/2);for(let i=0;i<density;i++){let x=(i-(density-1)/2)*size*.82/density;let a=[[x,-size/2+4],[x,-size*.38],[x*.83,-size*.30],[x*.83,-size*.24],[x*.48,-size*.16]];path(a,'#bda06b',.75);if(i%2===0||sep>.5)signal(a,now,i+side*11,(i+side)%2?1:-1);g.fillStyle='#c5ac7b';g.fillRect(x-1,-size/2+3,2,2)}g.restore()}}
function processor(sep,zoom,alpha,now,slot,allowCrop=true){
const pose=processorPose(W,H,narrow,sep,zoom,slot,allowCrop);
g.save();g.globalAlpha=alpha;
g.translate(pose.x,pose.y);g.scale(pose.scale,pose.scale*pose.aspect);g.rotate(pose.rotation);
g.save();g.translate(0,pose.layers[0][1]);g.scale(1,pose.plane);plate(330,10,['#dce3e5','#52616c','#a8b6be','#354958']);
for(let side=0;side<4;side++){g.save();g.rotate(side*Math.PI/2);for(let i=0;i<6;i++){let x=-120+i*48;let a=[[x+(i-2.5)*8,-218],[x,-195],[x,-170],[x,-148],[x*.88,-136],[x*.88,-115]];path(a,'#b69b67',1);rect(x-5,-170,10,22,['#f4d9a1','#a58044','#e5c58b']);path([[x,-169],[x,-149]],'#f0d29b',.8);signal(a,now,i+side*6,(i+side)%2?1:-1);g.fillStyle='#bda16d';g.fillRect(a[0][0]-1.8,-220,3.6,3.6)}g.restore()}traces(320,now,10,sep);g.restore();
g.save();g.translate(0,pose.layers[1][1]);g.scale(1,pose.plane);plate(308,6,['#f3dba4','#99733d','#d9b980','#71562e']);if(sep>.03){g.globalAlpha=alpha*Math.min(1,sep*2);g.strokeStyle='#f1d7a3';g.lineWidth=.6;g.strokeRect(-146,-146,292,292)}g.restore();
g.save();g.translate(0,pose.layers[2][1]);g.scale(1,pose.plane);plate(294,6,['#c7aa74','#645238','#d4b781']);traces(284,now,16,sep);g.restore();
g.save();g.translate(0,pose.layers[3][1]);g.scale(1,pose.plane);plate(280,6,['#627986','#233746','#87999f'],tex);traces(270,now,14,sep);
for(let j=0;j<8;j++){let y=-105+j*30;let a=[[-130,y],[-76,y],[-64,y+7],[64,y+7],[76,y],[130,y]];path(a,'#b99c69',.7);signal(a,now,j+40,j%2?1:-1)}g.restore();
g.save();g.translate(pose.layers[4][0],pose.layers[4][1]);g.scale(1,pose.plane);g.globalAlpha=alpha*(1-ease(zoom));plate(106,6,['#f9e6b9','#a88b50','#e8cc94','#95743d']);g.strokeStyle='#f6dca4';g.strokeRect(-48,-48,96,96);g.fillStyle='#584222';g.textAlign='center';g.font='bold 23px Arial';g.fillText('VLSI',0,4);g.font='7px Arial';g.fillText('LOGIC CORE',0,18);g.restore();g.restore()
}
function journey(cam,alpha,now,rise=0,tilt=0,yaw=0,record=null){
g.save();g.globalAlpha=alpha;let mobile=narrow,cx=W*(mobile?.5:.65),cy=H*(mobile?.65:.50),f=H*(mobile?.43:.73);
const yc=Math.cos(yaw),ys=Math.sin(yaw),tc=Math.cos(tilt),ts=Math.sin(tilt);
const projected=new Float64Array(8);
let lineColor='',lineWidth=0;
function flush(){
 if(!lineColor)return;
 g.strokeStyle=lineColor;g.lineWidth=lineWidth;g.stroke();lineColor='';
}
function queue(x,y,xx,yy,col,w){
 if(lineColor!==col||lineWidth!==w){flush();g.beginPath();lineColor=col;lineWidth=w;}
 g.moveTo(x,y);g.lineTo(xx,yy);
}
const bendCache=new Map();
function project(x,y,z,out,i){
 let bend=0;
 if(z>0&&z<42){
  bend=bendCache.get(z);
  if(bend===undefined){bend=Math.sin(z*.12)*.7;bendCache.set(z,bend)}
 }
 const dx=x+bend,dz=z-cam,xx=dx*yc-dz*ys,zz=dz*yc+dx*ys,yy=y+rise;
 const v=yy*tc-zz*ts,d=zz*tc+yy*ts;
 if(d<.3)return false;
 const inv=f/d;out[i]=cx+xx*inv;out[i+1]=cy+v*inv;return true;
}
function P(x,y,z){const q=[0,0];return project(x,y,z,q,0)?q:null}
function quad(ax,ay,az,bx,by,bz,cx,cy,cz,dx,dy,dz,fill,edge){
 const a=projected;
 if(!project(ax,ay,az,a,0)||!project(bx,by,bz,a,2)||!project(cx,cy,cz,a,4)||!project(dx,dy,dz,a,6))return;
 const left=Math.min(a[0],a[2],a[4],a[6]),right=Math.max(a[0],a[2],a[4],a[6]);
 const upper=Math.min(a[1],a[3],a[5],a[7]),lower=Math.max(a[1],a[3],a[5],a[7]);
 if(right< -2||left>W+2||lower< -2||upper>H+2)return;
 // A subpixel edge is blended into its filled surface; no geometry disappears.
 const thin=Math.min(right-left,lower-upper)<.65;
 flush();
 g.beginPath();g.moveTo(a[0],a[1]);g.lineTo(a[2],a[3]);g.lineTo(a[4],a[5]);g.lineTo(a[6],a[7]);g.closePath();g.fillStyle=fill;g.fill();
 if(edge&&!thin){g.strokeStyle=edge;g.lineWidth=.55;g.stroke()}
}
function poly(a,fill,edge){quad(...a[0],...a[1],...a[2],...a[3],fill,edge)}
function line(a,b,col,w=1,glow=false){
 const q=projected;
 if(!project(a[0],a[1],a[2],q,0)||!project(b[0],b[1],b[2],q,2))return;
 const x=q[0],y=q[1],xx=q[2],yy=q[3];
 if(Math.max(x,xx)<-4||Math.min(x,xx)>W+4||Math.max(y,yy)<-4||Math.min(y,yy)>H+4)return;
 if(glow)queue(x,y,xx,yy,'#75dfff35',4);
 queue(x,y,xx,yy,col,w);
}
function top(x,y,z,w,d,col,edge){quad(x,y,z,x+w,y,z,x+w,y,z+d,x,y,z+d,col,edge)}
function prism(x,z,w,d,y,h,cols){const a=y-h;top(x,a,z,w,d,cols[0],cols[3]);quad(x,a,z,x+w,a,z,x+w,y,z,x,y,z,cols[1],cols[3]);quad(x+w,a,z,x+w,y,z,x+w,y,z+d,x+w,a,z+d,cols[2],cols[3])}
// Colour, cell type, and positions are invariant world data. The projected footprint
// controls when microscopic individual faces can be seen instead of blending together.
function tileFootprint(x,z,w,d,y0,y1){
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity;
  const q=projected;
  for(let i=0;i<8;i++){
   if(!project(x+(i&1?w:0),i&2?y1:y0,z+(i&4?d:0),q,0))return 100;
   l=Math.min(l,q[0]);r=Math.max(r,q[0]);t=Math.min(t,q[1]);b=Math.max(b,q[1]);
  }
  if(r< -5||l>W+5||b< -5||t>H+5)return -1;
  return Math.min(r-l,b-t);
}
function microTile(x,z,mem,width,lod,seed){
 if(lod>=23){
  if(mem) memory(x,z+.12,1.65,1.22);
  else {logic(x,z+.08,width,.58,seed);logic(x+width+.1,z+.08,1.55-width,.58,seed+2);logic(x,z+.8,1.65,.52,seed+3)}
  return;
 }
 if(mem){
  top(x,2.02,z+.12,1.65,1.22,'#263e4c','#b69a6a');
  const rows=lod>=5?3:1,cols=lod>=5?5:3;
  for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){
   top(x+.09+k*1.48/cols,2.014,z+.19+j*1.08/rows,1.25/cols,.83/rows,(j+k)%5?'#7b9199':'#c3a36c');
  }
  return;
 }
 top(x,2.08,z+.08,1.64,1.22,'#455963','#9e9b83');
 top(x+.04,1.93,z+.13,width-.07,.44,'#84959b','#b8aa89');
 top(x+width+.12,1.98,z+.13,1.48-width,.44,'#788b91','#b8aa89');
 top(x+.04,1.92,z+.85,1.57,.40,'#84959b','#b8aa89');
 let rows=lod>=5?3:1;
 for(let k=0;k<rows;k++){
  let v=z+.25+k*.38/rows;
  line([x+.04,1.91,v],[x+1.58,1.91,v],'#e1c18a',.63);
 }
 if(lod>=5){
  for(let k=0;k<5;k++){let u=x+.1+k*.30;line([u,1.91,z+.89],[u,1.91,z+1.23],'#becbcb',.65);}
 }
}
function logic(x,z,w,d,seed){
let y=2.17,h=.12+hash(seed)*.23;
prism(x,z,w,d,y,.045,['#5a707b','#253a47','#1d3442','#9e9b83']);
prism(x+.04,z+.05,w-.08,d-.1,y-.045,h,['#84959b','#455963','#2a414e','#b8aa89']);
let a=y-.045-h,detail=z-cam<22&&rise<12,fins=detail?Math.floor(w/.095):4;
for(let k=0;k<fins;k++){let u=x+.09+k*(w-.18)/Math.max(1,fins);prism(u,z+.12,.032,d-.24,a,.07,['#c2c9c7','#788b91','#4d6069','#a3b2b5'])}
for(let k=0;k<3;k++){let v=z+.15+k*(d-.3)/3;prism(x+.02,v,w-.04,.055,a-.07,.055,['#e1c18a','#9a7646','#6d5436','#e6d2a7'])}
if(detail){for(let k=0;k<4;k++){let u=x+.12+k*(w-.24)/4;top(u,a-.01,z+.055,.045,.065,'#f0d7a4','#c3a576');top(u,a-.01,z+d-.12,.045,.065,'#d2b078','#b69764')}}
}
function memory(x,z,w,d){
prism(x,z,w,d,2.18,.16,['#263e4c','#172c3a','#1b3442','#b69a6a']);
let rows=z-cam<18&&rise<12?9:4,cols=z-cam<18&&rise<12?12:5;
for(let j=0;j<rows;j++)for(let k=0;k<cols;k++){let u=x+.07+k*(w-.14)/cols,v=z+.06+j*(d-.12)/rows;top(u,2.015,v,(w-.14)/cols*.74,(d-.12)/rows*.7,(k+j)%5?'#7b9199':'#c3a36c','#a3a79a')}
for(let k=0;k<4;k++){let u=x+.08+k*(w-.16)/3;line([u,2,z],[u,2,z+d],'#d4b77d',.9)}
}
let time=now;
function doFlow(a,seed,speed=.0002){let t=(time*speed+hash(seed))%1,dir=seed%2===0?1:-1;if(dir<0)t=1-t;packet(point(a,t-dir*.035),point(a,t))}
function packet(a,b){line(a,b,'#b9efff',1.6,true)}
function flow(a,seed){if(record)record.push(()=>doFlow(a,seed));else doFlow(a,seed)}
for(let z=96;z>=-36;z-=1.5){
if((rise<3&&z<cam+.35)||z-cam>90||z<cam-35)continue;let b=z+1.5;
if(z>=0&&z<42){
let a=P(-3,-2.2,z),q=P(3,2.2,b);if(!a||!q)continue;
const gx=q[0]-a[0]+1,gy=q[1]-a[1]+1;
const met=gradient(a[0],a[1],gx,gy,['#c9ae7e','#65533a','#98794e','#dec494']);
poly([[-3,-2.2,z],[-3,2.2,z],[-3,2.2,b],[-3,-2.2,b]],met,'#b49a6e');
poly([[3,-2.2,z],[3,2.2,z],[3,2.2,b],[3,-2.2,b]],met,'#b49a6e');
poly([[-3,-2.2,z],[3,-2.2,z],[3,-2.2,b],[-3,-2.2,b]],'#554938','#9e865e');
poly([[-3,2.2,z],[3,2.2,z],[3,2.2,b],[-3,2.2,b]],'#8b704a','#c5aa77');
for(let i=0;i<7;i++){let y=-1.9+i*.62;line([-2.98,y,z],[-2.98,y,b],'#d7bb84');line([2.98,y,z],[2.98,y,b],'#d7bb84')}
for(let x=-2.5;x<=2.5;x+=.5){line([x,2.18,z],[x,2.18,b],'#e0c38b');line([x,-2.18,z],[x,-2.18,b],'#ad956a')}
for(let side of [-1,1]){
line([side*2.97,-2.1,z+.65],[side*2.97,2.1,z+.65],'#bca274',.9);
line([-2.95,side*2.17,z+.65],[2.95,side*2.17,z+.65],'#c6a976',.9);
if(z-cam<24){let seed=Math.round(z*2)+side;flow([[side*2.96,-1.9,z+.65],[side*2.96,1.9,z+.65]],seed);flow([[-2.8,side*2.16,z+.65],[2.8,side*2.16,z+.65]],seed+1)}
}
}else{
top(-15,2.2,z,30,1.5,'#233d4c','#465b63');
for(let i=0;i<12;i++){let x=(i-5.5)*.38;let a=z<0?1+Math.min(1,-z/28)*.55:1;let q=b<0?1+Math.min(1,-b/28)*.55:1;line([x*a,2.18,z],[x*q,2.18,b],'#d3b57d',1.2)}
for(const tile of boardRows.get(z)){
const {x,seed,mem,width}=tile;
const lod=tileFootprint(x-.1,z,1.89,1.51,1.65,2.19);
if(lod<0)continue;
top(x-.1,2.19,z+.03,1.85,1.42,'#192f3e','#6b7777');
microTile(x,z,mem,width,lod,seed);
for(let k=0;k<3;k++){let v=z+.69+k*.028;line([x-.1,2.17,v],[x+1.8,2.17,v],k===1?'#d4b47a':'#977b53',.8)}
let u=x+.03;line([u,2.16,z],[u,2.16,b],'#c6a56c',1.3);line([u+.07,2.16,z],[u+.07,2.16,b],'#8d9a9c',.7);
if(lod>=5&&z-cam<20&&rise<12){for(let k=0;k<4;k++){let a=x+.18+k*.36;top(a,2.16,z+.71,.07,.065,'#e0c28c','#f1d6a0')}}
}
let seed=Math.round(z*2);
for(let k=0;k<3;k++){let zz=z+.69+k*.035;line([-13,2.14,zz],[13,2.14,zz],'#bca16c',.8)}
if(z-cam<32){
flow([[-13,2.13,z+.69],[13,2.13,z+.69]],seed);
flow([[13,2.13,z+.76],[2,2.13,z+.76],[2,2.13,z+1.45]],seed+1);
flow([[-11,2.13,z+.72],[-2,2.13,z+.72],[-2,2.13,z+1.45]],seed+2)
}
}}
for(let z of [42,41.5,41,0,-.5,-1]){
if(z<cam+.35&&rise<3)continue;let o=3.35,i=2.85,h=2.5,j=2.05;
poly([[-o,-h,z],[o,-h,z],[i,-j,z],[-i,-j,z]],'#d1b37d','#f0d6a2');
poly([[-o,-h,z],[-i,-j,z],[-i,j,z],[-o,h,z]],'#b2915c','#e6c88e');
poly([[o,-h,z],[i,-j,z],[i,j,z],[o,h,z]],'#b2915c','#e6c88e');
poly([[-o,h,z],[-i,j,z],[i,j,z],[o,h,z]],'#8d7048','#d4b77e');
line([-i,-j,z],[i,-j,z],'#a5e5f0',1.5)}
function axial(){for(let i=0;i<32;i++){
let dir=Math.floor(i/4)%2?1:-1,t=((time*.0024+i*2.8)%48),z=cam+1+(dir===1?t:48-t),zz=z+dir*.65;
if(z>0&&z<42&&zz>0&&zz<42){
let side=i%4,k=(Math.floor(i/4)-3.5)*.48;
if(side===0)packet([k,2.16,z],[k,2.16,zz]);
if(side===1)packet([k,-2.16,z],[k,-2.16,zz]);
if(side===2)packet([-2.96,k,z],[-2.96,k,zz]);
if(side===3)packet([2.96,k,z],[2.96,k,zz]);
}else if((z<0&&zz<0)||(z>42&&zz>42)){let x=(i%12-5.5)*.38;let a=z<0?1+Math.min(1,-z/28)*.55:1,b=zz<0?1+Math.min(1,-zz/28)*.55:1;packet([x*a,2.15,z],[x*b,2.15,zz])}
}
}
if(record)record.push(axial);
else axial();
flush();
g.restore();
if(record)return (tm)=>{
 time=tm;
 g.save();g.globalAlpha=alpha;
 for(const action of record)action();
 flush();g.restore();
};
}

/** @param {boolean} isNarrow @param {number} ratio @param {{open:number[],exploded:number[],finale:number[]}|null} boxes */
function resize(isNarrow, ratio, boxes=null){
  framing=boxes;
  narrow=isNarrow;W=narrow?500:800;H=narrow?410:540;scale=ratio;
  const w=Math.round(W*scale),h=Math.round(H*scale);
  if(canvas.width!==w || canvas.height!==h){canvas.width=w;canvas.height=h}
  g.setTransform(w/W,0,0,h/H,0,0);cacheP=-1;lastP=-1;overlay=null;
}
function draw(progress,tm){
 const p=clamp(progress),paint=g;
 const slot=(sep,restoring=false)=>{
  if(!framing)return null;
  const resting=restoring?framing.finale:framing.open;
  const mixBy=smooth(sep);
  return resting.map((edge,i)=>mix(edge,framing.exploded[i],mixBy));
 };
 const staticScene=p>=.40&&p<.845;
 if(staticScene&&p===cacheP&&backdrop&&overlay){
  g.clearRect(0,0,W,H);g.drawImage(backdrop,0,0,W,H);overlay(tm);return;
 }
 const baking=staticScene&&p===lastP;
 lastP=p;
 const calls=baking?[]:null;
 if(baking){
  if(!backdrop)backdrop=document.createElement('canvas');
  if(backdrop.width!==canvas.width||backdrop.height!==canvas.height){backdrop.width=canvas.width;backdrop.height=canvas.height}
  g=backdrop.getContext('2d');
  g.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
 }
 g.clearRect(0,0,W,H);
 if(p<.12)processor(0,0,1,tm,slot(0));
 else if(p<.29){const sep=ease((p-.12)/.11);processor(sep,0,1,tm,slot(sep));}
 else if(p<.355)processor(1,ease((p-.29)/.065)*.78,1,tm,slot(1));
 else if(p<.40){let u=ease((p-.355)/.045);processor(1,.78+u*.22,1-u,tm,slot(1));journey(mix(-33,-26,u),u,tm,2.8*(1-u))}
 else if(p<.51)overlay=journey(mix(-26,-1,ease((p-.40)/.11)),1,tm,0,0,0,calls);
 else if(p<.70)overlay=journey(mix(-1,35,(p-.51)/.19),1,tm,0,0,0,calls);
 else if(p<.735)overlay=journey(mix(35,45,ease((p-.70)/.035)),1,tm,0,0,0,calls);
 else if(p<.77)overlay=journey(mix(45,56,ease((p-.735)/.035)),1,tm,0,0,0,calls);
 else if(p<.845){let u=ease((p-.77)/.075);overlay=journey(mix(56,40,u),1,tm,27*u,.93*u,.10*u,calls)}
 else if(p<.87){let u=ease((p-.845)/.025);journey(40,1-u,tm,27+10*u,.93+.24*u,.10);processor(1,.30*(1-u),u,tm,slot(1,true),false)}
 else if(p<.97){let u=ease((p-.87)/.10);processor(1-u,0,1,tm,slot(1-u,true))}
 else processor(0,0,1,tm,slot(0,true));
 if(baking){g=paint;cacheP=p;g.clearRect(0,0,W,H);g.drawImage(backdrop,0,0,W,H);overlay?.(tm)}
 else cacheP=-1;
}
return {resize,draw,get mode(){return 'batched-canvas'},dispose:()=>{overlay=null;if(backdrop){backdrop.width=1;backdrop.height=1;backdrop=null}}};
}
