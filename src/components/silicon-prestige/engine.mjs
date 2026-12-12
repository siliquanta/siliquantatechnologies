// Animation geometry and palette adapted from the recovered Silicon Prestige interactive demo.
export const ART_WIDTH = 720;
export const ART_HEIGHT = 500;

export function createPrestige(canvas, {density = 1} = {}) {
const c = canvas.getContext('2d', { alpha: false });
if (!c || typeof c.roundRect !== 'function') return null;
const W = ART_WIDTH, H = ART_HEIGHT;
function resize(scale) {
  canvas.width = Math.max(1, Math.round(W * scale)); canvas.height = Math.max(1, Math.round(H * scale));
  c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}
resize(density);
const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*x*(x*(x*6-15)+10)};
const gold=['#f6e9cc','#bca274','#e8d6b1','#9c8053','#e9d9b9'],silver=['#e0e8ec','#8298a8','#3d5364','#b3c4ce','#617c8f','#d3dfe5'];
function grad(x,y,w,h,stops){let g=c.createLinearGradient(x,y,x+w,y+h);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g}
function line(points,color,w){c.beginPath();points.forEach((v,i)=>i?c.lineTo(...v):c.moveTo(...v));c.strokeStyle=color;c.lineWidth=w;c.stroke()}
function poly(points,fill,edge){c.beginPath();points.forEach((v,i)=>i?c.lineTo(...v):c.moveTo(...v));c.closePath();c.fillStyle=fill;c.fill();if(edge){c.strokeStyle=edge;c.lineWidth=.55;c.stroke()}}
function rect(x,y,w,h,rr,fill,stroke){c.beginPath();c.roundRect(x,y,w,h,rr);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=.65;c.stroke()}}
const die=document.createElement('canvas');die.width=900;die.height=900;const d=die.getContext('2d');
function makeDie(){
let g=d.createLinearGradient(0,0,900,900);g.addColorStop(0,'#426375');g.addColorStop(.5,'#102d40');g.addColorStop(1,'#36566a');d.fillStyle=g;d.fillRect(0,0,900,900);
function dl(x,y,x2,y2,col,w){d.beginPath();d.moveTo(x,y);d.lineTo(x2,y2);d.strokeStyle=col;d.lineWidth=w;d.stroke()}
for(let x of [24,676])for(let y of [24,676]){
d.fillStyle='#0c2537';d.fillRect(x,y,200,200);d.strokeStyle='#a2bac5';d.strokeRect(x,y,200,200);
for(let i=0;i<30;i++)for(let j=0;j<30;j++){d.fillStyle=(i+j)%7===0?'#a8b2b7':'#4b6d7e';d.fillRect(x+5+j*6.3,y+5+i*6.3,4.8,4.5)}
for(let i=0;i<12;i++)dl(x+3,y+5+i*16,x+197,y+5+i*16,'#c6ad7c',.9);
}
[[242,24,416,200],[24,242,300,416],[576,242,300,416],[242,676,416,200]].forEach(([x,y,w,h],k)=>{
d.fillStyle='#102b3d';d.fillRect(x,y,w,h);d.strokeStyle='#648797';d.strokeRect(x,y,w,h);
for(let yy=y+6;yy<y+h-13;yy+=16){let xx=x+5,n=0;while(xx<x+w-20){
let cw=Math.min([18,30,22,42,27][(n+k+Math.floor(yy/16))%5],x+w-xx-3);
let cg=d.createLinearGradient(xx,yy,xx,yy+11);cg.addColorStop(0,'#7393a0');cg.addColorStop(.25,'#3b5e70');cg.addColorStop(1,'#19394c');d.fillStyle=cg;d.fillRect(xx,yy,cw,11);
for(let a=xx+3;a<xx+cw-2;a+=4)dl(a,yy+1,a,yy+10,n%3?'#89a4b0':'#c4ad81',1.2);
d.beginPath();d.moveTo(xx+1,yy+3);d.lineTo(xx+cw*.55,yy+3);d.lineTo(xx+cw*.55,yy+8);d.lineTo(xx+cw-1,yy+8);d.strokeStyle='#d1b98b';d.lineWidth=1;d.stroke();
if(n%2===0){d.fillStyle='#d9c399';d.beginPath();d.arc(xx+cw*.5,yy+13,1.5,0,7);d.fill()}xx+=cw+3;n++}
dl(x+3,yy-2,x+w-3,yy-2,'#9d8d70',.7)}
});
d.fillStyle='#10293b';d.fillRect(342,242,216,416);
for(let i=0;i<12;i++)for(let j=0;j<24;j++){d.fillStyle=(i+j)%4?'#426678':'#b49d74';d.fillRect(348+i*17,248+j*17,13,13)}
for(let i=0;i<24;i++){let x=30+i*36;d.beginPath();d.moveTo(x,8);d.lineTo(x,19);d.lineTo(x+9,28);d.lineTo(x+9,235);d.strokeStyle=i%3?'#7babbc':'#c9b185';d.lineWidth=1.7;d.stroke()}
for(let i=0;i<18;i++)dl(10,230+i*24,890,230+i*24,'#a7b9c530',1);
d.strokeStyle='#afc5d0';d.lineWidth=2;d.strokeRect(2,2,896,896);
}
makeDie();
function plate(x,y,w,h,material,depth){
rect(x,y+depth,w,h,8,material==='gold'?'#79623f':'#1d3447');
rect(x,y,w,h,8,grad(x,y,w,h,material==='gold'?gold:silver),material==='gold'?'#f3e2bf':'#c9d8e0');
c.save();c.beginPath();c.roundRect(x+2,y+2,w-4,h-4,7);c.clip();
for(let i=3;i<h;i+=1.9)line([[x+3,y+i],[x+w-3,y+i]],i%3<1?'#ffffff17':'#09182715',.5);
c.restore();
}
function processor(lift,zoom,alpha,now){
c.save();c.globalAlpha=alpha;
let s=Math.min(W*.64,H*.89)/350*(1+zoom*3.8);
c.translate(W*(.50-.025*zoom),H*(.52+.09*lift-.075*zoom));c.scale(s,s*(.83+.17*zoom));c.rotate(-.14*(1-zoom));
for(let side=0;side<4;side++){c.save();c.rotate(side*Math.PI/2);for(let i=0;i<6;i++){let x=-125+i*50,end=x+(i-2.5)*9;line([[x,-163],[x,-193],[end,-221],[end,-259]],'#6c93aa',1.15);c.strokeStyle='#90b9cb';c.lineWidth=.9;c.beginPath();c.arc(end,-259,2.3,0,7);c.stroke()}c.restore()}
c.shadowColor='#000810';c.shadowBlur=30;c.shadowOffsetY=18;rect(-165,-165,330,330,13,'#0b2032');c.shadowBlur=0;c.shadowOffsetY=0;
plate(-165,-165,330,330,'silver',9);rect(-159,-159,318,318,11,'#1c3548','#809baa');plate(-154,-154,308,308,'gold',4);rect(-149,-149,298,298,7,'#0c2336','#a68f67');
c.save();c.translate(0,-lift*25*(1-zoom));rect(-145,-145,290,290,5,'#476778','#a6bec9');
c.save();c.beginPath();c.roundRect(-142,-142,284,284,3);c.clip();c.drawImage(die,-142,-142,284,284);c.restore();
for(let side=0;side<4;side++){c.save();c.rotate(side*Math.PI/2);for(let i=0;i<6;i++){let x=-125+i*50;rect(x-7,-165,14,22,2,'#0a1d2c','#5c788c');poly([[x-5,-164],[x+5,-164],[x+5,-150],[x+3.5,-146],[x-3.5,-146],[x-5,-150]],grad(x-5,-164,10,18,gold));line([[x-4,-163],[x+4,-163]],'#fff1d1',.7)}c.restore()}
for(let side=0;side<4;side++){c.save();c.rotate(side*Math.PI/2);for(let i=0;i<6;i++){
let x=-125+i*50,end=x+(i<3?10:-10),a=-40+i*16,pts=[[x,-145],[x,-135],[end,-125],[end,-72],[a,-72],[a,-49]];
line(pts,i%3?'#80b0c0':'#c9b182',.9);
let k=(now*.00045+i*.16+side*.13)%1,j=Math.min(pts.length-2,Math.floor(k*(pts.length-1))),f=k*(pts.length-1)-j,A=pts[j],B=pts[j+1];
c.fillStyle='#d6f6ff';c.shadowColor='#82d9f3';c.shadowBlur=4;c.beginPath();c.arc(A[0]+(B[0]-A[0])*f,A[1]+(B[1]-A[1])*f,1.15,0,7);c.fill();c.shadowBlur=0;
}c.restore()}
c.save();c.translate(-lift*18,-lift*(112+zoom*100));c.globalAlpha=alpha*(1-zoom);c.shadowColor='#061522';c.shadowBlur=lift*20;c.shadowOffsetY=lift*25;rect(-51,-51,102,102,6,'#806943');c.shadowBlur=0;c.shadowOffsetY=0;
plate(-49,-49,98,98,'gold',5);rect(-42,-42,84,84,3,'#ffffff00','#f5e6c9');c.fillStyle='#59452c';c.textAlign='center';c.font='bold 24px Arial';c.fillText('VLSI',0,1);c.font='8px Arial';c.fillText('LOGIC CORE',0,17);c.restore();c.restore();c.restore();
}
function tunnel(travel,alpha,now){
c.save();c.globalAlpha=alpha;
const cx=W*.5,cy=H*.49;
function bend(z){return z<0?0:1.7*Math.sin(z*.12)}
function P(x,y,z){let dep=Math.max(.35,z-travel),f=H*.68/dep;return[cx+(x+bend(z)-bend(travel))*f,cy+y*f]}
function segment(a,b,col,w){line([P(...a),P(...b)],col,w)}
function box(x,y,z,w,h,l,col){
if(z-travel<.6)return;
let a=P(x,y,z),b=P(x+w,y,z),e=P(x,y-h,z),f=P(x+w,y-h,z),A=P(x,y,z+l),B=P(x+w,y,z+l),E=P(x,y-h,z+l),F=P(x+w,y-h,z+l);
poly([a,b,f,e],col[0],'#b3c9d03a');poly([b,B,F,f],col[1],'#b3c9d03a');poly([e,f,F,E],grad(e[0],e[1],F[0]-e[0],F[1]-e[1],col),'#b3c9d055');
}
let start=Math.max(0,Math.floor(travel/2)*2);
for(let z=Math.min(58,start+50);z>=start;z-=2){
if(z-travel<.6)continue;
let a=P(-3,-2,z),b=P(3,-2,z),e=P(-3,2,z),f=P(3,2,z),A=P(-3,-2,z+2),B=P(3,-2,z+2),E=P(-3,2,z+2),F=P(3,2,z+2);
poly([a,b,B,A],grad(a[0],a[1],b[0]-a[0],20,['#493b2b','#b99b69','#594630']));
poly([a,e,E,A],grad(a[0],a[1],E[0]-a[0],E[1]-a[1],['#56432d','#b89c70','#3b3025']));
poly([b,f,F,B],grad(b[0],b[1],F[0]-b[0],F[1]-b[1],['#665034','#d4ba89','#4c3926']));
poly([e,f,F,E],grad(e[0],e[1],f[0]-e[0],15,['#3e3329','#a88b5e','#5c4a34']));
line([a,b,f,e,a],'#e3cda1',1.1);
for(let k=-2;k<=2;k++){segment([k,-1.95,z],[k,-1.95,z+2],'#e2c99b88',.8);segment([k,1.95,z],[k,1.95,z+2],'#e2c99b88',.8)}
for(let side of [-1,1]){
let x=side*2.96;
for(let k=0;k<3;k++){
let y=-1.25+k*1.1;
line([P(x,y,z),P(x,y,z+.7),P(x,y+.24,z+1),P(x,y+.24,z+1.9)],'#e0c59a88',.8);
}
if(z%8===0)segment([x,-1.7,z],[x,1.7,z],'#82d9f3',1.7);
}
}
if(travel<-.6){
let metallic=['#a1b3bf','#304b5e','#d2e0e6'],copper=['#c5aa79','#765a37','#e6d1a6'];
for(let z=-1;z>=-25;z-=1.6){
if(z-travel<.65)continue;
poly([P(-12,2,z),P(12,2,z),P(12,2,z+1.6),P(-12,2,z+1.6)],'#173448','#648697');
for(let side of [-1,1]){
for(let k=0;k<3;k++){
let x=side*(3.6+k*2.2),h=.35+.3*Math.abs(Math.sin(z*7+k));
box(x-.8,1.95,z,1.6,h,1.3,metallic);
for(let j=0;j<5;j++)box(x-.66+j*.29,1.95-h,z+.12,.13,.08,1.05,copper);
let a=P(x,1.8-h,z+.25);c.fillStyle='#dfc79c';c.beginPath();c.arc(a[0],a[1],Math.min(3,8/(z-travel)),0,7);c.fill();
}
}
}
for(let side of [-1,1])for(let k=0;k<6;k++){
let x=side*(2.8+k*.75),points=[[x,1.8,-25],[x,1.8,-10],[side*(1.8+k*.12),1.8,-4],[side*(.4+k*.2),1.8,0],[side*(.4+k*.2),1.8,5]];
for(let i=0;i<points.length-1;i++){
let a=points[i],b=points[i+1];if(b[2]-travel<.6)continue;
let u=Math.max(0,(travel+.6-a[2])/(b[2]-a[2]));let A=a.map((v,j)=>v+(b[j]-v)*u);
segment(A,b,'#bda77d',Math.max(.7,5/(A[2]-travel)));
}
let z=-25+((now*.004+k*4)%30);
if(z-travel>.7){
let xx=z<-10?x:z<0?x*(1-(z+10)/10)+side*(.4+k*.2)*(z+10)/10:side*(.4+k*.2);
let a=P(xx,1.72,z);c.shadowColor='#82d9f3';c.shadowBlur=10;c.fillStyle='#c5f5ff';c.beginPath();c.arc(a[0],a[1],Math.min(4,12/(z-travel)),0,7);c.fill();c.shadowBlur=0;
}
}
frames([0,-.5,-1]);
}
// The camera crosses a matching far aperture before pulling back to the assembled package.
if(travel>=0) frames([58.5,58,57.5]);
function frames(positions){
for(const z of positions){
if(z-travel<.65)continue;
let outer=[P(-4.2,-3.05,z),P(4.2,-3.05,z),P(4.2,3.05,z),P(-4.2,3.05,z)];
let inner=[P(-3,-2,z),P(3,-2,z),P(3,2,z),P(-3,2,z)];
for(let i=0;i<4;i++){let j=(i+1)%4;poly([outer[i],outer[j],inner[j],inner[i]],grad(outer[i][0],outer[i][1],outer[j][0]-outer[i][0]+2,outer[j][1]-outer[i][1]+2,gold),'#f1dfb8')}
for(let side of [-1,1])for(let k=0;k<7;k++){
let a=P(side*3.55,-2.4+k*.8,z-.02);
c.fillStyle='#253c4d';c.beginPath();c.arc(a[0],a[1],Math.min(5,13/(z-travel)),0,7);c.fill();c.strokeStyle='#d8c6a4';c.lineWidth=.8;c.stroke();
}
// Thin recessed tooling grooves, matching the same champagne-gold frame.
for(let k=1;k<=3;k++){
  const x=3+k*.27, y=2+k*.25;
  line([P(-x,-y,z),P(x,-y,z),P(x,y,z),P(-x,y,z),P(-x,-y,z)],k===2?'#6c553844':'#fff1ce54',.57);
}
line([...inner,inner[0]],'#9edff0',1.35);
}
}
for(let i=0;i<12;i++){
let z=Math.max(0,travel)+1+((i*4-now*.005)%45+45)%45;if(z>58)continue;
c.shadowColor='#82d9f3';c.shadowBlur=14;line([P(0,0,z),P(0,0,z+1.6)],'#b6f2ff',Math.min(12,32/(z-travel)));c.shadowBlur=0;
}
c.restore();
}

return {
  resize,
  draw(progress) {
    const p=clamp(progress), now=p*16000;
    const bg=c.createRadialGradient(W*.51,H*.44,5,W*.51,H*.44,W*.65);
    bg.addColorStop(0,'#38576c');bg.addColorStop(.46,'#142d4e');bg.addColorStop(1,'#081725');
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    const enter=ease((p-.42)/.09), exit=ease((p-.928)/.047), pull=ease((p-.943)/.057);
    if(enter<1)processor(ease((p-.1)/.24),ease((p-.29)/.22),1-enter,now);
    const travel=p<.64 ? -26+26*ease((p-.42)/.22) : 60*clamp((p-.64)/.319);
    if(enter*(1-exit)>.001)tunnel(travel,enter*(1-exit),now);
    if(exit>.001)processor(1-pull,1-pull,exit,now);
    const vig=c.createRadialGradient(W*.5,H*.49,H*.23,W*.5,H*.49,W*.66);
    vig.addColorStop(0,'#08172500');vig.addColorStop(1,'#08172588');
    c.fillStyle=vig;c.fillRect(0,0,W,H);
  }
};
}
