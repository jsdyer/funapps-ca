// The same lock and boat as river.mjs, seen from the open side of a scale model.
// Loaded only on demand. X follows the voyage, Y is height and +Z is the near bank.
import * as T from '/play/shared/three/0.185.1/three.module.min.js';

const halfWidth=2.2, gateX=3.03, step=.51, quay=2.42;
const ink=0x193846, brass=0xe8aa51, ivory=0xfff3cf, red=0xdb3726, pine=0x155650;
const flat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,flatShading:true});
const bright=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const cube=new T.BoxGeometry(), barrel=new T.CylinderGeometry(1,1,1,12);
const pyramid=new T.CylinderGeometry(.02,1,1,4), spruce=new T.ConeGeometry(1,1,8);
const crown=new T.DodecahedronGeometry(1,0), ring=new T.TorusGeometry(1,.24,5,16);
const ball=new T.IcosahedronGeometry(1,0);
const tint=new T.Color();
const v=new T.Vector3();
const transform=new T.Matrix4();

// Bake small pieces of woodwork and masonry together. Only parts which move
// relative to each other need separate meshes and draw calls.
class Model {
  coords=[];
  colours=[];
  vertex(x,y,z,c){
    this.coords.push(x,y,z);
    tint.set(c);
    this.colours.push(tint.r,tint.g,tint.b);
  }
  quad(colour,a,b,c,d){
    for(const point of [a,b,c,c,d,a])this.vertex(...point,colour);
  }
  part(shape,c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    transform.makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
    transform.scale(v.set(w,h,d)).setPosition(x,y,z);
    const attr=shape.attributes.position, indices=shape.index;
    const count=indices?indices.count:attr.count;
    for(let i=0;i<count;i++){
      v.fromBufferAttribute(attr,indices?indices.getX(i):i).applyMatrix4(transform);
      this.vertex(v.x,v.y,v.z,c);
    }
  }
  box(c,...dims){this.part(cube,c,...dims);}
  post(c,x,y,z,r,h){this.part(barrel,c,x,y,z,r,h,r);}
  mesh(parent,material=flat,cast=true){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.coords,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colours,3));
    geo.computeVertexNormals();
    const model=new T.Mesh(geo,material);
    model.receiveShadow=true;
    model.castShadow=cast;
    parent.add(model);
    return model;
  }
}
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

function flag(m,x,y,z,w){
  const h=w/2;
  m.box(red,x,y,z,w,h,.03);
  m.box(0xfffdf0,x,y,z,h,h,.04);
  const outline=[[0,.45],[.1,.24],[.18,.31],[.15,.05],[.32,.2],[.33,.09],[.46,.08],[.4,0],[.45,-.04],[.23,-.21],[.27,-.3],[.025,-.26],[.025,-.43]];
  for(const side of [-1,1]){
    let last=[x,y,z+.025];
    for(const [dx,dy] of outline){
      const point=[x+dx*h*side,y+dy*h,z+.025];
      m.quad(red,[x,y,z+.025],last,point,[x,y,z+.025]);last=point;
    }
  }
}

