// A continuous map of the same drive as landscape.js. The scenery belongs to
// the road, not the clock, so the car, verge and pickups slow down together.
import {trailColours,flurries} from './trail-art.js';
import {clamp, legAt, TRACK} from './arcade-engine.js';

const {sin,cos,PI}=Math;
const ochre='#ffbf3c',cream='#fff6cb',ink='#132f36';
const hash=i=>((Math.imul(i^0x1e55,0x779b59ad)>>>0)%99991)/99991;
const cards=[];
let ctx, map, theme, spriteKey;

// One pickup travels from its spawn to the car in this many engine units.
const span=3.5*55/.32;
export function chart(w,h,z){
  const top=w<700?(h<370?40:65):28;
  const carY=Math.min(.77*h,h-54-Math.min(w*.07,h*.12));
  const depth=carY-top;
  const width=Math.min(w*.288,depth*.54+30);
  const amplitude=Math.min(depth*.134,w*.082);
  const offset=z/span+carY/depth;
  const mile=y=>offset-y/depth;
  const centre=y=>{
    const p=mile(y);
    return .447*w-width*.125+amplitude*(.75*sin(p*4.05-.48)+.25*sin(p*6.7+1.3));
  };
  // The three paths exist entirely within the right-hand lane.
  const x=(track,y)=>centre(y)+width*(.5+track*.548);
  return {w,h,carY,width,depth,mile,centre,x,
    y:progress=>top+progress*depth,
    turn:y=>Math.atan((centre(y-2)-centre(y+2))*.25),
    track:(fx,fy)=>(fx*w-x(0,fy*h))/(width*.548)};
}
export function trackAt(fx,fy){return map.track(fx,fy);}
export function postcardAt(x,y){
  let nearest=null,distance=Infinity;
  for(const card of cards){
    const d=Math.hypot(x-card.x,y-card.y);
    if(d<distance && d<=card.radius){nearest=card.track;distance=d;}
  }
  return nearest;
}

function poly(fill,xy){
  ctx.fillStyle=fill;
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);
  ctx.closePath();ctx.fill();
}
function line(colour,width,xy){
  ctx.strokeStyle=colour;ctx.lineWidth=width;
  ctx.beginPath();ctx.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)ctx.lineTo(xy[i],xy[i+1]);
  ctx.stroke();
}
function oval(colour,x,y,r,ry=r){
  ctx.fillStyle=colour;ctx.beginPath();ctx.ellipse(x,y,r,ry,0,0,2*PI);ctx.fill();
}
function box(colour,x,y,w,h,r=0){
  ctx.fillStyle=colour;
  if(!r){ctx.fillRect(x,y,w,h);return;}
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
}
function local(x,y,size,angle=0){
  ctx.save();ctx.translate(x,y);ctx.scale(size,size);ctx.rotate(angle);
}

// Cache the little map illustrations once instead of re-building hundreds of
// tree crowns and roof tiles per frame. All positions are in CSS pixels.
const sprites=new Map();
// Fit the source texture to its painted area. This matters when drawing
// hundreds of sprites on phones and in software-rendered browsers.
const bounds=new Map([
  [spruce,[-22,-57,64,86]], [hardwood,[-28,-53,69,70]],
  [cliff,[-26,-24,56,46]], [cottage,[-33,-37,84,62]],
  [lighthouse,[-23,-78,79,114]], [wharf,[-23,-33,102,57]],
  [fishingBoat,[-54,-47,96,67]], [sailboat,[-46,-49,90,65]],
  [wagon,[-26,-39,52,88]], [token,[-30,-24,63,52]],
  [hazard,[-35,-24,71,48]]
]);
function stamp(draw,x,y,size,kind=0){
  if(x<-76*size||x>map.w+76*size||y<-76*size||y>map.h+76*size)return;
  let variations=sprites.get(draw);
  if(!variations){variations=[];sprites.set(draw,variations);}
  const [left,top,w,h]=bounds.get(draw);
  if(!variations[kind]){
    const sheet=document.createElement('canvas');
    const density=(draw===wagon||draw===token||draw===hazard)?2.5:1.5;
    sheet.width=Math.ceil(w*density);sheet.height=Math.ceil(h*density);
    const main=ctx;
    ctx=sheet.getContext('2d');ctx.scale(sheet.width/w,sheet.height/h);ctx.translate(-left,-top);
    draw(kind);
    ctx=main;
    if(theme?.paper){
      // Make a die-cut border from the actual silhouette once per sprite.
      const cut=document.createElement('canvas');
      cut.width=sheet.width;cut.height=sheet.height;
      const b=cut.getContext('2d');
      for(const [dx,dy] of [[-2,0],[0,-2],[2,0],[0,2]])b.drawImage(sheet,dx,dy);
      b.globalCompositeOperation='source-in';
      b.fillStyle='#fff4d2';b.fillRect(0,0,cut.width,cut.height);
      b.globalCompositeOperation='source-over';
      b.drawImage(sheet,0,0);
      variations[kind]=cut;
    }else variations[kind]=sheet;
  }
  ctx.drawImage(variations[kind],x+left*size,y+top*size,w*size,h*size);
}

