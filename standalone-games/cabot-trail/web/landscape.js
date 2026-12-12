import {legAt,clamp,TRACK} from './arcade-engine.js';
import {curveAt} from './engine.js';

let ctx,inputs;
const cards=[];
export function postcardAt(x,y) {
  // A distant postcard can appear near the centre of the screen on a bend.
  // Resolve a direct tap against the last painted frame before snapping.
  let bestDistance=Infinity,track=null;
  for(const card of cards){
    const d=Math.hypot(x-card.x,y-card.y);
    if(d<=card.radius && d<bestDistance){bestDistance=d;track=card.track;}
  }
  return track;
}
const ink='#173949', ivory='#fff4cb', red='#cf533b';
// Both collision tests and touch steering use this same right-hand carriageway.
const half=.355;
export const trackAt=fraction=>(fraction-.5)/half;
export function project(x,p,bend){
  const horizon=.5+bend*(1-Math.min(p,1))**2;
  return horizon+x*p*half;
}
function polygon(colour, points) { ctx.fillStyle = colour; ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); }
function line(x1, y1, x2, y2, colour, width = 1) { ctx.strokeStyle = colour; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
function rounded(x, y, w, h, r, colour) { ctx.fillStyle = colour; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }

function tree(x, y, s, type = 0) {
  if (s < .025) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = '#6d6550'; ctx.fillRect(-3, -47, 6, 47);
  if (type) {
    const c = type % 3 === 0 ? '#b78a51' : type % 3 === 1 ? '#c6a663' : '#587d57';
    ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, -51, 24, 0, Math.PI * 2); ctx.fill(); ctx.beginPath(); ctx.arc(-17, -39, 17, 0, Math.PI * 2); ctx.fill();
  } else {
    polygon('#375f4b',[[-22,-10],[0,-75],[22,-10]]); polygon('#426c53',[[-19,-27],[0,-85],[19,-27]]); polygon('#51795a',[[-14,-46],[0,-94],[14,-46]]);
  }
  ctx.restore();
}