function cottage(m,x,z,w,h,wall,roof,tower,night){
  const centre=quay+h/2, eaves=quay+h;
  const glass=night?0xffc15b:0x214858;
  m.box(wall,x,centre,z,w,h,1.42);
  m.box(0x907464,x,quay+.1,z,w+.1,.2,1.48);
  m.box(ivory,x,eaves-.07,z,w+.12,.15,1.5);
  m.box(wall,x,eaves,z,.99*w,1,1,Math.PI/4);
  for(const a of [-1,1]){
    m.box(roof,x,eaves+.28,z+a*.45,w+.38,.1,1.23,a*.72);
    for(let i=-3;i<=3;i++){
      m.box(0x233c43,x+i*w/7,eaves+.34,z+a*.45,.023,.025,1.16,a*.72);
    }
    m.box(ivory,x+w*.47*a,centre,z+.72,.08,h,.05);
    const win=x+w*.32*a;
    m.box(ivory,win,centre+.05,z+.73,.43,.58,.09);
    m.box(glass,win,centre+.05,z+.79,.35,.46,.04);
    m.box(ivory,win,centre+.05,z+.82,.03,.46,.025);
    m.box(ivory,win,centre+.06,z+.82,.35,.035,.025);
    m.box(roof,win,centre-.24,z+.79,.5,.065,.18);
  }
  m.box(roof,x,eaves+.705,z,w+.45,.09,.15);
  m.box(0x9a4634,x+w*.29,eaves+.76,z-.15,.22,.8,.24);
  m.box(0x5f4240,x+w*.29,eaves+1.14,z-.15,.29,.1,.32);
  m.box(ivory,x,quay+.49,z+.74,.58,.98,.1);
  m.box(0x21575c,x,quay+.43,z+.81,.45,.88,.07);
  m.box(glass,x,quay+.70,z+.851,.31,.21,.02);
  m.box(0x988c78,x,quay+.07,z+.98,.79,.14,.37);
  if(tower){
    m.box(0xf2cea1,x,eaves+.48,z,.73,1.74,.73);
    m.box(pine,x,eaves+1.33,z,.87,.15,.87);
    m.part(pyramid,0x367e76,x,eaves+1.95,z,.78,1.17,.78,0,Math.PI*.25);
    m.post(brass,x,eaves+2.59,z,.032,.41);
    m.part(ball,brass,x,eaves+2.82,z,.085,.085,.085);
    m.part(barrel,ink,x,eaves+1,z+.38,.305,.09,.305,Math.PI*.5);
    m.part(barrel,ivory,x,eaves+1,z+.43,.238,.04,.238,Math.PI*.5);
    m.box(ink,x,eaves+1.07,z+.46,.04,.19,.03);
    m.box(ink,x+.065,eaves+1,z+.46,.16,.045,.03);
  }
}

// Three distinctive banks for the morning, village and evening passages.
function village(scene,stage){
  const m=new Model(), random01=random(48);
  const fall=stage===1, night=stage===2;
  const lawn=fall?0xc8b44f:0x92b951;
  const foliage=fall?[0xe34424,0xf29122,0xf6ba35,0xc04025]:[0x89b633,0x5ea04c,0xa4c63f,0xdaa533];
  m.box(lawn,0,quay-.2,-9,32,.4,12);
  for(let i=0;i<22;i++){
    const x=(i%11)*2.25-9, z=-6.8-Math.floor(i/11)*2.4;
    m.part(crown,0x52916b,x,quay-.3,z,2,.5+random01()*1.3,1.8);
  }
  const tree=(x,z,h,deciduous)=>{
    m.post(0x734833,x,quay+.22*h,z,.045*h,.5*h);
    if(deciduous){
      const hue=foliage[Math.floor(random01()*foliage.length)];
      m.part(crown,hue,x,quay+.67*h,z,.29*h,.39*h,.3*h,0,random01());
      m.part(ball,hue,x-.21*h,quay+.51*h,z+.12*h,.18*h,.22*h,.18*h);
    }else{
      const shades=[0x124c48,0x1e6750,0x367c54];
      for(let j=0;j<3;j++){
        const r=h*(.245-.045*j);
        m.part(spruce,shades[j],x,quay+(.41+j*.19)*h,z,r,.51*h,r,0,j*.41);
      }
    }
  };
  for(let i=0;i<39;i++)tree(i*.6-10,-6.6-random01()*3,1.25+random01()*2.6,i%5===1);
  for(const [x,z,h,d] of [[-9.2,-4,2.9],[-8.6,-3.9,2],[-7.95,-4.25,2.7,1],[-7.12,-3.8,1.1],[-3.15,-4.3,2.99],[-2.36,-4.6,2.14],[-1.25,-4.72,2.74,1],[-.44,-4,1.8],[.2,-4.5,2.6],[1.3,-4.5,1.53,1],[5.15,-4.37,2.51,1],[5.9,-4.3,2],[6.4,-4,1.3],[9.55,-3.85,2.5,1],[10.4,-4,3.5],[11.1,-3.7,2.1]])tree(x,z,h,d);
  cottage(m,-5.43,-4.63,2.84,1.55,0xe5b078,0x296a68,!fall,night);
  cottage(m,3.41,-4.71,2.36,1.17,0xffeac1,0xb83824,false,night);
  cottage(m,8.23,-4.45,2.28,1.25,0xb73f27,0x31495a,false,night);
  m.post(ivory,1.37,quay+1.52,-3.42,.035,3.04);
  m.part(ball,brass,1.37,quay+3.10,-3.42,.08,.08,.08);
  flag(m,2.19,quay+2.52,-3.42,1.64);
  for(let i=0;i<35;i++){
    const x=-9+i*.58;
    m.part(crown,lawn,x,quay,-3.26,.30,.13+random01()*.22,.22);
    if(i%4<2)m.part(ball,fall?ivory:0xffca42,x,quay+.28,-3.19,.09,.09,.09);
  }
  return m.mesh(scene);
}