function spruce(kind){
  const [leaf,sun,highlight]=theme?.night?['#0d1c38',theme.forest,'#347286']:
    theme?.dusk?['#392443',theme.forest,'#d75a45']:
    theme?.pixel?['#081e40','#047566','#37bb69']:[
    ['#104744','#287161','#5d9266'],['#153f42','#225e53','#438970'],
    ['#28583b','#468145','#89ac50'],['#143f38','#2e6251','#549458']
  ][kind];
  poly('#1e392e55',[-13,-8,8,-14,40,27,16,21]);
  box('#64472f',-3,-17,6,20);
  for(let i=0;i<3;i++){
    local(0,-4-12*i,1-i*.19);
    poly(leaf,[0,-38,8,-23,6,-22,20,-4,15,-4,20,0,5,-3,2,0,-15,0,-12,-4,-20,-4,-12,-14,-14,-14]);
    poly(sun,[0,-37,0,-13,-4,-9,-1,-4,-15,0,-12,-4,-20,-4,-12,-14,-14,-14]);
    poly(highlight,[0,-37,-2,-20,-9,-10,-5,-13,-15,-9]);
    if(theme?.snow)poly(theme.frost,[0,-38,-9,-19,-4,-22,-13,-10,-2,-15,3,-12,6,-17,14,-10,5,-22,9,-19]);
    ctx.restore();
  }
}
function hardwood(kind){
  const [dark,mid,light]=theme?.night?['#1b1f47','#564275','#936677']:[
    ['#47733b','#7f9e3d','#abc754'],['#ad572c','#ed942d','#ffd65c'],
    ['#a1452f','#d86235','#ff9850'],['#7a5434','#cf7331','#ffab38']
  ][kind];
  oval('#253a3352',13,3,25,11);
  box('#795132',-3,-29,6,31);
  for(const [x,y,r] of [[0,-20,21],[14,-18,13],[-12,-14,13],[0,-31,16],[-14,-28,11]]){
    oval(dark,x+2,y+2,r);oval(mid,x-2,y-3,r*.95);
  }
  oval(light,-13,-30,11);oval(light,-3,-39,8);oval(light,-18,-17,6);
  if(theme?.snow)for(const [x,y] of [[-13,-32],[-2,-42],[11,-27]])oval(theme.frost,x,y,10,7);
}
function cliff(kind){
  const [base,top,lit]=theme?.night?['#172438',theme.clay,'#456586']:[
    ['#614b40','#aa7660','#d59b75'],['#494744','#886956','#c5926f'],
    ['#774837','#ad6044','#dc9163'],['#40474a','#707475','#9c9e8a']
  ][kind];
  poly(base,[-24,5,-14,-17,4,-22,20,-13,28,3,17,19,-11,19]);
  poly(top,[-23,5,-14,-17,4,-22,20,-13,12,0,-9,11]);
  poly(theme?.snow?theme.frost:lit,[-23,5,-14,-17,4,-22,-4,-11]);
  poly('#ffffff20',[-9,11,12,0,17,19,-11,19]);
}
function cottage(kind){
  const roof=['#c34832','#4b7e85','#e39933','#344b56'][kind];
  poly('#253e3255',[-29,6,-21,-22,22,-17,49,18,9,23]);
  box(theme?.night?'#69899d':'#f4e8c5',-26,-14,52,24);
  box(theme?.night?'#486181':'#abcec1',-26,5,52,5);
  box('#2e4a4d',-6,-5,11,15);
  for(const x of [-20,11]){
    box(theme?.lit?'#ffbe46':'#31535b',x,-5,9,8);
    line(cream,1,[x+4,-5,x+4,3]);
  }
  poly(roof,[-31,-8,-20,-28,21,-28,32,-8]);
  poly(theme?.snow?theme.frost:'#ffc98470',[-31,-8,-20,-28,21,-28,26,-20,-24,-20]);
  line('#613f34',2,[-31,-8,32,-8]);line('#ffd3a5',2,[-20,-28,21,-28]);
  box('#93614f',10,-34,7,11);box(cream,9,-35,9,3);
}
function lighthouse(){
  poly('#203d404d',[-14,8,14,0,54,25,50,33]);
  oval('#b6aa8d',0,2,21,8);
  poly(cream,[-16,2,-9,-46,9,-46,16,2]);
  poly('#d44831',[-14,-10,-12,-24,12,-24,14,-10]);
  poly('#18394b38',[4,2,4,-45,10,-45,16,2]);
  box(ink,-4,-7,8,10,2);box(ink,-2,-35,5,7);
  box(ink,-14,-60,28,6,2);box(ink,-10,-56,20,14);
  box('#ffd959',-7,-55,14,8);box('#fffcd1',-5,-55,5,8);
  box(ink,-15,-46,30,4,1);box(ink,-1,-75,2,9);
  poly('#d34632',[-15,-60,0,-71,15,-60]);
  poly('#ff8051',[-15,-60,0,-71,-4,-60]);
  oval('#ffcf67',0,-73,2);
}
function wharf(){
  // The fishing stage has a plank landing stretched over the surf.
  box('#11344965',-14,4,90,17);
  for(const x of [-10,18,43,68])box(ink,x,1,4,15);
  box('#684937',-17,-3,92,16);
  for(let x=-16;x<72;x+=6){
    box('#b98956',x,-1,5,10);
    box('#fae5b2',x,-1,5,2);
  }
  for(const x of [-10,18,43,68]){
    box('#583925',x,-5,4,7);
    box(cream,x,-5,4,2);
  }
  box('#b8442a',-20,-18,40,23);
  for(let x=-17;x<19;x+=4)box('#6a332859',x,-18,1.2,22);
  box('#fff1be',-10,-12,18,17);
  box(ink,-8,-10,14,15);
  poly('#375750',[-25,-15,-16,-30,14,-30,23,-15]);
  line(cream,1.5,[-25,-15,23,-15]);
  line('#b8d7c6',1.5,[-16,-30,14,-30]);
  for(const x of [-17,13])box(cream,x,-10,4,6);
}
function fishingBoat(){
  oval('#0d2c4f61',6,10,35,7);
  line(cream,2,[-37,7,15,7,24,3]);
  line('#ddfff8aa',1.5,[-51,10,1,10]);
  poly('#a63329',[-32,-9,34,-11,21,5,-21,5]);
  poly('#faf2ce',[-32,-10,34,-12,30,-5,-28,-4]);
  box('#faf2cf',-7,-24,25,15);
  for(const x of [-4,7])box(ink,x,-22,8,7);
  box('#d14930',-9,-27,29,3);
  box(ink,-5,-45,2,18);
  poly('#eb674a',[-4,-44,-17,-40,-4,-37]);
  for(const x of [-25,-17])box('#d89a42',x,-16,7,6);
  oval(ink,1,-7,4);oval('#ddbd87',1,-7,2);
}
function sailboat(){
  oval('#013d5355',7,6,35,7);
  poly('#232f39',[-30,-5,33,-5,18,4,-20,4]);
  line(cream,3,[-29,-5,33,-5]);line(ink,2,[-2,-7,-2,-47]);
  poly('#fffbe8',[-4,-43,-5,-9,-28,-9]);
  poly('#f25d41',[0,-39,23,-9,0,-9]);
  poly('#ffd271',[0,-39,13,-22,0,-22]);
  line('#effffb',2,[-43,5,20,5]);
}

