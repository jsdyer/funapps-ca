// One orthographic street model. The house façades and the flat game's buttons
// are projected through the same camera so the input model stays unchanged.
import * as T from '/play/shared/three/0.185.1/three.module.min.js';

const cream = '#fff3d6', ink = '#22334a', brick = '#b34937';
const colours = ['#d94637', '#fac138', '#168987', '#254fb6', '#d34687'];
const width = 2.22, slope = .055;
const floor = x => x * slope;
const position = i => (i - 2) * width;
const front = .85;
// A handful of surfaces can change independently of the playable paint.
// Keep each original swatch so Reset can restore it without a new model.
const shade = (role, base) => ({role,base});
const glass=shade('pane','#29516d'), paneLight=shade('glint','#6bb0c5');

// Batch the little wooden shapes. Keep a list of the strips of siding
// in the colour buffer so that painting doesn't require rebuilding geometry.
function workshop(scene) {
  const shapes = {
    box: new T.BoxGeometry(),
    bow: new T.BoxGeometry(),
    pole: new T.CylinderGeometry(.5, .5, 1, 8),
    peak: new T.ConeGeometry(.5, 1, 7),
    rock: new T.DodecahedronGeometry(.5),
    ball: new T.IcosahedronGeometry(.5, 0)
  };
  // The bow narrows towards the stem and rakes back at the waterline.
  const bow = shapes.bow.attributes.position;
  for(let i=0;i<bow.count;i++) {
    if(bow.getX(i)>0) {
      bow.setZ(i,bow.getZ(i)*.18);
      bow.setX(i,.35+bow.getY(i)*.3);
    }
  }
  shapes.bow.computeVertexNormals();
  const primitive = new T.Object3D(), v = new T.Vector3(), n = new T.Matrix3();
  const color = new T.Color(), material = new T.MeshLambertMaterial({vertexColors:true});
  let vertices=[], normals=[], paint=[], indices=[];
  const paints = Array.from({length:5}, () => []), surfaces = [];
  function add(form, col, x,y,z, w,h,d, rx=0,ry=0,rz=0) {
    const shape = shapes[form];
    primitive.position.set(x,y,z);
    primitive.rotation.set(rx,ry,rz);
    primitive.scale.set(w,h,d);
    primitive.updateMatrix();
    const m = primitive.matrix;
    n.getNormalMatrix(m);
    const start = vertices.length/3;
    const count = shape.attributes.position.count;
    if (Array.isArray(col)) {
      const [index,light,course] = col;
      paints[index].push({start, count, light, course});
      color.set(cream);
    } else if (col.role) {
      surfaces.push({start, count, ...col});
      color.set(col.base);
    } else color.set(col);
    for (let i=0; i<count; i++) {
      v.fromBufferAttribute(shape.attributes.position,i).applyMatrix4(m);
      vertices.push(v.x, v.y, v.z);
      v.fromBufferAttribute(shape.attributes.normal,i).applyMatrix3(n).normalize();
      normals.push(v.x,v.y,v.z);
      paint.push(color.r, color.g, color.b);
    }
    if (shape.index) for (const i of shape.index.array) indices.push(start+i);
    else for(let i=0;i<count;i++) indices.push(start+i);
  }
  function finish(shadows = true) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(paint,3));
    geo.setIndex(indices);
    const mesh = new T.Mesh(geo,material);
    mesh.castShadow = mesh.receiveShadow = shadows;
    scene.add(mesh);
    vertices=[]; normals=[]; paint=[]; indices=[];
    return mesh;
  }
  const box = (...p) => add('box', ...p);
  function line(col,p,q,thick) {
    const a = new T.Vector3(...p), b = new T.Vector3(...q);
    const mid = b.clone().add(a).multiplyScalar(.5);
    const len = b.distanceTo(a);
    const rot = new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(
      new T.Vector3(0,1,0),b.sub(a).normalize()));
    box(col,mid.x,mid.y,mid.z,thick,len,thick,rot.x,rot.y,rot.z);
  }
  return {add,box,line,finish,paints,surfaces};
}