function masonry(scene){
  const m=new Model(), random01=random(19);
  const sandstone=[0xb99c80,0xb29b83,0xe6c79e,0xbaa488,0xb49c82,0xc5ac8f];
  m.box(0x6f655a,0,.46,-2.88,24,3.8,1.31);
  for(let row=0;row<7;row++)for(let i=-13;i<14;i++){
    const x=i*.89+row%2*.45;
    m.box(sandstone[Math.floor(random01()*sandstone.length)],x,quay-.33-row*.43,-2.32,.869,.408,.24+random01()*.06);
  }
  for(let i=-12;i<13;i++)m.box(0xefdbb7,i,quay-.08,-2.51,.986,.16,1.02);
  for(const x of [-8.4,-5,-1.38,1.38,5,8.4]){
    m.post(ink,x,quay+.135,-2.47,.107,.27);
    m.post(ink,x,quay+.26,-2.47,.16,.09);
    m.post(brass,x,quay+.17,-2.47,.11,.06);
  }
  for(const x of [-gateX,gateX]){
    for(const side of [-1,1]){
      const z=side*(halfWidth+.08);
      m.box(0x374349,x,.54,z,.48,4.05,.38);
      m.box(0x6b756e,x,.6,z,.32,3.98,.45);
      m.box(ink,x,2.53,z,.58,.19,.56);
      m.post(ink,x,2.75,z,.174,.32);
      m.post(brass,x,2.9,z,.185,.11);
      for(let j=0;j<4;j++)m.box(0x34373b,x,.05+j*.7,z,.38,.11,.51);
    }
  }
  // White gauge divisions sit at the physical heights of the chamber water.
  m.box(ink,1.88,1.03,-2.10,.54,2.53,.11);
  for(let i=0;i<=4;i++){
    m.box(ivory,1.83,i*step,-2.03,.31,.062,.07);
    if(i<4)m.box(ivory,1.75,(i+.5)*step,-2.03,.15,.039,.07);
  }
  m.mesh(scene);
  const point=new Model();
  point.part(barrel,0xffc335,2.08,.055,-1.955,.12,.11,.12,Math.PI/2);
  return point.mesh(scene,bright,false);
}

