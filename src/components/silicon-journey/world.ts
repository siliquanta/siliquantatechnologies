import {
  AmbientLight, BoxGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight,
  FogExp2, HemisphereLight, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, SphereGeometry, SRGBColorSpace,
  Vector3, WebGLRenderer, ACESFilmicToneMapping, EquirectangularReflectionMapping,
} from 'three';

const v = (x:number,y:number,z:number) => new Vector3(x,y,z);
const clamp = (x:number) => Math.min(1,Math.max(0,x));

// Paired spline rails keep the entire route in one world, including the push into the die.
const cameraRail = new CatmullRomCurve3([
  v(7.7,8.8,13.4), v(3.55,5.4,8.5), v(0.73,2.2,3.9), v(-.07,.99,2.05), v(.07,.70,1.42),
  v(-.07,.65,.36), v(.04,.65,-.63), v(.075,.67,-1.55), v(-.08,.78,-2.40), v(-.10,1.02,-2.85), v(.04,1.06,-3.25),
]);
const lookRail = new CatmullRomCurve3([
  v(0,.0,0), v(0,.26,-.16), v(0,.42,1), v(0,.54,1.12), v(0,.51,.54),
  v(0,.59,-.90), v(0,.62,-1.85), v(0,.58,-2.20), v(.21,.63,-2.94), v(.27,.63,-3.24), v(.35,.62,-3.48),
]);

function studioTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=256;
  const c=canvas.getContext('2d')!;
  const g=c.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'#54647f'); g.addColorStop(.48,'#172337'); g.addColorStop(1,'#050916');
  c.fillStyle=g;c.fillRect(0,0,512,256);
  c.fillStyle='#fff1d7'; c.fillRect(142,39,109,43);
  c.fillStyle='#a8cee9'; c.fillRect(315,35,45,110);
  c.fillStyle='#536a92'; c.fillRect(25,108,95,24);
  const tex=new CanvasTexture(canvas); tex.colorSpace=SRGBColorSpace; tex.mapping=EquirectangularReflectionMapping;
  return tex;
}

function plateTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=512; canvas.height=512;
  const ctx=canvas.getContext('2d')!;
  const g=ctx.createLinearGradient(0,0,512,512);
  g.addColorStop(0,'#be9862');g.addColorStop(.40,'#f8dba1');g.addColorStop(.62,'#b98e54');g.addColorStop(1,'#e5c896');
  ctx.fillStyle=g;ctx.fillRect(0,0,512,512);
  for(let y=0;y<512;y+=2){ctx.fillStyle=y%6===0?'#2e200913':'#ffffff12';ctx.fillRect(0,y,512,1)}
  ctx.strokeStyle='#624c2b';ctx.lineWidth=2;ctx.strokeRect(22,22,468,468);
  ctx.strokeStyle='#fff1ceaa';ctx.strokeRect(27,27,458,458);
  ctx.fillStyle='#46301e';ctx.textBaseline='middle';ctx.textAlign='center';
  ctx.font='bold 111px system-ui';ctx.fillText('VLSI',256,242);
  ctx.font='22px monospace';ctx.fillText('S I L I C O N   C O R E',256,326);
  ctx.font='17px monospace';ctx.fillText('S Q   /   0 1',256,412);
  for(const x of [45,467]) for(const y of [45,467]){ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill()}
  const tex=new CanvasTexture(canvas);tex.colorSpace=SRGBColorSpace;tex.anisotropy=4;
  return tex;
}

