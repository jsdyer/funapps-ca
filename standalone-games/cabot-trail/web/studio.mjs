// One dashboard camera. The Studio's print, paper and pixel tools draw the
// same geometry. Nothing here advances the clock, the car or the score.
import {createStudio} from '/arcade/studio.mjs';
import {TRACK,aligned,clamp,legAt} from './arcade-engine.js';
import {curveAt} from './engine.js';

const studio=createStudio();
const cards=[];
let road;
const span=3.5*55/.32;  // Engine distance from a pickup's spawn to its catch.
const fraction=p=>p*(.32+.68*p);

export function windscreen(w,h,state){
  const top=h*.43,hood=h-Math.max(63,h*.29);
  const depth=hood-top;
  const bend=curveAt(state.z+340)*.16;
  const offset=f=>.5+bend*(1-f)**2;
  const half=f=>.022+.294*f;
  const x=(track,f)=>w*(offset(f)+(track-state.x)*half(f));
  const point=(track,f)=>[x(track,f),top+f*depth];
  return {w,h,top,hood,depth,bend,x,point,
    // Anchor a drag to its first camera position so the moving road cannot
    // feed back into steering when the finger is nearly stationary.
    track(fx,fy,origin=state.x){
      const f=clamp((fy*h-top)/depth,0,1);
      return origin+(fx-offset(f))/half(f);
    }};
}
export function trackAt(fx,fy,origin){return road.track(fx,fy,origin);}
export function postcardAt(x,y){
  let best=Infinity,track=null;
  for(const card of cards){
    const distance=Math.hypot(x-card.x,y-card.y);
    if(distance<best && distance<=card.hit){best=distance;track=card.xTrack;}
  }
  return track;
}

// Draw a continuous band between two offsets from the right lane's axis.
// Subdivisions along a bend avoid gaps between neighbouring sections.
function band(c,start,end,colour,from=0,to=1){
  const n=Math.ceil((to-from)*22);
  c.fillStyle=colour;c.beginPath();
  for(let i=0;i<=n;i++){
    const f=from+(to-from)*i/n;
    c.lineTo(road.x(start,f),road.top+f*road.depth);
  }
  for(let i=n;i>=0;i--){
    const f=from+(to-from)*i/n;
    c.lineTo(road.x(end,f),road.top+f*road.depth);
  }
  c.closePath();c.fill();
}

function route(c,a,state,look){
  const {w,h,top,hood,depth,point,x}=road;
  const winter=look.weather==='snow',night=look.time==='night';
  const leg=legAt(state.elapsed);
  const meadow=winter?'#c2dbe1':night?'#195160':['#689851','#87a34c','#d69942','#af6840'][leg];
  const pavement=night?'#253553':look.time==='dusk'?'#5f525c':'#51636a';
  // The hillside reaches the bottom corners, even on the outside of a bend.
  // The road crests a wooded headland before it disappears over the ridge.
  c.fillStyle=meadow;c.fillRect(0,0,w,h);
  a.coast('cabot',0,0,w,top/.615);
  const crest=x(0,0);
  const bluff=winter?'#b2cdd8':night?'#25495a':'#396965';
  const hills=[[0,.76],[.2,.84],[.35,.81],[.49,.89],[.61,.88],[.74,.93],[.87,.91],[1,.96],[1.08,1],[1,1.04],[0,1.04]];
  a.poly(hills.map(([u,v])=>[u*crest,v*top]),bluff);
  // Small spruces along the crest keep the vanishing point on solid land.
  for(let i=0;i<12;i++){
    const x=crest*(.64+.026*i);
    const height=top*(.043+.025*Math.sin(6+i*4));
    a.landmark('spruce',x,top,height);
  }
  const verge=Array.from({length:25},(_,i)=>point(1.22+1.15*(i/22)**3,i/22));
  a.poly([[0,top],...verge,[0,hood+40]],meadow);
  band(c,-3.16,1.14,winter?'#f3ffff':'#d5b77f');
  band(c,-3,1,pavement);
  band(c,-3,-1,'#0a193326');
  band(c,-2.94,-2.916,a.cream);
  band(c,-1.045,-1.017,a.gold);
  band(c,-.983,-.955,a.gold);
  band(c,.928,.956,a.cream);
  // Three subtle guide paths in the same right-hand lane as Chase.
  const phase=state.z/span;
  const step=.112;
  for(let i=0;i<=9;i++){
    const p=phase%step+i*step;
    if(p>=1)break;
    const f=fraction(p);
    const g=fraction(Math.min(1,p+step*.5));
    const segment=Math.floor(phase/step)-i;
    for(const side of [-1,1]){
      const edge=side*TRACK/2;
      band(c,edge-.009,edge+.009,'#f9f9cf70',f,g);
    }
    const [tx,ty]=point(-3.36,f);
    const size=Math.min(w*.31,h*.58)*f;
    if(tx>-size*.55&&size>6){
      if(segment%6===3)a.landmark('cottage',tx-size*.22,ty,size*.54);
      else a.landmark('spruce',tx,ty,size*(.74+.22*Math.sin(segment*5)));
    }
    const [px,py]=point(1.105,f);
    const rise=depth*.27*f;
    c.fillStyle=a.ink;c.fillRect(px,py-rise,Math.max(1,w*.01*f),rise);
    c.fillStyle=a.cream;c.fillRect(px,py-rise,Math.max(1,w*.005*f),rise*.9);
    c.fillStyle=a.red;c.fillRect(px,py-rise*1.31,Math.max(1,w*.01*f),rise*.34);
  }
  // A pair of chromed roadside rails runs on posts above the drop-off.
  for(const [rise,colour,line] of [[.727,a.ink,.016],[.743,a.cream,.006],[.823,a.ink,.005]]){
    a.line(Array.from({length:23},(_,i)=>[x(1.11,i/22),top+depth*rise*i/22]),colour,Math.max(1,h*line));
  }
  if(night){
    a.poly([point(state.x-.66,1),point(state.x-.81,.48),point(state.x-.5,.35),
      point(state.x+.5,.35),point(state.x+.81,.48),point(state.x+.66,1)],'#ffc96226');
  }
}