// A pair of hinged leaves rather than a single slab. The leaves fold back
// against the bank, clearing a channel wide enough for the hull.
function leaf(scene,x,side){
  const m=new Model();
  for(let i=0;i<10;i++){
    m.box(i%2?0x833d20:0x9d502b,0,.5,side*(i+.5)*.226,.2,3.92,.223);
  }
  for(const rail of [0,1.1,2.31]){
    m.box(0x523834,0,rail,side*1.13,.31,.14,2.26);
    for(let i=0;i<5;i++)m.box(0xe8c77e,0,rail,side*(.28+i*.42),.34,.053,.055);
  }
  m.box(0x62392c,0,1.14,side*1.13,.266,.15,3.02,-side*.85);
  m.box(0xebbb6e,0,2.476,side*1.13,.37,.105,2.26);
  for(const z of [.26,1.16,2.16])m.post(ink,0,2.69,side*z,.034,.4);
  m.box(ink,0,2.9,side*1.13,.066,.06,2.12);
  const part=m.mesh(scene);
  part.position.set(x,0,-side*halfWidth);
  return part;
}

function launch(scene){
  const m=new Model();
  // Tapered hull with raised bow, rubbing strakes and an inset timber deck.
  const stations=[[-1.73,.44,.51],[-1.37,.71,.48],[.84,.71,.48],[1.37,.53,.55],[1.88,.05,.67]];
  for(const side of [-1,1]){
    for(let i=1;i<stations.length;i++){
      const [x1,w1,h1]=stations[i-1],[x2,w2,h2]=stations[i];
      const edge=(x,w,h,bottom)=>[bottom?x*.87:x,h,side*w*(bottom ? .76 : 1)];
      for(const [lo,hi,c] of [[-.12,.06,ink],[.06,.78,0xed4125],[.78,.90,ivory],[.90,1,ink]]){
        m.quad(c,edge(x1,w1,h1*lo,lo<0),edge(x1,w1,h1*hi),edge(x2,w2,h2*hi),edge(x2,w2,h2*lo,lo<0));
      }
      m.quad(0xe5a65b,[x1,h1,0],[x2,h2,0],edge(x2,w2,h2),edge(x1,w1,h1));
    }
    for(const x of [-1.16,-.57,.64])m.part(barrel,ink,x,.25,.72*side,.095,.035,.095,Math.PI/2);
    for(const x of [-1.16,-.57,.64])m.part(barrel,ivory,x,.25,.75*side,.058,.025,.058,Math.PI/2);
    for(const x of [-.92,.83])m.part(ring,ink,x,.375,.73*side,.123,.123,.123);
  }
  m.box(red,-1.70,.21,0,.06,.54,.88);
  m.box(ivory,-.14,.947,0,1.47,.94,1.02);
  m.box(ink,-.14,1.04,0,1.51,.48,1.05);
  for(const x of [-.865,-.4,.101,.58])m.box(ivory,x,1.04,0,.067,.48,1.07);
  m.box(ivory,.59,1.04,0,.057,.48,.07);
  m.box(0xc82719,-.14,1.455,0,1.72,.12,1.2);
  m.box(0xf34629,-.14,1.524,0,1.53,.038,1.045);
  m.post(ink,-.47,1.79,0,.169,.52);
  m.post(ivory,-.47,1.89,0,.177,.13);
  m.post(ink,-.47,2.057,0,.20,.07);
  m.post(brass,.4,1.63,0,.086,.22);
  for(const side of [-1,1]){
    for(const x of [.95,1.45])m.post(ivory,x,.67,side*(1.1-.45*x),.026,.325);
    m.box(ivory,1.22,.84,side*.55,.69,.04,.04,0,side*.46,.09);
  }
  m.post(ink,-1.45,1.047,0,.024,1.12);
  m.quad(red,[-1.45,1.59,0],[-2,1.41,0],[-1.45,1.23,0],[-1.45,1.59,0]);
  return m.mesh(scene);
}