function wagon(brake){
  box('#0c1c2390',-14,-31,37,72,9);
  for(const x of [-21,15])for(const y of [-24,15])box('#16272e',x,y,6,13,2);
  box('#172e33',-19,-36,38,73,8);
  box('#ce3822',-18,-35,36,70,7);
  box('#ff6843',-17,-34,34,66,6);
  box('#e0452e',-14,-33,28,65,4);
  box('#ffdba1',-14,-32,28,2);
  for(const x of [-15,7]){
    box('#fff6c3',x,-34,8,4,1);
    box(brake?'#ff3415':'#a82819',x,30,8,5,1);
    if(brake)oval('#ff7d4644',x+4,34,10);
  }
  box('#294755',-15,-20,30,46,6);
  poly('#749b9a',[-13,-15,-11,-18,10,-18,14,-16,11,-10,-11,-10]);
  poly('#c4e1cd',[-7,-18,2,-18,-5,-10,-12,-10]);
  box('#fb5835',-12,-9,24,27,3);
  box('#ff7846',-10,-9,17,25,2);
  box('#9fc0b4',-11,20,22,4,2);
  // A little Canadian flag painted across the roof.
  box('#fff6df',-8,-4,16,17);
  poly('#ce3621',[0,-3,2,2,4,1,4,4,7,3,5,6,6,7,1,9,0,12,-1,9,-6,7,-5,6,-7,3,-4,4,-4,1,-2,2]);
  for(const x of [-23,17])box('#fa8051',x,-11,6,4,1);
  box(cream,-6,31,12,3,1);
}
function token(kind){
  oval('#38250061',2,6,28,19);
  box('#8b5316',-27,-19,54,41,5);
  box('#ffcd38',-27,-21,54,40,5);
  box('#fff5a4',-24,-18,48,32,2);
  box(kind===3?'#f4a778':'#8cdeea',-21,-15,42,27);
  oval('#fff3a4',10,-7,6);
  poly('#205454',[-21,4,-10,-10,4,5,21,-1,21,12,-21,12]);
  poly('#fffbdd',[-15,-4,-10,-10,-5,-5,-9,-6,-11,-4]);
  poly('#539853',[-21,8,6,-4,21,3,21,12,-21,12]);
  box('#308494',-21,7,42,5);
  line('#c6eee3',1,[-6,9,9,9]);
}
function hazard(){
  oval('#27191a80',2,8,31,13);
  poly(cream,[-32,12,-25,-11,-5,-22,14,-20,29,-8,33,13]);
  poly('#55342c',[-29,10,-23,-9,-4,-20,13,-18,26,-7,30,10]);
  poly('#af5a38',[-27,9,-23,-9,-4,-19,6,-11,-5,9]);
  poly('#da8752',[-24,-7,-5,-20,14,-17,5,-10]);
  poly('#823e2a',[6,-11,15,-17,25,-7,20,7]);
  line('#ff8245',4,[-26,15,29,15]);
}