function houses({box,add,line}) {
  function windowFrame(x,y,z,w,h) {
    box(ink,x,y,z,w+.09,h+.1,.085);
    box(cream,x,y,z+.04,w+.065,h+.08,.095);
    box(glass,x,y,z+.085,w-.035,h-.035,.035);
    box(paneLight,x,y-h*.21,z+.099,w-.035,h*.39,.018);
    box(cream,x,y,z+.116,.025,h,.02);
    box(cream,x,y,z+.116,w,.025,.02);
    box(cream,x,y-h/2-.04,z+.065,w+.13,.052,.18);
    box(cream,x,y+h/2+.05,z+.06,w+.15,.066,.13);
  }
  for(let i=0;i<5;i++) {
    const x=position(i), y=floor(x)+.14;
    const roof = shade('roof',['#37455b','#243044','#405162','#3a3e52','#343143'][i]);
    const h=[2.28,2.15,2.47,2.23,2.34][i], top=y+h;
    const door=x+(i%2===0?-.58:.58), bay=x+(i%2===0?.32:-.32);
    const trim=['#275e60','#693137','#d84a36','#f7b840','#303f58'][i];
    // Stone foundation, clapboard courses and corner boards.
    box('#6e6966',x,y-.15,0,2.18,.33,1.7);
    box([i,.94],x,y+h/2,0,2.16,h,1.69);
    for (let j=0;j<21;j++) {
      const dy=h/21;
      box([i,1,j],x,y+dy*(j+.5),front,2.156,dy,.04,-.12);
    }
    for(const sign of [-1,1]) box(cream,x+sign*1.039,y+h/2,front+.02,.074,h,.09);
    box(cream,x,y+.018,front+.027,2.17,.05,.08);
    box(cream,x,top-.06,front+.07,2.2,.115,.19);
    // Three front gables and two rows of dormer windows.
    if(i%2===0) {
      for(let j=0;j<9;j++) box([i,1-j*.012,21+j],x,top+j*.077+.03,.0,2.047-j*.23,.09,1.68);
      for(const side of [-1,1]) {
        box(roof,x+side*.56,top+.426,0,1.36,.12,1.94,0,0,-side*.58);
        box(cream,x+side*.56,top+.386,front+.13,1.36,.128,.065,0,0,-side*.58);
      }
      windowFrame(x,top+.245,front,.25,.255);
    } else {
      const ridge=top+.47;
      for(const sign of [-1,1]) box(roof,x,top+.22,sign*.48,2.2,.12,1.13,sign*.5);
      for(const ax of [x-.49,x+.49]) {
        box(cream,ax,top+.25,.54,.51,.43,.43);
        box(shade('roof',ink),ax,top+.49,.54,.6,.065,.54);
        windowFrame(ax,top+.267,.76,.32,.28);
      }
      box(ink,x,ridge,0,2.2,.14,.14);
    }
    const cx=x+(i===2?-.52:.58);
    box(brick,cx,top+.49,-.38,.23,.91,.33);
    box('#642f31',cx,top+.934,-.38,.27,.095,.38);
    box('#ddd3bb',cx,top+.99,-.38,.29,.066,.4);
    for (const sx of [-.07,.07]) add('pole',brick,cx,top+1.08,-.38+sx,.103,.15,.103);
    // Wide contrasting lintel, decorative panel and brass knob.
    box(cream,door,y+.513,front+.045,.56,1.034,.119);
    box(trim,door,y+.447,front+.111,.424,.88,.061);
    box('#27445b',door,y+.94,front+.111,.424,.088,.061);
    box(ink,door,y+.647,front+.149,.31,.346,.024);
    box(shade('glint','#7ec5c7'),door,y+.647,front+.166,.263,.293,.016);
    box(cream,door,y+.644,front+.18,.268,.026,.022);
    box(cream,door,y+.644,front+.18,.024,.29,.022);
    for(const side of [-1,1]) box(trim,door+.091*side,y+.25,front+.152,.147,.319,.036);
    add('ball','#ffcf50',door+.147,y+.421,front+.21,.078,.082,.077);
    box(cream,door,y+1.065,front+.112,.68,.081,.238);
    for(const ax of i===2?[-.644,0,.644]:[-.532,.532])
      windowFrame(x+ax,y+h-.66,front+.03,i===2?.362:.45,.65);
    // Bay windows with a projecting plinth.
    const depth = i===1||i===4 ? .06 : .25;
    box([i,.9],bay,y+.506,front+depth/2,.92,1.03,depth+.012);
    box(roof,bay,y+1.043,front+depth/2,1.056,.077,depth+.241);
    for(const offset of [-.197,.197]) windowFrame(bay+offset,y+.607,front+depth,.316,.531);
    box('#6b4634',bay,y+.219,front+depth+.124,.968,.144,.151);
    box('#207346',bay,y+.307,front+depth+.16,.934,.057,.17);
    for(let j=0;j<8;j++) add('ball',j%2?'#ffc842':'#ff5e63',bay-.39+j*.111,y+.365+.029*(j%3),front+depth+.171,.098,.122,.102);
    for(let step=0;step<3;step++) box('#dad3bb',door,y-.052*step-.065,1.10+step*.121,.758,.139,.146);
    for(const side of [-1,1]) {
      const ax=door+side*.37;
      for(const z of [1.09,1.37]) box(ink,ax,y+.116-(z-1.09)*.4,z,.038,.384,.038);
      line(ink,[ax,y+.32,1.03],[ax,y+.195,1.43],.042);
    }
    if(!i) {
      // A neighbouring wall with real windows, visible from the harbour end.
      for(const yy of [.58,1.64]) for(const zz of [-.39,.365]) {
        box(cream,x-1.105,y+yy,zz,.116,.71,.476);
        box(shade('pane','#254a62'),x-1.17,y+yy,zz,.04,.595,.387);
        box(cream,x-1.195,y+yy,zz,.02,.03,.39);
        box(cream,x-1.195,y+yy,zz,.02,.594,.027);
      }
    }
  }
}