function pickups(c,base,state,reduced){
  const {w,h,depth,point}=road;
  cards.length=0;
  for(let i=state.objects.length-1;i>=0;i--){
    const obj=state.objects[i];
    if(obj.taken)continue;
    const f=fraction(obj.y);
    const [x,y]=point(obj.x,f);
    const r=Math.max(10,Math.min(w*.076,h*.099,depth*.33)*(.32+.68*f));
    const cy=y-.82*r;
    c.save();c.translate(x,cy);
    const scale=pts=>pts.map(([px,py])=>[r*px,r*py]);
    const a={
      ink:base.ink,teal:base.teal,navy:base.navy,
      line:(pts,col,d)=>base.line(scale(pts),col,d*r),
      rect:(x,y,w,h,col,stroke,d)=>base.rect(r*x,r*y,r*w,r*h,col,stroke,d*r),
      oval:(x,y,w,h,col)=>base.oval(r*x,r*y,r*w,r*h,col),
      poly:(pts,col,stroke,d)=>base.poly(scale(pts),col,stroke,d*r)
    };
    a.oval(0,.79,.96,.16,'#0c223980');
    if(obj.kind==='photo'){
      cards.push({x,y:cy,xTrack:obj.x,hit:Math.max(21,r*1.18)});
      const flash=reduced?1:1+.14*Math.sin(state.elapsed*5+i);
      a.oval(0,0,1.31*flash,1.1*flash,'#fbcb5742');
      a.rect(-1,-.72,2,1.44,'#ffd24a',a.ink,.07);
      a.rect(-.83,-.55,1.66,1.04,'#82d1de','#fff0b8',.075);
      a.oval(.38,-.2,.21,.21,'#ffef94');
      a.poly([[-.82,.1],[-.45,-.24],[.07,.19],[.29,.01],[.82,.28],[.82,.48],[-.82,.48]],a.teal);
      a.rect(-.82,.3,1.64,.18,a.navy);
      a.poly([[.76,-.89],[.84,-.69],[1.09,-.61],[.84,-.53],[.76,-.28],[.68,-.53],[.5,-.61],[.68,-.69]],'#fff7c0');
    }else{
      a.poly([[-1,.65],[-.78,-.16],[-.17,-.61],[.48,-.47],[.89,.01],[1,.65]],'#69372e','#f9bc7c',.08);
      a.poly([[-.75,-.12],[-.17,-.56],[.46,-.42],[.18,-.1]],'#df8550');
      a.poly([[-.92,.55],[-.73,-.1],[.19,-.05],[-.07,.55]],'#ae5338');
      a.line([[-1,.7],[1,.7]],'#ff714c',.12);
    }
    c.restore();
  }
}

function dial(c,a,x,y,r,t){
  a.oval(x,y,r,r,a.cream,a.ink,r*.07);
  a.oval(x,y,.84*r,.84*r,a.ink);
  const angle=i=>Math.PI*(.8+i*1.4);
  const xy=(i,d)=>[x+r*d*Math.cos(angle(i)),y+r*d*Math.sin(angle(i))];
  for(let i=0;i<=12;i++){
    c.beginPath();
    c.moveTo(...xy(i/12,i%3?.66:.55));
    c.lineTo(...xy(i/12,.76));
    c.lineWidth=Math.max(1.5,r*.05);
    c.strokeStyle=i>=10?a.red:a.cream;
    c.stroke();
  }
  a.line([[x,y],xy(t,.6)],a.gold,Math.max(2,r*.065));
  a.oval(x,y,r*.13,r*.13,a.cream);
}