const palettes=[
  // Forest, meadow, deep water, shallows, cliff, foam
  ['#468863','#9ebc60','#135b79','#289eaa','#a47757','#d8f3dd'],
  ['#508361','#b8bb6f','#176b88','#34a0a6','#c6885b','#e3f3d8'],
  ['#576f47','#cc9e50','#17486a','#397d8e','#ad6a48','#fff1c6'],
  ['#5a5241','#ba8044','#444567','#926f84','#905d4d','#ffdfa7']
];

function ribbon(samples,edge,colour){
  ctx.beginPath();ctx.moveTo(0,0);
  for(const s of samples)ctx.lineTo(edge(s),s.y);
  ctx.lineTo(0,map.h+1);ctx.closePath();
  ctx.fillStyle=colour;ctx.fill();
}
function path(samples,edge,colour,width){
  ctx.beginPath();
  for(let i=0;i<samples.length;i++){
    const s=samples[i];
    if(i===0)ctx.moveTo(edge(s),s.y);
    else ctx.lineTo(edge(s),s.y);
  }
  ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke();
}

// Place objects at fixed distances down the map. A larger reveal around the
// edges keeps tall trees visible as they scroll off the bottom.
function scatter(period,draw,phase=0){
  const first=Math.ceil((map.mile(map.h+map.width)-phase)/period);
  const last=Math.floor((map.mile(-map.width)-phase)/period);
  for(let i=last;i>=first;i--){
    const m=i*period+phase;
    const y=(map.mile(0)-m)*map.depth;
    draw(i,map.centre(y),y,m);
  }
}
function inlet(m){
  return .248+.068*sin(m*12)+.038*sin(23*m+1)+.17*(.5+.5*cos((m-.48)*PI*2))**6;
}
function shore(y){
  return map.centre(y)+map.width*(1+inlet(map.mile(y)));
}