function neighbourhood({add,box,line}) {
  let seed=27;
  const next=()=>((seed=Math.imul(48271,seed)>>>0)/4294967296);
  function tree(x,y,z,size) {
    add('pole','#745335',x,y+size*.3,z,.113*size,size*.6,.113*size);
    for(let j=0;j<3;j++) {
      const d=size*(.59-.095*j);
      add('peak',shade('tree',['#235346','#287257','#4d9466'][j]),x,y+size*(.4+.17*j),z,d,size*.59,d);
    }
  }
  function lamp(x) {
    const y=floor(x), z=1.8;
    add('pole',ink,x,y+.79,z,.071,1.65,.071);
    add('pole',ink,x,y+.218,z,.145,.458,.145);
    box(ink,x,y+1.594,z,.278,.064,.278);
    box(shade('lamp','#ffdf8e'),x,y+1.74,z,.218,.27,.218);
    add('peak',ink,x,y+1.975,z,.49,.243,.49);
    for(const dx of [-.099,.099]) for (const dz of [-.099,.099])
      box(ink,x+dx,y+1.724,z+dz,.023,.29,.023);
  }
  // One continuous grade, even underneath the steps and crosswalk.
  const grade=Math.atan(slope);
  box('#8ca862',0,-.48,1,50,.82,7,0,0,grade);
  box(shade('street','#536675'),0,-.105,3.29,48,.19,2.86,0,0,grade);
  for(const z of [1.375,5.23]) {
    box(shade('walk','#d6c6ac'),0,-.048,z,48,.11,1.064,0,0,grade);
    for(let k=-18;k<=18;k++) box('#938888',k,floor(k)+.01,z,.018,.015,.986,0,0,grade);
    box(cream,0,.017,z===5.23?4.71:1.903,48,.066,.112,0,0,grade);
  }
  for(let k=-10;k<=10;k++) box('#eec16a',k*1.69,floor(k*1.69),3.3,.804,.018,.077,0,0,grade);
  for (let j=0;j<8;j++) box(cream,-6.47,floor(-6.47),2.123+j*.327,.927,.02,.176,0,0,grade);
  for(const side of [-1,1]){
    const x=side*5.858;
    lamp(x);
    tree(x*1.064,floor(x),-.87,2.33);
    tree(x*1.48,floor(x*1.48),-1.57,3.66);
    for(let j=0;j<5;j++) {
      const xx=side*(7.27+j*1.954);
      box(colours[(j+1)%5],xx,floor(xx)+.812,-.12,1.878,1.73,1.737);
      box(shade('roof',ink),xx,floor(xx)+1.681,-.12,1.957,.124,1.846);
      for(const offset of [-.452,.452]) windowFrameSmall(xx+offset,floor(xx)+1.016,.791);
    }
    // Pennants run across each side lane rather than obscuring a paint cue.
    const z=.781;
    box(ink,x*1.63,floor(x)+1.445,z,.067,3.014,.067);
    for(let j=0;j<11;j++) {
      const p=k=>[x+side*k*.34,floor(x)+2.54-.5*Math.sin(Math.PI*k/11),z];
      const [xx,yy]=p(j+.5);
      line(ink,p(j),p(j+1),.027);
      add('peak',[cream,brick,'#f4be28','#03a4ae'][j%4],xx,yy-.15,z,.288,.314,.085,0,0,Math.PI);
    }
    box(ink,x,floor(x)+1.322,z,.043,2.66,.043);
  }
  function windowFrameSmall(x,y,z) {
    box(cream,x,y,z,.513,.836,.118);
    box(shade('pane','#335979'),x,y,z+.041,.401,.703,.093);
    box(cream,x,y,z+.097,.43,.056,.02);
  }
  // The seaward side of the road has a wooden rail and a rocky bank.
  box('#64754e',0,-.382,5.492,48,.704,1.74,0,0,grade);
  box('#735541',0,-1.72,6.074,48,3.071,.5,0,0,grade);
  for(let i=-17;i<=17;i++) {
    const x=i*1.194,y=floor(x);
    box(ink,x,y+.295,5.566,.106,.69,.106);
    box(cream,x,y+.639,5.566,.123,.082,.123);
    for(let k=0;k<2;k++){
      const r=1+next()*1.65;
      add('rock',['#607179','#718084','#8b9283'][i*i%3],x,y-1.283-k*1.029,6.4+k*.52,r,r*1.36,r,.213,i*.713,.29);
    }
    if(i%3===1||i%3===-2)tree(x,y-2.291,7.5,1.764+next()*1.959);
    for(let j=0;j<4;j++)add('ball',['#4e824e','#78a04f','#87a845','#2c795b'][j],x+next()*.5,y-.045,5.898+next()*.33,.562,.461,.528);
  }
  for(const y of [.26,.522]) box(ink,0,y,5.566,44,.064,.067,0,0,grade);
  for(let i=0;i<5;i++) {
    const x=3.3-i*2.9;
    box('#b1875d',x,-2.56,9.94,2.868,.196,2.527);
    for(let n=0;n<5;n++){
      const xx=x+n*.556-1.11;
      box('#644737',xx,-2.447,10.05,.029,.034,2.338);
      if(n===0||n===4){
        add('pole','#694835',xx,-2.728,10.994,.147,1.451,.147);
        add('pole',cream,xx,-1.998,10.994,.154,.193,.154);
      }
    }
  }
  // A seaside village on the opposite shore.
  for(let k=-18;k<=20;k++) {
    const x=k*1.32;
    const y=next();
    add('rock',shade('hill','#64868a'),x,-2.972,-24,6,5+y*6,8,.1,k,.41);
    if(k%2===0)tree(x,-2.464,-18,1.642+next()*2.358);
    add('rock','#627871',x,-3.392,-16.412,2.276,.738,2.16);
    if(y>.84) {
      tree(x,-3.04,-16.78,2.57);
      continue;
    }
    box(colours[(k+21)%5],x,-2.531+y*.263,-16.913,1.263,1.3,1.136);
    for(const side of [-1,1]) {
      box(shade('roof',ink),x,-1.819+y*.263,-16.913+side*.33,1.31,.14,.813,side*.41);
    }
    for(const s of [-.31,.31])box(shade('lamp',cream),x+s,-2.396+y*.263,-16.24,.226,.372,.04);
  }
  // Harbour, flecks of reflected light and a red-and-white shore light.
  box(shade('sea','#198b9c'),0,-3.497,0,100,.369,69);
  for(let j=0; j<550; j++) {
    const x=next()*52-24,z=next()*34-16;
    const fleck = j%3 ? shade('wave','#329aae') : shade('sparkle','#79c1c1');
    box(fleck,x,-3.301,z,.16+next()*.789,.02,.035+next()*.087,0,.18);
  }
  const lx=.68, lz=-13.52;
  add('rock','#777574',lx,-3.609,lz,3.565,2.71,2.46);
  for (let i=0;i<5;i++) {
    const d=.866-i*.08;
    add('pole',i%2?brick:cream,lx,-2.194+i*.536,lz,d,.549,d);
  }
  add('pole',ink,lx,.307,lz,.985,.183,.985);
  add('pole',shade('lamp','#ffdd74'),lx,.655,lz,.562,.508,.562);
  add('peak',brick,lx,1.046,lz,.968,.429,.968);
  add('pole',ink,lx,1.448,lz,.043,.739,.043);
  box(brick,lx+.274,1.57,lz,.514,.285,.053);
}