function cockpit(c,a,state,input,reduced){
  const {w,h,hood,point,bend}=road;
  const depth=h-hood,mid=w/2;
  const shift=h<430?depth*.11:0;
  const y=hood+depth*.24;
  // Reflected sky, hood seams, windshield pillars, chrome trim, dash.
  a.poly([[0,hood+depth*.12],[.14*w,hood],[w*.86,hood],[w,hood+depth*.12],[w,h],[0,h]],a.red,a.ink,3);
  a.line([[w*.17,hood+4],[w*.83,hood+4]],a.cream,2);
  for(const side of [-1,1]){
    a.poly([[mid+side*w*.17,hood+6],[mid+side*w*.25,hood+depth*.24],
            [mid+side*w*.32,hood+depth*.24]],'#fff1bd59');
    const edge=mid+side*mid;
    a.line([[edge,hood*.63],[edge-side*w*.073,y]],a.ink,w*.019);
    a.line([[edge,hood*.68],[edge-side*w*.06,y]],a.cream,w*.007);
  }
  a.rect(-2,y,w+4,depth,a.teal,a.ink,4);
  a.rect(0,y+depth*.04,w,depth*.038,a.cream);
  a.rect(0,y+depth*.47,w,depth*.53,a.navy);
  // Driver always aims down the gold ornament at screen centre. Three
  // small reflectors show which path passes underneath at impact.
  const size=Math.min(w*.035,h*.025);
  for(const lane of [-TRACK,0,TRACK]){
    const [x,y]=point(lane,1);
    a.oval(x,y-size*.58,size*1.22,size*.38,
      aligned(state.x,lane)?a.gold:'rgba(245,252,252,.38)',a.ink,1);
  }
  a.poly([[mid-size,hood+size*.92],[mid,hood-size*.3],[mid+size,hood+size*.92]],a.gold,a.ink,2);
  const maxWheel=Math.min(depth*.48,w*.16);
  const cy=hood+depth*.566+shift;
  const dialRadius=Math.min(w*.071,depth*.265);
  const inset=Math.max(maxWheel+1.3*dialRadius,w*.19);
  dial(c,a,mid-inset,hood+depth*.56,dialRadius,state.speed/75);
  dial(c,a,mid+inset,hood+depth*.56,dialRadius,state.daylight/55);
  if(w>760 && h>345){
    const panelX=mid+inset+dialRadius+10,top=y+depth*.15;
    const length=w-panelX-12;
    a.rect(panelX,top,length,depth*.18,a.ink,a.cream,2);
    c.fillStyle=a.cream;
    for(let i=1;i<26;i++)c.fillRect(panelX+i*length/26,top+3,1.5,depth*(i%5?.056:.1));
    a.rect(panelX+length*(.2+legAt(state.elapsed)*.2),top,4,depth*.18,a.red);
    for(let i=0;i<4;i++)a.line([[12,top+4+i*6],[length,top+4+i*6]],a.ink,3);
  }
  // Three-spoke vintage wheel with a maple leaf on the horn.
  const angle=reduced?0:clamp((input.target-state.x)*1.3+bend*.9+state.x*.5,-.9,.9);
  c.save();c.translate(mid,cy);c.rotate(angle);
  const R=maxWheel;
  for(const [x,y] of [[-R,-R*.15],[R,-R*.15],[0,R]]){
    a.line([[0,0],[x,y]],a.ink,R*.193);
    a.line([[0,0],[x,y]],a.cream,R*.117);
  }
  a.oval(0,0,R,R,null,a.ink,R*.188);
  a.oval(0,0,R,R,null,'#934c32',R*.1);
  a.oval(0,0,R*.302,R*.302,a.cream,a.ink,R*.047);
  a.poly([[0,-9],[2,-5],[4,-6],[3,-1],[7,-4],[7,-1],[10,0],[5,4],[6,6],[1,5],[0,9],[-1,5],[-6,6],[-5,4],[-10,0],[-7,-1],[-7,-4],[-3,-1],[-4,-6],[-2,-5]]
    .map(([x,y])=>[x*R*.024,y*R*.024]),input.brake?a.gold:a.red);
  c.restore();
}

export function drawDrive(canvas,state,input,reduced,look){
  const rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2);
  const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  paint(ctx,w,h,state,input,reduced,look);
}

function paint(ctx,w,h,state,input,reduced,look){
  road=windscreen(w,h,state);
  studio.draw(ctx,w,h,look,(c,art)=>{
    route(c,art,state,look);
    pickups(c,art,state,reduced);
    cockpit(c,art,state,input,reduced);
    if(state.invulnerable>1)art.rect(3,3,w-6,h-6,null,'#f79a47',6);
  });
}

// Freeze one bend for the gallery. No animation, controls or game clock.
export function preview(canvas,look){
  canvas.width=640;canvas.height=360;
  const state={x:0,z:4470,elapsed:23,daylight:32,speed:55,
    objects:[{x:TRACK,y:.88,kind:'photo'},{x:-TRACK,y:.416,kind:'photo'}]};
  paint(canvas.getContext('2d'),640,360,state,{target:.1},false,look);
}