function countryside(leg,wind){
  const {w,h,width:u,depth,mile,centre}=map;
  const [forest,meadow,ocean,shallow,clay,foam]=theme
    ?[theme.forest,theme.meadow,theme.ocean,theme.shallow,theme.clay,theme.foam]:palettes[leg];
  const samples=[];
  for(let y=-9;y<h+10;y+=8){
    const m=mile(y);
    samples.push({y,m,c:centre(y),coast:shore(y),noise:.014*sin(120*m)+.012*cos(44*m)});
  }
  box(ocean,0,0,w,h);
  ribbon(samples,s=>s.coast+u*(.61+.1*cos(s.m*21)+s.noise),shallow+'57');
  ribbon(samples,s=>s.coast+u*(.37+.07*sin(s.m*22)+s.noise),shallow+'90');
  ribbon(samples,s=>s.coast+u*(.20+.03*cos(s.m*24)+s.noise),shallow);
  if(theme?.paper){
    // Hard edges on each successive depth of cut paper.
    for(const distance of [.61,.37,.20]){
      const edge=s=>s.coast+u*(distance+.065*Math.cos(s.m*21)+s.noise);
      path(samples,s=>edge(s)+2,'#101d3c55',5);
      path(samples,edge,'#fff4d29c',2.5);
    }
  }
  // Wavelets on the open Atlantic. A little bright wash around each inlet.
  scatter(.028,(n,c,y)=>{
    const edge=shore(y);
    for(let i=0;i<4;i++){
      const x=edge+hash(n*7+i+126)*(w-edge)+sin(wind+n)*u*.021;
      const dy=y+i*2;
      line(i===0?foam+'b0':foam+'59',u*.007,[x,dy,x+u*.06,dy-u*.003,x+u*.09,dy+u*.002]);
    }
  });
  // No sky overhead. Catch the starlight on the water instead.
  if(theme?.stars)scatter(.037,(n,c,y)=>{
    const edge=shore(y);
    const x=edge+(w-edge)*(.12+.82*hash(n));
    const r=Math.max(2.7,u*.026)*(1+.25*cos(wind+n));
    if(x<edge+2*r)return;
    local(x,y,r);
    poly('#fff6ba',[0,-1.5,.28,-.23,1.26,0,.28,.23,0,1.5,-.28,.23,-1.26,0,-.28,-.23]);
    ctx.restore();
  });
  path(samples,s=>s.coast+u*(.133+s.noise+.022*sin(s.m*14+wind)),foam+'b5',u*.01);
  ribbon(samples,s=>s.coast+u*(.09+s.noise+.018*sin(s.m*35+wind)),foam);
  ribbon(samples,s=>s.coast+u*(.05+s.noise),'#3e4b4e');
  ribbon(samples,s=>s.coast+u*(.02+s.noise),clay);
  ribbon(samples,s=>s.coast-u*.045,meadow);
  ribbon(samples,s=>s.c-u*(1.32+.07*sin(s.m*16)),forest);
  // Simple contour lines give the treeline depth on wide displays.
  for(let i=0;i<4;i++){
    path(samples,s=>s.c-u*(1.48+.17*i+.1*cos(s.m*11+i*.4)),cream+'29',1.5);
  }
  scatter(.043,(n,c,y)=>{
    const x=shore(y)-u*.036;
    stamp(cliff,x,y,u*(.0017+.0017*hash(n)),Math.abs(n)%3);
    if(hash(n-20)>.66){
      const a=x+u*(.19+.13*hash(n+43));
      oval(foam+'cf',a,y,u*.065,u*.04);
      stamp(cliff,a,y,u*.0019,3);
    }
  });
  // Alternate the offshore traffic with a small flock of gulls.
  scatter(.76,(n,c,y)=>{
    const room=w-shore(y);
    const x=w-room*(.23+.18*hash(n));
    if(room<u*.45)return;
    if(n%3!==2){
      stamp(n%3===0?fishingBoat:sailboat,x,y+4*sin(wind+n),u*.004);
    }else{
      for(let i=0;i<3;i++){
        local(x+u*(.07*i-.09+.07*cos(wind*.55)),y+u*.064*Math.sin(3+i*2),u*.003,0.28);
        const wing=-6+4*sin(wind*2+i);
        line('#10445e99',4,[-18,wing+4,-9,0,0,9,8,0,18,wing+4]);
        line('#fff8df',3,[-18,wing,-9,-3,0,5,8,-3,18,wing]);
        ctx.restore();
      }
    }
  });
  // Woodland runs behind the strip of small coastal settlements.
  scatter(.062,(n,c,y,m)=>{
    const start=c-u*(1.28+.39*(.5+.5*sin(m*6-1)));
    for(let i=0;i<9;i++){
      const a=n*10+i;
      const x=start-u*(i*.195+.15*hash(a+8));
      if(x<-u*.32)break;
      const warm=leg>=2&&hash(a-780)>.32;
      stamp(warm?hardwood:spruce,x,y+u*.08*hash(a-287),u*(.0039+hash(a+430)*.0029),
        warm?1+Math.abs(a)%3:Math.abs(a)%4);
    }
  });
  scatter(.217,(n,c,y,m)=>{
    const x=c-u*(1.3+.13*hash(n));
    if(.5+.5*sin(m*6-1)>.62){
      line(theme?.shoulder??'#dac185',u*.048,[x,y,x+u*.55,y]);
      stamp(cottage,x,y,u*.005,Math.abs(n)%4);
    }else if(n%2===0)stamp(spruce,x,y,u*.005,1);
  });
  // Bright houses, spruce and a lighthouse on the elevated headlands.
  scatter(.128,(n,c,y,m)=>{
    const room=inlet(m);
    const x=c+u*(1+room*.53);
    if(room>.27&&Math.abs(m-(Math.floor(m)+.48))>.17){
      if(leg===1||leg===3)stamp(cottage,x,y,u*.0032,Math.abs(n)%4);
      else stamp(spruce,x,y,u*.0039,2);
    }
  });
  scatter(2,(n,c,y,m)=>{
    const x=c+u*(1+inlet(m)*.49);
    const size=u*.0061;
    oval(theme?.shoulder??'#e2c78a',x,y,u*.133,u*.064);
    if(theme?.lit){
      const beam=ctx.createLinearGradient(x,0,x+u*1.45,0);
      beam.addColorStop(0,'#ffed9b91');beam.addColorStop(1,'#ffed9b00');
      const lamp=y-51*size, end=lamp+u*.46*sin(wind*.45);
      poly(beam,[x,lamp,x+u*1.45,end-u*.31,x+u*1.45,end+u*.31]);
    }
    stamp(lighthouse,x,y,size);
    const signal=ctx.createRadialGradient(x,y-51*size,0,x,y-51*size,24*size);
    signal.addColorStop(0,'#fff8c8');signal.addColorStop(1,'#ffc45f00');
    oval(signal,x,y-51*size,24*size);
  },.48);
  scatter(2,(n,c,y,m)=>{
    stamp(wharf,c+u*(1+inlet(m)*.60),y,.0055*u);
  },1.48);
  // Continuous paved shoulders and a painted double yellow centre line.
  // Fixed horizontal extents keep every marking tied to the same projection
  // as the car and cards. A wide stroked line would expand on sloping bends.
  const stripe=(offset,colour,lineWidth)=>{
    const left=offset*u-lineWidth*.5,right=offset*u+lineWidth*.5;
    ctx.beginPath();
    for(const {c,y} of samples)ctx.lineTo(c+left,y);
    for(let i=samples.length-1;i>=0;i--)ctx.lineTo(samples[i].c+right,samples[i].y);
    ctx.closePath();ctx.fillStyle=colour;ctx.fill();
  };
  stripe(0,'#6d5a3e8c',u*2.18);
  stripe(0,theme?.shoulder??'#d6be97',u*2.13);
  stripe(0,'#fff0bc',u*2.042);
  stripe(0,theme?.passing??'#364a50',u*2);
  stripe(.5,theme?.playing??'#4c5c61',u);
  for(const track of [-.68,-.32,.32,.68]){
    stripe(track,'#162b3021',.104*u);
    stripe(track,'#162b3010',.15*u);
  }
  stripe(-.013,ochre,Math.max(1.25,u*.011));
  stripe(.013,ochre,Math.max(1.25,u*.011));
  // Game paths are intentionally fainter than the real lane boundaries.
  scatter(.099,(n,c,y)=>{
    const end=y+.043*depth;
    for(const side of [-1,1]){
      const track=TRACK*side/2;
      line('#ecf1dd66',Math.max(1.5,u*.009),[map.x(track,y),y,map.x(track,end),end]);
    }
    if(n%2===0){
      local(c+u*1.041,y,u/200,map.turn(y));
      box('#465054',-3,-7,6,14,1);box(cream,-3,-8,6,11,1);box('#c54938',-3,-7,6,5);
      ctx.restore();
    }
  });
}