// Foam hugs the curved bow and trails past the stern as the boat gathers speed.
function foam(scene){
  const m=new Model();
  for(const a of [-1,1]){
    for(const [x,z,w,d] of [[1.86,.17,.67,.49],[1.17,.69,.34,.11],[.60,.84,1.45,.15],[-1.30,1,1.53,.43],[-1.5,1.29,.94,.36]]){
      m.quad(0xd4fff6,[x,0,z*a],[x-w,0,(z+d)*a],[x-w*.73,0,(z+d*.83)*a],[x-w*.2,0,(z+d*.29)*a]);
    }
  }
  for(let i=0;i<9;i++)m.part(ball,0x9de9ee,-1.84-i%3*.21,0,(i-4)*.16,.16,.05,.07);
  return m.mesh(scene,bright,false);
}

// Each reach has a flat surface for shadows and a shaded face on the cut edge.
// A shallow band of caustic glints defines the waterline even at level zero.
function pool(scene,start,end,seed){
  const m=new Model(), under=new Model(), ripples=new Model(), rnd=random(seed);
  const z=halfWidth;
  const x1=start,x2=end;
  const base=new T.Group();
  scene.add(base);
  const n=14;
  for(let i=0;i<n;i++){
    const lo=i/n, hi=(i+1)/n;
    const hue=i<2?[0x176374,0x177787][i]:i>11?0x35b2be:0x23a1b4;
    m.quad(hue,[x1,0,lo*2*z-z],[x1,0,hi*2*z-z],[x2,0,hi*2*z-z],[x2,0,lo*2*z-z]);
  }
  m.mesh(base,flat,false);
  for(let i=0;i<26;i++){
    const x=start+.1+rnd()*(end-start-.9), y=rnd()*(z*2-.18)-z+.09;
    const w=.10+rnd()*.65, h=.018+rnd()*.047;
    ripples.quad([0x8ee8df,0x61c9cd,0x53c6c4,0xd2fcf2][i%4],[x,.025,y],[x+w*.9,.025,y-h],[x+w,.025,y],[x,.025,y+h]);
  }
  const shimmer=ripples.mesh(base,bright,false);
  const line=(x,y)=>[x,y,z];
  for(const vertex of [[x1,0],[x1,-3.55],[x2,-3.55],[x2,-3.55],[x2,0],[x1,0]]){
    under.vertex(...line(...vertex),vertex[1]===0?0x126d82:0x103951);
  }
  under.quad(0x103951,line(x1,-3.55),line(x2,-3.55),line(x2,-7),line(x1,-7));
  under.quad(0xaff9df,line(x1,.017),line(x2,.017),line(x2,-.076),line(x1,-.076));
  for(let i=0;i<18;i++){
    const x=start+.05+rnd()*(end-start-.8), y=-.15-rnd()*1.42, w=.10+rnd()*.59;
    under.box(i%3?0x207d8e:0x318794,x,y,z+.02,w,.02,.014);
  }
  under.mesh(base,bright,false);
  return {base,shimmer};
}

function riverbed(scene){
  const m=new Model(),rnd=random(33);
  for(let i=0;i<26;i++){
    const x=i*.8-10;
    m.box(0x344e51,x,-2.43,2.16,.8,1.68,.28);
    for(let j=0;j<4;j++){
      const rock=[0x3d6564,0x274d54,0x377071,0x2d5457][j];
      m.part(crown,rock,x+j*.2,-1.58-rnd()*.17,2.32,.18+rnd()*.21,.16+rnd()*.32,.25,0,0,rnd());
    }
    if(i%3===0)for(let j=0;j<4;j++){
      m.part(spruce,j%2?0x389484:0x57a880,x+j*.09,-1.33,2.41,.07,.52+rnd()*.83,.08,0,0,.6-j*.3);
    }
  }
  m.mesh(scene,flat,false);
}