function beacon(x,y,s){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  polygon('#526b65',[[-54,0],[-34,-9],[18,-10],[59,1]]);
  polygon(ivory,[[-15,-8],[-8,-62],[8,-62],[15,-8]]);
  polygon(red,[[-12,-27],[-10,-39],[10,-39],[12,-27]]);
  rounded(-4,-20,8,12,1,ink);
  rounded(-10,-75,20,14,2,ink);rounded(-7,-73,14,10,1,'#ffde6c');
  polygon(red,[[-14,-76],[0,-87],[14,-76]]);
  line(-14,-60,14,-60,ink,4);ctx.restore();
}
function house(x,y,s,colour){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  rounded(-17,-24,34,25,0,colour);
  polygon(ink,[[-22,-23],[-10,-36],[11,-36],[22,-23]]);
  rounded(-11,-17,8,7,0,ivory);rounded(3,-16,8,17,0,ink);
  ctx.restore();
}
function sail(x,y,s){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  polygon(ink,[[-25,-5],[22,-5],[12,2],[-16,2]]);
  polygon(ivory,[[-21,-9],[0,-46],[0,-9]]);
  polygon(red,[[4,-38],[4,-9],[18,-9]]);
  line(-27,5,26,5,'#d6edcd',2);ctx.restore();
}
function scenery(w,h,horizon,game){
  const leg=legAt(game.elapsed),last=leg===3;
  const sky=ctx.createLinearGradient(0,0,0,horizon);
  sky.addColorStop(0,['#63bcd4','#8ccddd','#89b9cd','#967398'][leg]);
  sky.addColorStop(1,['#f6f1c7','#fcf0d4','#ffdeb3','#ffb564'][leg]);
  ctx.fillStyle=sky;ctx.fillRect(0,0,w,h);
  const sway=curveAt(game.z)*w*.036;
  const unit=Math.min(w/710,h/500);
  const sunY=horizon*(last?.80:.55);
  ctx.fillStyle='#fff0ab';ctx.beginPath();ctx.arc(.72*w-sway,sunY,Math.max(18,unit*38),0,Math.PI*2);ctx.fill();
  for(let i=0;i<4;i++){
    const x=(w*(1.25+i*.33)-game.z*.009)%(w*1.25)-.1*w;
    const y=horizon*(.3+i*.13);rounded(x,y,w*.14,4,2,'#fffaeaa8');
    rounded(x+16,y-6,w*.07,6,3,'#fff8e6a0');
  }
  for(const [u,v] of [[.51,.53],[.54,.47],[.57,.5]]){
    const x=(u-.07)*w-sway,y=v*horizon;
    line(x-6,y-3,x,y,ink,1.6);line(x,y,x+6,y-3,ink,1.6);
  }
  const sea=ctx.createLinearGradient(0,horizon*.85,0,h*.7);
  sea.addColorStop(0,last?'#96899d':'#519da8');sea.addColorStop(1,last?'#564e76':'#267282');
  ctx.fillStyle=sea;ctx.fillRect(0,horizon*.86,w,h);
  for(let i=0;i<27;i++){
    const x=.55*w+Math.sin(i*2.5)*.51*w;
    const y=horizon*(.88+i*.036);
    line(x,y,x+i*5+16,y,i%4?'#f4f1bf77':'#f8e4ac',i%4?1:2);
  }
  for(let i=0;i<3;i++){
    const y=horizon*(1+i*.05);
    const c=(last?['#8f6f84','#675979','#434956']:['#72a7a1','#568785','#346364'])[i];
    polygon(c,[[0,y],[0,y-horizon*.47],[w*.11-sway,y-horizon*(.43-i*.04)],
      [w*.26-sway,y-horizon*(.25+i*.012)],[w*.33-sway,y-horizon*(.31-i*.06)],[w*(.59-i*.07)-sway,y]]);
  }
  for(let i=0;i<11;i++) tree((i*.031+.02)*w-sway,horizon*.97+Math.cos(i)*5,unit*(.42+.12*Math.sin(i)));
  if(leg===1||leg===3){
    for(let i=0;i<5;i++)house(w*(.025+i*.052)-sway,horizon*1.01,.81*unit,[red,'#ebad43','#dbd7ae','#74a3b2','#b75441'][i]);
  }
  if(leg===0||leg===1){
    const x=w*.9-sway;
    polygon('#4d6660',[[x-.15*w,horizon*.98],[x,horizon*.92],[w,horizon*.9],[w,horizon*.99]]);
    beacon(x,horizon*.96,unit*(leg===0?.75:1.02));
  }
  sail(w*(leg===2?.86:.76)-sway,horizon*(leg===2?1.13:1.04),unit*(leg===2?.98:.59));
  if(leg===2||leg===3)sail(w*.95-sway,horizon*.98,unit*.66);
}
function postcard(x,y,r,leg){
  ctx.save();ctx.translate(x,y);ctx.scale(r,r);
  ctx.fillStyle='#ffde6d66';ctx.beginPath();ctx.arc(0,0,1.38,0,2*Math.PI);ctx.fill();
  rounded(-1.04,-.74,2.08,1.48,.12,ink);rounded(-1,-.7,2,1.4,.1,'#ffdc56');
  rounded(-.8,-.52,1.6,1.04,.035,leg===3?'#e29068':'#fffae6');
  polygon('#308586',[[-.8,.45],[-.39,-.26],[.28,.45]]);
  polygon('#74a153',[[-.18,.45],[.19,-.05],[.8,.45]]);
  ctx.fillStyle='#f5b238';ctx.beginPath();ctx.arc(.46,-.22,.17,0,Math.PI*2);ctx.fill();
  ctx.restore();
}
function rock(x,y,r){
  polygon('#57382d',[[x-r,y+r*.3],[x-r*.7,y-r*.3],[x-r*.1,y-r*.62],[x+r*.65,y-r*.35],[x+r,y+r*.35]]);
  polygon('#bc7354',[[x-r*.7,y-r*.3],[x-r*.1,y-r*.62],[x+r*.25,y-r*.12],[x-r*.2,y+r*.3]]);
  line(x-r,y+r*.4,x+r,y+r*.4,'#ff9a5c',Math.max(2,r*.09));
}
function drawRoad(w,h,game,reduced){
  const horizon=h*.345,carY=Math.min(h*.79,h-57-Math.min(w/830,h/430)*36);
  const depth=carY-horizon;
  const bend=curveAt(game.z+280)*.195;
  const point=(x,p)=>[w*project(x,p,bend),horizon+depth*p];
  const strip=(a,b,x1,x2,c)=>polygon(c,[point(x1,a),point(x1,b),point(x2,b),point(x2,a)]);
  scenery(w,h,horizon,game);
  // Keep a real centre line left of the playing area. The three pickup tracks
  // stay inside a broad right lane, including every object around a bend.
  const colour=legAt(game.elapsed)>=2?'#b9a05d':'#91ae66';
  const n=42;
  // Fill each strip as one continuous polygon. Adjacent, separately rasterised
  // rectangles otherwise leave a ladder of light seams down the tarmac.
  const edge=x=>Array.from({length:n+1},(_,i)=>point(x,i/n*1.56));
  function band(x1,x2,colour){polygon(colour,[...edge(x1),...edge(x2).reverse()]);}
  polygon(colour,[[0,horizon],...edge(1.72),[0,h]]);
  band(-3.19,1.2,'#dcc18f');
  band(-3,1,'#556368');band(-1,1,'#626e6f');
  band(-1.025,-1.008,'#f6cb58');band(-.986,-.969,'#f6cb58');
  band(.92,.945,ivory);
  const phase=game.z/602;
  for(let i=0;i<=9;i++){
    const t=(phase%0.15)+i*.15;
    const p=t*t,segment=Math.floor(phase/.15)-i;
    for(const x of [-TRACK/2,TRACK/2])strip(p,(t+.055)**2,x-.008,x+.008,'#f9f4e860');
    const [x,y]=point(1.13,p);
    line(x,y,x,y-p*42,ivory,Math.max(1,p*8));
    line(x,y-p*40,x,y-p*29,red,Math.max(1,p*8));
    const [tx,ty]=point(-3.37,p);
    tree(tx,ty,w/360*p*1.6,Math.abs(segment)%4);
    if(segment%2===0){
      const [xx,yy]=point(1.57,p);
      tree(xx,yy,p*Math.min(w/500,1.9));
    }
  }
  const carScale=Math.min(w/830,h/430,depth/240);
  cards.length=0;
  for(let i=game.objects.length-1;i>=0;i--){
    const o=game.objects[i],p=o.y**2;
    if(o.taken)continue;
    const [x,y]=point(o.x,p);
    const r=Math.max(8,.86*Math.min(w*.068,h*.1)*(.27+.73*o.y));
    ctx.fillStyle='#17394970';ctx.beginPath();ctx.ellipse(x,y+r*.43,r*.89,r*.25,0,0,Math.PI*2);ctx.fill();
    if(o.kind==='photo'){
      cards.push({x,y,radius:Math.max(18,r*1.15),track:o.x});
      postcard(x,y,r,legAt(game.elapsed));
    }
    else rock(x,y,r);
  }
  const carX=point(game.x,1)[0];
  const steer=reduced?0:clamp((inputs.target-game.x)*3,-1,1);
  drawCar(carX,carY,carScale,steer);
  if(game.invulnerable>1){
    ctx.strokeStyle='#f79a47';ctx.lineWidth=5;ctx.strokeRect(2,2,w-4,h-4);
  }
}
function drawCar(x, y, scale, steer) {
  ctx.save(); ctx.translate(x,y); ctx.scale(scale,scale); ctx.rotate(steer*.026);
  ctx.fillStyle='#183b3740'; ctx.beginPath();ctx.ellipse(0,27,76,17,0,0,Math.PI*2);ctx.fill();
  rounded(-65,-13,18,48,5,'#263c37');rounded(47,-13,18,48,5,'#263c37');
  polygon('#b96148',[[-63,20],[-59,-13],[-41,-58],[38,-58],[59,-13],[63,20]]);
  rounded(-61,-12,122,41,10,'#d9835a');
  polygon('#476861',[[-37,-51],[34,-51],[46,-17],[-47,-17]]);
  polygon('#9bb8a0',[[-32,-48],[-5,-48],[-5,-20],[-42,-20]]);
  polygon('#88a994',[[0,-48],[30,-48],[39,-20],[0,-20]]);
  line(-39,-58,36,-58,'#e6ad75',3);line(-55,2,55,2,'#b25e43',2);
  rounded(-53,5,23,7,2,'#e9b477');rounded(30,5,23,7,2,'#e9b477');rounded(-16,13,32,10,2,'#ece1bc');
  ctx.fillStyle='#5c7161';ctx.font='6px system-ui';ctx.textAlign='center';ctx.fillText('CABOT',0,20);
  rounded(-55,26,110,6,2,'#d1c7a6');
  if(inputs.brake){rounded(-53,5,23,7,2,'#ff2922');rounded(30,5,23,7,2,'#ff2922');}
  ctx.restore();
}
export function drawDrive(canvas,state,input,reduced) {
  ctx=canvas.getContext('2d');inputs=input;
  const rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2);
  const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  ctx.setTransform(ratio,0,0,ratio,0,0);
  drawRoad(w,h,state,reduced);
}