function traffic(state,input,reduced){
  const {carY,width:u,depth,w,h}=map;
  cards.length=0;
  const scale=Math.min(u*.0051,depth*.0031+.12);
  const carX=map.x(state.x,carY);
  const steer=reduced?0:clamp((input.target-state.x)*3,-1,1)*.19;
  const angle=map.turn(carY)+steer;
  if(theme?.lit){
    local(carX,carY,scale*1.08,angle);
    const lamps=ctx.createLinearGradient(0,-32,0,-145);
    lamps.addColorStop(0,theme.night?'#ffed9899':'#ffd28e77');
    lamps.addColorStop(1,'#ffe9ba00');
    for(const bulb of [-11,11])poly(lamps,[bulb-4,-32,bulb-31,-146,bulb+31,-146,bulb+4,-32]);
    ctx.restore();
  }
  for(const obj of state.objects){
    if(obj.taken)continue;
    const y=map.y(obj.y),x=map.x(obj.x,y);
    if(obj.kind==='photo'){
      // Visible from spawn. Never let the decorative halo change the hit area.
      cards.push({x,y,track:obj.x,radius:Math.max(20,scale*35)});
      const t=reduced?0:sin(state.elapsed*5+obj.id);
      oval('#ffe45b40',x,y,(38+t*3)*scale);
      oval('#ffde534d',x,y,31*scale);
      stamp(token,x,y,scale,legAt(state.elapsed));
      local(x+23*scale,y-15*scale,scale*(.8+t*.35));
      poly('#fffabe',[0,-10,2,-2,9,0,2,2,0,10,-2,2,-9,0,-2,-2]);
      ctx.restore();
    }else stamp(hazard,x,y,scale);
  }
  // Orient the car along the tangent. The centre of the roof is the same
  // contact point that the simulation tests on every track.
  local(carX,carY,1,angle);
  stamp(wagon,0,0,scale*1.08,Number(input.brake));
  ctx.restore();
  if(state.invulnerable>1){
    ctx.strokeStyle='#f79a47';ctx.lineWidth=5;
    ctx.strokeRect(2,2,w-4,h-4);
  }
}

export function drawDrive(c,w,h,state,input,reduced,look){
  ctx=c;
  map=chart(w,h,state.z);
  const leg=legAt(state.elapsed);
  theme=look&&trailColours(look,leg);
  // Keep only one set of sprites. A fresh print can return to native artwork.
  const next=look?[look.style,look.time,look.weather].join('/'):'native';
  if(next!==spriteKey){sprites.clear();spriteKey=next;}
  const elapsed=reduced?0:state.elapsed;
  countryside(leg,elapsed*1.6);
  if(theme?.snow)flurries(ctx,w,h,elapsed,theme.pixel);
  traffic(state,input,reduced);
}