const startLight=[[0xffffeb,0xfff3cb,3.8],[0xffeed7,0xffd79b,3.4],[0xffd2c2,0xff9967,3]];
function view(renderer){
  const scene=new T.Scene();
  const aspect=720/388, w=17.65, h=w/aspect;
  const camera=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.1,100);
  camera.position.set(-6.5,18.57,24);
  camera.lookAt(0,3.12,0);
  scene.background=new T.Color(0x9bc8b3);
  const ambient=new T.HemisphereLight(0xffffeb,0xb1cedf,2.14);
  const key=new T.DirectionalLight(0xfff3cb,3.8);
  scene.add(ambient,key);
  key.position.set(-6.3,13,5);
  key.castShadow=true;
  key.shadow.mapSize.set(1024,1024);
  Object.assign(key.shadow.camera,{left:-12,right:12,top:11,bottom:-11,near:.2,far:35});
  key.shadow.normalBias=.03;
  key.shadow.bias=-.00025;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const gauge=masonry(scene);
  const water=[pool(scene,-14,-gateX,33),pool(scene,-gateX,gateX,2),pool(scene,gateX,14,196)];
  const leaves=[leaf(scene,-gateX,1),leaf(scene,-gateX,-1),leaf(scene,gateX,1),leaf(scene,gateX,-1)];
  const boat=launch(scene), wake=foam(scene);
  riverbed(scene);
  let bank,lastStage;
  return (a,stage,t,moving)=>{
    if(stage!==lastStage){
      lastStage=stage;
      if(bank){scene.remove(bank);bank.geometry.dispose();}
      bank=village(scene,stage);
      const light=startLight[stage];
      ambient.color.set(light[0]);
      key.color.set(light[1]);key.intensity=light[2];
    }
    const levels=[a.entry,a.water,a.exit];
    for(let i=0;i<3;i++){
      water[i].base.position.y=step*levels[i];
      water[i].shimmer.position.x=.069*Math.sin(t*.0022+i);
    }
    gauge.position.y=step*a.water;
    leaves.forEach((part,i)=>{part.rotation.y=(i%2?1:-1)*Math.PI/2*(i<2?a.left:a.right);});
    boat.position.set(a.x,step*a.boatLevel+.016*Math.sin(t*.004),0);
    boat.rotation.z=moving*.026;
    wake.visible=moving>.03;
    wake.position.set(a.x,step*a.boatLevel+.04,0);
    wake.scale.z=.65+moving*.42;
    renderer.render(scene,camera);
  };
}

export function makeDiorama(canvas,onLost){
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const context=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'low-power'});
  if(!context || context.isContextLost())throw new Error('The miniature view needs WebGL 2.');
  const renderer=new T.WebGLRenderer({canvas,context});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  renderer.setSize(720,388,false);
  const draw=view(renderer);
  let request,active,previous;
  const stop=()=>{active=false;cancelAnimationFrame(request);};
  function paint(p,s,stage,reset=false){
    active=true;
    cancelAnimationFrame(request);
    const next={entry:p.entry,exit:p.exit,water:s.water,boatLevel:[p.entry,s.water,p.exit][s.boat],x:[-6,0,6][s.boat],
      left:Number(s.gate==='entry'),right:Number(s.gate==='exit')};
    if(!previous||reset||still.matches){
      previous=next;
      draw(next,stage,0,0);
      return;
    }
    const old=previous, start=performance.now(), sailing=old.x!==next.x;
    // If an input interrupts the animation, start at the finished state of
    // that move. A boat can never sail through a half-open gate.
    previous=next;
    const duration=sailing?590:360;
    function animate(t){
      if(!active)return;
      const u=Math.max(0,Math.min(1,(t-start)/duration)), k=u*u*(3-2*u);
      const frame={...next};
      for(const name of ['x','water','boatLevel','left','right'])frame[name]=old[name]+k*(next[name]-old[name]);
      draw(frame,stage,t,old.x<next.x?Math.sin(u*Math.PI):0);
      if(u<1)request=requestAnimationFrame(animate);
    }
    request=requestAnimationFrame(animate);
  }
  canvas.addEventListener('webglcontextlost',()=>{
    const wasVisible=active;
    stop();
    renderer.dispose();
    onLost(wasVisible);
  },{once:true});
  return {paint,stop};
}