function fishingBoat({add,box,line,finish}) {
  for (const [color,y,h,d,tip] of [['#a2332f',.067,.17,.84,.4],['#155689',.252,.247,.879,.508],[cream,.412,.091,.922,.533]]) {
    box(color,-.246,y,0,1.998,h,d);
    add('bow',color,.753+tip/2,y,0,tip,h,d);
  }
  for (const z of [-.268,0,.268]) box(cream,-.2,.834,z,.04,.218,.035);
  for (const x of [-1.123,-.884,-.636,-.397]) {
    add('pole',ink,x,.55,.387,.023,.186,.023);
    add('pole',ink,x,.55,-.387,.023,.186,.023);
  }
  for (const z of [-.387,.387]) box(cream,-.76,.651,z,.775,.031,.024);
  box('#f74c24',.23,1.084,0,.325,.113,.257);
  box(cream,.278,.609,0,.945,.44,.675);
  box('#1d435f',.278,.812,0,.876,.202,.697);
  box(cream,.278,.961,0,1.033,.117,.814);
  box(ink,.278,1.04,0,1.051,.057,.811);
  for(const x of [-.117,.168,.455,.688]) box(cream,x,.845,.35,.043,.233,.033);
  add('pole',ink,0,1.42,0,.062,1.13,.062);
  line(ink,[0,1.783,0],[-.889,1.005,0],.043);
  line(ink,[-.89,1.02,0],[-.89,.432,0],.043);
  box('#dd4938',-.184,1.887,0,.367,.2,.028);
  for(const x of [-1,-.631,-.239,.463,.922]) add('ball','#ff8e3c',x,.347,.443,.18,.21,.15);
  for(let i=0;i<16;i++) {
    const x=-i*.262;
    box('#d4eee5',x-1.34,.032,(.15+.068*i)*(i%2?1:-1),.133+.084*(i%4),.021,.087);
  }
  return finish(false);
}