export function createWorld(canvas:HTMLCanvasElement, context:WebGL2RenderingContext, mobile:boolean) {
  const renderer=new WebGLRenderer({canvas,context,antialias:!mobile,alpha:false,powerPreference:'low-power'});
  renderer.setPixelRatio(1);
  renderer.toneMapping=ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.35;
  const scene=new Scene();
  scene.background=new Color('#0a1329');
  const fog=new FogExp2('#0a1329',.034);
  scene.fog=fog;
  const pmrem=new PMREMGenerator(renderer), sky=studioTexture(), env=pmrem.fromEquirectangular(sky);
  scene.environment=env.texture;scene.environmentIntensity=1.4;sky.dispose();pmrem.dispose();
  scene.add(new HemisphereLight('#c5ddff','#735a4a',1.15), new AmbientLight('#d4e5ff',.32));
  const key=new DirectionalLight('#ffe2b3',3.3);key.position.set(5,13,6);
  const rim=new DirectionalLight('#8dbbff',2.7);rim.position.set(-8,7,-9);
  scene.add(key,rim);
  const camera=new PerspectiveCamera(46,1,.008,98);
  const box=new BoxGeometry(), via=new CylinderGeometry(.5,.5,1,8), orb=new SphereGeometry(.5,8,5);
  const material=(color:string,metalness:number,roughness:number,emissive='#000000') => new MeshStandardMaterial({color,metalness,roughness,emissive,emissiveIntensity:.15});
  const palette = {
    board:material('#0a192f',.42,.7), lam:material('#293b52',.55,.48), mask:material('#182938',.35,.65),
    seal:material('#728a9f',.72,.34), silver:material('#a4b5c7',.74,.32), darkSilver:material('#4b6078',.73,.43),
    gold:material('#d9af70',.79,.27), cutGold:material('#977549',.69,.39), traces:material('#5c778b',.61,.48), substrate:material('#294462',.54,.48),
    logic:material('#55788a',.48,.32), logicDark:material('#334e61',.49,.51), sram:material('#263e57',.58,.41),
    cyan:new MeshBasicMaterial({color:'#9bdaf4'}), halo:new MeshBasicMaterial({color:'#2f7b9e',transparent:true,opacity:.26,depthWrite:false}),
  };
  type Mat = keyof typeof palette;
  type Shape = {p:number[]; size:number[]; rot:number};
  const batches=new Map<string,{mat:Mat;shape:string;parts:Shape[]}>();
  const part=(mat:Mat,x:number,y:number,z:number,w:number,h:number,d:number,rot=0,shape='box')=>{
    const k=mat+shape;
    if(!batches.has(k)) batches.set(k,{mat,shape,parts:[]});
    batches.get(k)!.parts.push({p:[x,y,z],size:[w,h,d],rot});
  };
  const route=(mat:Mat,x1:number,z1:number,x2:number,z2:number,y:number,w:number,h:number)=>{
    const dx=x2-x1,dz=z2-z1;
    part(mat,(x1+x2)/2,y,(z1+z2)/2,w,h,Math.hypot(dx,dz)+w*.65,Math.atan2(dx,dz));
  };
  const micro=.095;
  const m=(mat:Mat,x:number,y:number,z:number,w:number,h:number,d:number,rot=0,shape='box')=>part(mat,x*micro,.45+y*micro,2.7-z*micro,w*micro,h*micro,d*micro,rot,shape);
  const mr=(mat:Mat,x1:number,z1:number,x2:number,z2:number,y:number,w:number,h:number)=>route(mat,x1*micro,2.7-z1*micro,x2*micro,2.7-z2*micro,.45+y*micro,w*micro,h*micro);

  // Mask and package: dark substrate, stepped machined edges, slim contacts and board fan-out.
  part('board',0,-.52,0,146,.44,146);
  part('mask',0,-.18,0,8.4,.32,8.4);
  part('seal',0,-.015,0,8.25,.09,8.25);
  part('cutGold',0,.043,0,8.02,.06,8.02);
  part('lam',0,.17,0,7.76,.24,7.76);
  part('mask',0,.314,0,7.58,.055,7.58);
  part('seal',0,.365,-.20,6.1,.05,6.74);
  part('substrate',0,.415,-.20,5.96,.07,6.60);
  for(let side=0;side<4;side++){
    const a=side*Math.PI/2,ca=Math.cos(a),sa=Math.sin(a);
    const r=(x:number,z:number)=>[x*ca+z*sa,z*ca-x*sa];
    for(let i=0;i<25;i++){
      const x=(i-12)*.293;
      const [px,pz]=r(x,4.25), [tx,tz]=r(x,4.62);
      part('gold',px,.013,pz,.119,.06,.95,a);
      part('cutGold',tx,-.052,tz,.107,.09,.14,a);
      const points=[r(x,4.65),r(x,5.15+.51*Math.sin(i)),r(x+(i-12)*.18,6.75+.51*Math.sin(i)),r(x+(i-12)*.18,10.1+(i%4)*.45)];
      for(let j=1;j<points.length;j++) route(i%4===1?'cutGold':'traces',points[j-1][0],points[j-1][1],points[j][0],points[j][1],-.287,.048,.021);
      const [vx,vz]=points.at(-1)!;part('seal',vx,-.275,vz,.15,.037,.15,0,'via');
    }
    for(let i=0;i<10;i++){
       const [x,z]=r(-6.3+i*.72,8.9+(i%3)*.8);
       part('lam',x,-.17,z,.48,.21,.62,a);
       part('silver',x,-.18,z,.50,.17,.13,a);
    }
  }
  // A brushed, engraved cap on the near side. The camera glides over it to enter the die.
  part('cutGold',0,.47,1.78,2.55,.10,1.68);
  part('gold',0,.54,1.78,2.47,.065,1.59);
  const plateMap=plateTexture(), plateMat=new MeshStandardMaterial({map:plateMap,color:'#ffc57f',metalness:.49,roughness:.44,polygonOffset:true,polygonOffsetFactor:-1});
  const plateGeo=new PlaneGeometry(2.45,1.57), plate=new Mesh(plateGeo,plateMat);
  plate.rotation.x=-Math.PI/2;plate.position.set(0,.575,1.78);scene.add(plate);
  for(const x of [-3.63,3.63]) for(const z of [-3.55,3.55]){
    part('gold',x,.352,z,.28,.025,.28,0,'via'); part('lam',x,.37,z,.17,.016,.17,0,'via');
  }

  // Dense die floorplan. The same cells seen from above become the "buildings" as the camera lowers.
  for(let row=0;row<24;row++) for(let col=-8;col<=8;col++){
    if(Math.abs(col)<2) continue;
    const z=5+row*2.45, x=col*3.3;
    if ((Math.abs(x*micro)<1.44 && Math.abs((2.7-z*micro)-1.78)<.94) || (z>50 && Math.abs(x)<11.5)) continue;
    const sram=(Math.abs(col)>=5 && (row<8||row>=18));
    const ht=sram?1.0:.57+((Math.abs(col*11+row*7)%9)*.19);
    m('logicDark',x,.19,z,3.04,.38,2.19);
    m(sram?'sram':'logic',x,.42+ht/2,z,2.82,ht,2.03);
    if(sram){
      for(let k=0;k<5;k++) m('darkSilver',x+(k-2)*.48,.44+ht,z,.24,.12,1.78);
    }else{
      for(let k=0;k<3;k++) m(k===1?'gold':'silver',x+(k-1)*.56,.50+ht,z,.25,.24,1.57);
    }
    m('cutGold',x,.57,z-.89,2.31,.12,.08);
  }
  for(const x of [-3.35,-2.45,2.45,3.35]){
    const y=Math.abs(x)>3?.43:.29;
    mr('gold',x,14,x,56,y,.15,.14);
    for(let z=17;z<54;z+=3.6){
      m('seal',x,y-.08,z,.47,.18,.47,0,'via');
      m('gold',x,y+.21,z,.21,.60,.21,0,'via');
      const sign=Math.sign(x);
      mr('silver',x,z,x+sign*.85,z+.85,y+.55,.20,.11);
    }
  }
  for(let i=0;i<6;i++){
    const z=27+i*3.72, y=3.8+(i%3)*.52;
    const x1=i%2===0?-.95:.95;
    for(const dx of [-.38,0,.38]){
      mr('traces',x1+dx,z-3.5,x1+dx,z+.72,.13,.12,.09);
      mr('traces',x1+dx,z+.72,x1+dx+Math.sign(x1)*1.57,z+1.69,.13,.12,.09);
    }
    m(i%2?'silver':'cutGold',0,y,z,14.6,.23,.47);
    for(const x of [-6.8,6.8])m('darkSilver',x,y/2,z,.34,y,.34,0,'via');
  }
  // Illustrative FinFET structures. Raised fins under transverse gates, contacts and vias.
  for(const x of [-7.7,-3.15,3.25,7.7]) for(const z of [52.5,56.8,60.8,64.8]){
    m('darkSilver',x,.46,z,3.8,.92,3.55);
    for(let f=-1;f<=1;f++){
      m('silver',x+f*.76,1.38,z,.33,1.14,3.15);
      m('seal',x+f*.76,2.02,z,.30,.13,2.97);
    }
    m('gold',x,1.71,z,2.84,1.72,.57);
    m('cutGold',x,2.64,z,3.11,.23,.82);
    for(const dz of [-1.11,1.11]){
      m('seal',x,2.26,z+dz,2.10,.34,.49);
      m('silver',x,2.91,z+dz,.34,1.23,.34,0,'via');
    }
  }
  for(let z=50;z<66;z+=3.4)mr('traces',-13,z,13,z,.16,.13,.1);

  const dummy=new Object3D();
  for(const {mat,shape,parts} of batches.values()){
    const mesh=new InstancedMesh(shape==='box'?box:via,palette[mat],parts.length);
    parts.forEach(({p,size,rot},i)=>{
      dummy.position.fromArray(p);dummy.scale.fromArray(size);dummy.rotation.y=rot;dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
    });
    mesh.computeBoundingSphere();scene.add(mesh);
  }
  const signals=new InstancedMesh(orb,palette.cyan,24), glow=new InstancedMesh(orb,palette.halo,24);
  signals.frustumCulled=false;glow.frustumCulled=false;scene.add(signals,glow);
  const focus=new Vector3();
  let w=0, h=0;
  const signalRails=[-3.35,-2.45,2.45,3.35];
  return {
    resize(width:number,height:number,density:number){w=width;h=height;renderer.setSize(Math.max(1,Math.round(w*density)),Math.max(1,Math.round(h*density)),false);camera.aspect=w/h},
    draw(p:number) {
      // 5 chapter stops mapped to one continuous trajectory; no resets or scene swaps.
      const t=clamp(p);
      cameraRail.getPoint(t,camera.position);lookRail.getPoint(t,focus);
      camera.fov=(mobile?48:43)+9*Math.sin(Math.PI*t);
      camera.clearViewOffset();
      // Off-axis framing preserves the website headline, not a second floating hero.
      camera.setViewOffset(w,h,mobile?0:-w*.185,mobile?h*(.26-.04*t):0,w,h);
      camera.lookAt(focus);camera.updateProjectionMatrix();
      fog.density=.031+.17*Math.sin(Math.PI*t*.5);
      for(let i=0;i<24;i++){
        const x=signalRails[i%4], z=14+((i*6.77+t*155)%40);
        dummy.position.set(x*micro,.45+(Math.abs(x)>3?.55:.41)*micro,2.7-z*micro);
        dummy.rotation.y=0;dummy.scale.set(.019,.019,.073);dummy.updateMatrix();signals.setMatrixAt(i,dummy.matrix);
        dummy.scale.set(.054,.044,.11);dummy.updateMatrix();glow.setMatrixAt(i,dummy.matrix);
      }
      signals.instanceMatrix.needsUpdate=true;glow.instanceMatrix.needsUpdate=true;
      renderer.render(scene,camera);
    },
    dispose(){scene.clear();renderer.dispose();env.dispose();plateMap.dispose();plateMat.dispose();plateGeo.dispose();box.dispose();via.dispose();orb.dispose();Object.values(palette).forEach(mat=>mat.dispose())}
  };
}