export function miniature(canvas, lost) {
  const renderer = new T.WebGLRenderer({ antialias:true, powerPreference:'low-power' });
  const surface=renderer.domElement;
  surface.setAttribute('aria-hidden','true');
  surface.className='jb-model';
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.setClearColor('#ffead1');
  const scene=new T.Scene();
  const camera=new T.OrthographicCamera(-1,1,1,-1,.2,142);
  const sky=new T.HemisphereLight('#fff7e5','#d2dbff',1.79);
  const sun=new T.DirectionalLight('#fff3d9',2.09);
  sun.position.set(6,12,10);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-10,right:10,top:9,bottom:-9,near:1,far:30});
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.028;
  sun.shadow.bias=-.00028;
  sun.shadow.radius=2;
  scene.add(sky,sun);
  scene.fog=new T.Fog('#fae9d9',45,72);

  const kit=workshop(scene);
  houses(kit);
  neighbourhood(kit);
  const city=kit.finish();
  const trawler=fishingBoat(kit);
  const color=new T.Color(), attribute=city.geometry.attributes.color;
  attribute.setUsage(T.DynamicDrawUsage);
  const previous=[], locked=[], startTimes=[];
  let layout, boxes, redraw=true, settle=false, lastFrame=-Infinity;
  let mix, grain;
  function setLook(look, tools, palette) {
    if (!mix && !look) return;
    mix = look ? {look,tools} : null;
    grain = null;
    const night = look?.time === 'night', dusk = look?.time === 'dusk';
    const paper = look?.style === 'paper', pixel = look?.style === 'pixel';
    const snow = look?.weather === 'snow';
    // This angle looks down at the harbour. Reflect the sky in the water
    // and the distant fog, and light each pane in the actual street model.
    const [skyTone,horizon,,sunlight,deep,sea,far,hill,outline,,,gold] = palette || [];
    const pigment = {
      hill:far, sea:deep, wave:sea, sparkle:sunlight, street:night || dusk ? outline : null,
      tree:snow ? '#d5eeee' : hill, walk:snow ? '#e9f5fc' : null,
      roof:snow ? '#f6fcff' : outline, pane:night || dusk ? gold : deep,
      glint:night || dusk ? '#ffed95' : sea, lamp:sunlight
    };
    const normals = city.geometry.attributes.normal;
    for (const {start,count,role,base} of kit.surfaces) {
      color.set(pigment[role] || base);
      if (night || dusk) {
        if (role === 'pane' || role === 'glint' || role === 'lamp') color.multiplyScalar(night ? 3 : 1.5);
      }
      for (let n=start;n<start+count;n++) {
        // Bright folded edges and a darker reverse face on the paper roofs.
        const light = paper && role === 'roof' ? (normals.getY(n)>.5 ? 1.7 : .5) : 1;
        attribute.setXYZ(n,color.r*light,color.g*light,color.b*light);
      }
    }
    attribute.needsUpdate=true;
    renderer.setClearColor(skyTone || '#ffead1');
    scene.fog.color.set(horizon || '#fae9d9');
    scene.fog.far=night ? 84 : snow ? 67 : 72;
    sky.color.set(night ? '#a7c2ff' : dusk ? '#ffcdac' : '#fff7e5');
    sky.groundColor.set(night ? '#99a1e3' : dusk ? '#cfaff1' : '#d2dbff');
    sky.intensity=night ? 1.43 : paper ? 2.2 : 1.79;
    sun.color.set(night ? '#c8e3ff' : dusk ? '#ffbe7c' : '#fff3d9');
    sun.intensity=night ? 1.46 : paper ? 1.64 : 2.09;
    sun.position.set(dusk ? -9 : 6,dusk ? 6 : 12,10);
    sun.shadow.radius=paper || pixel ? .5 : 2;
    renderer.shadowMap.needsUpdate=true;
    surface.style.imageRendering=pixel ? 'pixelated' : '';
    redraw=true;
  }

  function printLayer(w,h) {
    if (!grain || grain.width!==w || grain.height!==h) {
      const {look,tools} = mix;
      grain=document.createElement('canvas');
      grain.width=w;
      grain.height=h;
      tools.createStudio().draw(grain.getContext('2d'),w,h,look,c=>{
        tools.paintSky(c,w,h,look.weather,look.style==='pixel');
      });
    }
    canvas.getContext('2d').drawImage(grain,0,0);
  }
  function tint(i,hex,house,t,reduced) {
    // A fresh coat sweeps up the clapboards. A view switch, miss or new row
    // should show the current paint immediately, without replaying the effect.
    const justLocked = locked[i] === false && house.locked;
    locked[i] = house.locked;
    if (!house.locked || reduced) startTimes[i] = null;
    else if (justLocked) startTimes[i] = t;
    const painted = startTimes[i] == null ? 30 : Math.min(30,Math.floor((t-startTimes[i])*126));
    if(previous[i]===hex && painted===30 && startTimes[i]==null) return;
    if (painted===30) startTimes[i]=null;
    previous[i]=hex;
    for(const {start,count,light,course} of kit.paints[i]) {
      if (course>=painted) continue;
      color.set(hex).multiplyScalar(light);
      for(let n=start;n<start+count;n++) attribute.setXYZ(n,color.r,color.g,color.b);
    }
    attribute.needsUpdate=true;
    redraw=true;
  }

  function frame(w,h,playing,{top,bottom,card,side}) {
    const sideCard = !playing && side;
    const availableWidth = sideCard ? Math.max(w*.48,w-side-16) : w;
    // Reserve the prompt, road timer and paint shelf before framing the row.
    const prompt = h > 410 ? (w>520 ? 109 : 92) : h>340 || w<530 ? 78 : 0;
    const topBound = playing ? Math.max(top+8,prompt) : top;
    const botBound = playing ? h-bottom-14 : sideCard ? h-12 : Math.max(h*.4,h-card);
    const band=Math.max(81,botBound-topBound), isShallow=band<222;
    const yaw=isShallow ? .26 : .37, pitch=isShallow ? .35 : .51;
    const sz = Math.min(availableWidth/12.87, Math.max(21.12, (band-(playing?33:0))/(isShallow?4.87:5.72)));
    const aimY = topBound+band*.563+(playing?8:0);
    const aimX = availableWidth*.5;
    const aspect = w/h;
    camera.left=-w/(2*sz); camera.right=-camera.left;
    camera.top=camera.right/aspect; camera.bottom=-camera.top;
    camera.position.set(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(40);
    camera.lookAt(0,0,0);
    const shift = new T.Vector3((w*.5-aimX)/sz,(aimY-h*.5)/sz,0).applyQuaternion(camera.quaternion);
    camera.position.add(shift).add(new T.Vector3(0,1.39,0));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const houseWidth=width*sz*Math.cos(yaw);
    const markers=[];
    for(let i=0;i<5;i++){
      const x=position(i);
      const projected=new T.Vector3(x,floor(x),front).project(camera);
      const px=(projected.x+1)*w/2;
      const py=(1-projected.y)*h/2;
      const roof=py-3.63*sz;
      const scale=Math.max(.8,Math.min(1.34,houseWidth/80));
      const radius=scale*29+3;
      const markerY=Math.max(topBound+radius,roof-radius*.51);
      markers.push({index:i, x:px-houseWidth/2, y:roof, w:houseWidth, h:py-roof+Math.min(20,sz*.45),
        chipX:px,chipY:markerY,top:markerY-radius,scale,ground:py});
    }
    return markers;
  }
  function draw(w,h,state,t,insets,palette,reduced) {
    const playing=state.phase==='play';
    const dpr=mix?.look.style==='pixel' ? Math.min(.6,480/Math.max(w,h)) :
      Math.min(devicePixelRatio,1.65,Math.sqrt(1800000/(w*h)));
    const key=[w,h,dpr,playing,insets.side,insets.top,insets.bottom,insets.card].join('/');
    if(key!==layout) {
      layout=key;
      boxes=frame(w,h,playing,insets);
      renderer.setPixelRatio(dpr);
      renderer.setSize(w,h,false);
      redraw=true;
    }
    palette.forEach((hex,i)=>tint(i,hex,state.houses[i],t,reduced || state.paused));
    if (redraw || settle || (!reduced && !state.paused && t-lastFrame>=1/18)) {
      trawler.position.set((t*.38+16.9)%34-13,-3.306+.025*Math.sin(t*1.75),-11.91);
      trawler.rotation.x=Math.sin(t*1.67)*.023;
      renderer.render(scene,camera);
      // A shadow-map upload can leave the old siding buffer in the first
      // colour pass. Give a stationary camera a second pass as well.
      settle=redraw && (reduced || state.paused);
      redraw=false;
      lastFrame=t;
    }
    if (mix && w>0 && h>0) printLayer(w,h);
    return boxes;
  }
  surface.addEventListener('webglcontextlost', lost);
  function dispose(){
    surface.removeEventListener('webglcontextlost', lost);
    surface.remove();
    scene.traverse(object=>{
      if(object.isMesh) object.geometry.dispose();
    });
    city.material.dispose();
    sun.shadow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  }
  canvas.before(surface);
  return {draw,dispose,setLook};
}
