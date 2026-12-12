// One row of houses for the shared Studio renderer. The same roof positions
// anchor the full-resolution paint markers, focus outlines and touch targets.
import { createStudio } from '/arcade/studio.mjs';

function layout(w,h,{top,bottom,card,side,touch},playing) {
  const prompt = h>410 ? (w>520 ? 109 : 92) : h>340 || w<530 ? 78 : 0;
  const start = playing ? Math.max(prompt,top+3) : top;
  const end = playing ? h-bottom-14 : side ? h-12 : h-card;
  const width = playing ? w : w-side;
  const band = Math.max(90,end-start);
  const basePad = playing && !touch ? 24 : 6;
  const span = Math.min(width*.184,190,Math.max(40,(band-basePad-(playing ? 46 : 0))/2.95));
  const scale = Math.max(.71,Math.min(1.37,span/85));
  const r = 27*scale + 3;
  const rise = Math.min(band*.17,.59*span);
  const extra = band-basePad-rise-span*1.58-(playing ? 2*r : 0);
  const ground = end-basePad-Math.max(0,extra*.22);
  const boxes = Array.from({length:5},(_,i)=>{
    const x = (width-5*span)/2+i*span;
    const bottom = ground-i*rise/4;
    const y = bottom-1.55*span;
    const chipY = Math.max(start+r, y-r);
    return {index:i,x,y,w:span,h:bottom-y+5,ground:bottom,
      slope:rise/(4*span),chipX:x+span*.5,chipY,top:chipY-r,scale};
  });
  return {span,rise,ground,boxes};
}

// Coordinates below are in local clapboard-house units, 100 per frontage.
function facade(c,art,look,box,color,variant,painted) {
  const {ink,cream,navy,teal,gold}=art;
  const pixel=look.style==='pixel', paper=look.style==='paper';
  const snow = look.weather==='snow', evening=look.time!=='day';
  const tall=variant===1 || variant===4;
  const gable=variant===0 || variant===3;
  const eave=tall ? -136 : -111;
  const lit=painted || evening;
  const glass=lit ? '#ffca67' : '#83c4d5';
  const line=(p,s,n)=>art.line(p,s,n);
  // Snap fine woodwork to the raster to keep the pixel edition legible.
  let grid;
  function rect(x,y,w,h,f) {
    c.fillStyle=f;
    if(grid) {
      const left=Math.round(grid.a*x+grid.e),top=Math.round(grid.d*y+grid.f);
      const width=Math.round(grid.a*(x+w)+grid.e)-left || Math.sign(grid.a);
      const height=Math.max(1,Math.round(grid.d*(y+h)+grid.f)-top);
      c.fillRect((left-grid.e)/grid.a,(top-grid.f)/grid.d,width/grid.a,height/grid.d);
    } else c.fillRect(x,y,w,h);
  }
  function pane(x,y,w,h) {
    rect(x-1,y+2,w+3,h+3,'#12253965');
    if(paper) art.rect(x,y,w,h,cream);
    else rect(x,y,w,h,cream);
    if(grid && Math.abs(grid.a)*w<12) {
      rect(x+3,y+3,w-6,h-6,lit ? gold : navy);
      if (Math.abs(grid.a)*h>=8) rect(x,y+h*.43,w,2,cream);
      return;
    }
    rect(x+2,y+2,w-4,h-4,ink);
    rect(x+3,y+3,w-6,h-6,glass);
    rect(x+3,y+h*.50,w-6,h*.40,lit ? '#ffedb4' : '#356283');
    if(w>16 && !pixel) {
      c.beginPath();
      c.moveTo(x+3,y+h*.6);
      c.lineTo(x+w-3,y+3);
      c.lineTo(x+3,y+3);
      c.fillStyle='rgba(255,255,240,.29)';
      c.fill();
    }
    rect(x+w*.5-1,y+1,2,h-2,cream);
    rect(x+1,y+h*.47,w-2,2,cream);
    rect(x-2,y-2,w+4,3,snow ? '#fff' : cream);
    rect(x-2,y+h-1,w+4,3,snow ? '#fff' : cream);
  }
  function planter(x,y) {
    rect(x,y,25,5,ink);
    rect(x-1,y-4,27,5,'#3b7958');
    if (snow) rect(x-2,y-6,29,5,'#fff');
    else for(let i=0;i<5;i++) {
      rect(x+1+5*i,y-6-i%2*3,4,5,i%2 ? '#ff7d64' : '#ffda73');
    }
  }
  c.save();
  c.translate(box.x,box.ground);
  c.scale(box.w/100,box.w/100);
  // Deep foundation follows the slope of each house's individual stoop.
  const drop=box.slope*50;
  art.poly([[0,-13],[100,-13],[100,-drop+1],[0,drop+1]],ink);
  art.rect(0,eave,100,-eave-6,color,ink,1.6);
  if(pixel) {
    grid=c.getTransform();
    if(grid.a>.5)for(let y=eave+8;y<-8;y+=10) rect(0,y,100,1.2,'#20203f42');
  } else if(paper) {
    // Angled folds and lifted edges in the cut-paper scene.
    for(let y=eave+12;y<-10;y+=14) {
      rect(0,y,100,2,'#29334932');
      rect(0,y+2,100,1,'#fff4df44');
    }
    art.poly([[4,eave],[4,-7],[45,-7]],'#00000010');
  } else {
    for(let y=eave+7;y<-8;y+=7) rect(0,y,100,1.2,'#20203f33');
    art.poly([[0,eave],[0,-6],[37,-6],[61,eave]],'#07153521');
  }
  rect(2,eave,3,-eave-8,cream);
  rect(94,eave,4,-eave-8,cream);
  rect(5,eave,5,-eave-8,'#1b21383a');
  rect(2,eave,96,6,'#1b21386c');
  rect(3,-9,94,3,cream);
  // Brick chimneys with dark pots.
  const chimney=variant%2===0 ? 75 : 12;
  rect(chimney,-147,12,eave+146,'#9d473f');
  rect(chimney+8,-147,4,eave+146,'#642d34');
  rect(chimney-2,-149,16,4,ink);
  if(snow)rect(chimney-2,-151,16,3,'#fff');
  if(gable) {
    art.poly([[0,eave],[50,-149],[100,eave]],color,ink,1);
    line([[-2,eave],[50,-151],[102,eave]],ink,9);
    line([[-2,eave-2],[50,-153],[102,eave-2]],snow ? '#fff':cream,5);
    rect(0,eave-1,100,3,cream);
    art.oval(50,-126,8,8,cream);
    rect(46,-130,8,8,ink);
    rect(49,-130,2,8,cream);
  } else if(tall) {
    art.rect(-2,eave-4,104,6,navy);
    rect(-1,eave-7,102,4,snow ? '#fff' : cream);
    rect(0,eave+1,100,4,cream);
    for(let x=8;x<100;x+=11)rect(x,eave+4,5,5,cream);
  } else {
    art.poly([[-2,eave],[10,-143],[90,-143],[102,eave]],navy,ink,2);
    rect(7,-146,86,5,snow ? '#fff' : cream);
    rect(0,eave-1,100,4,cream);
    for(const x of [17,62]) {
      rect(x,-133,22,22,color);
      pane(x+3,-131,16,17);
      art.poly([[x-3,-133],[x+11,-142],[x+25,-133]],cream);
    }
  }
  // Vary window count, porch, flower boxes and door with each street.
  const columns = variant===1 || variant===3 ? 3 : 2;
  const cell = 88/columns;
  const paneW = columns===3 ? 20 : 25;
  const upper = eave+ (tall ? 12 : 16);
  for(let i=0;i<columns;i++){
    const x=6+cell*(i+.5)-paneW*.5;
    pane(x,upper,paneW,tall ? 25 : 31);
    if(tall) pane(x,-85,paneW,28);
    if(i===(variant%columns))planter(x+(paneW-25)/2,tall ? -54 : -61);
  }
  const flip = variant%2===1;
  c.save();
  if(flip){c.translate(100,0);c.scale(-1,1);}
  grid=pixel ? c.getTransform() : null;
  rect(12,-46,26,40,cream);
  rect(15,-43,20,37,variant===0 ? navy : variant===3 ? teal : ink);
  rect(18,-39,14,10,glass);
  rect(18,-25,14,15,'#ffffff35');
  rect(30,-25,3,3,gold);
  rect(9,-49,32,5,cream);
  rect(10,-7,30,6,'#c0b19c');
  rect(8,-2,34,4,cream);
  if(!flip) {
    rect(7,2,36,3,'#9b8e7c');
    rect(5,4,40,3,cream);
  }
  if(variant===1 || variant===2) {
    art.poly([[43,-37],[50,-45],[82,-45],[90,-37],[90,-7],[43,-7]],cream,ink,1);
    pane(45,-37,12,26);pane(57,-37,19,26);pane(76,-37,12,26);
    rect(41,-41,50,5,navy);
    if(snow)rect(41,-44,50,4,'#fff');
    else if(paper) {
      for(let x=41;x<91;x+=10) art.poly([[x+3,-44],[x+10,-44],[x+10,-38],[x,-38]],x%20===1?cream:art.red);
    }
  } else {
    pane(54,-42,28,28);planter(55,-11);
  }
  c.restore();
  c.restore();
}

// A few props at each end bookend the five playable façades. Use the same
// units as the house plan so they shrink gracefully on a narrow screen.
function terrace(c,art,w,h,plan,look) {
  const {ground,span,rise,boxes}=plan;
  const {ink,cream,gold}=art;
  const snow=look.weather==='snow',lit=look.time!=='day';
  const extent=Math.max(.49*ground,ground-span*1.62);
  art.coast('stjohns',0,0,w,extent);
  const slope=rise/(4*span),lane=x=>ground+(boxes[0].chipX-x)*slope;
  const backdrop = snow ? '#b5dadb' : lit ? '#264959' : '#558569';
  art.poly([[0,extent-5],[w*.13,extent-span*.17],[w*.34,extent-6],
    [w*.62,extent-span*.18],[w*.95,extent-4],[w,extent-span*.08],[w,h],[0,h]],backdrop);
  for(const side of [-1,1]){
    const x0=side===1 ? boxes[4].x+span : boxes[0].x;
    for(let i=0;i<20;i++) {
      const x=x0+side*span*(.05+i*.41);
      if(x<-.5*span || x>w+.5*span)break;
      const y=lane(x);
      if(y-extent>1.25*span) art.landmark('spruce',x+span*.13,extent+span*.45,span*(.44+i%3*.09));
      art.landmark('spruce',x,y,span*(.81+(i*7+1)%5*.16));
      if(!i)continue;
      const size=span*.009;
      c.save();
      c.translate(x,y);
      c.scale(size,size);
      art.line([[0,0],[0,-17]],cream,4);
      art.line([[-25,-9], [25,-17]],cream,3);
      c.restore();
    }
    if((side<0 ? x0 : w-x0) > span*.34) {
      const x=x0+side*span*.24;
      c.save();
      c.translate(x,lane(x));
      c.scale(span/100,span/100);
      art.rect(-2,-76,4,76,ink);
      art.rect(-5,-14,10,14,ink);
      art.poly([[-9,-92],[9,-92],[6,-75],[-6,-75]],lit ? gold : cream,ink,2.5);
      art.poly([[-12,-93],[0,-103],[12,-93]],ink);
      if(lit){
        c.fillStyle='#ffdc6629';
        c.beginPath();
        c.arc(0,-84,19,0,Math.PI*2);
        c.fill();
      }
      c.restore();
    }
  }
  // Follow the hill with a pale sidewalk, curb stones and a narrow road.
  c.save();
  c.transform(1,-slope,0,1,0,lane(0));
  const sidewalk=Math.max(22,span*.19);
  c.fillStyle=snow ? '#eaf6f9' : lit ? '#ac9893' : '#dec5a4';
  c.fillRect(0,-1,w,h);
  c.fillStyle=lit ? '#27314b' : '#4d6064';
  c.fillRect(0,sidewalk+3,w,h);
  c.fillStyle=ink;
  c.fillRect(0,sidewalk+2,w,4);
  c.fillStyle=cream;
  c.fillRect(0,sidewalk-1,w,3);
  for(let x=0;x<w;x+=sidewalk*1.6) {
    c.fillStyle='#22314f66';
    c.fillRect(x,1,1.5,sidewalk-1);
    c.fillStyle=gold;
    c.fillRect(x,sidewalk+span*.45,sidewalk*.95,span*.043);
  }
  c.restore();
}

function streetScene(stage,ctx,w,h,look,plan,faces) {
  stage.draw(ctx,w,h,look,(c,art)=>{
    terrace(c,art,w,h,plan,look);
    plan.boxes.forEach((box,i)=>{
      const {color,variant,lit}=faces[i];
      facade(c,art,look,box,color,variant,lit);
    });
  });
}

export function preview(canvas,look) {
  canvas.width=640;
  canvas.height=360;
  const plan=layout(640,360,{top:85,card:19,side:0},false);
  const faces=['#E24B3B','#E6A01D','#1C8A84','#3C4EBF','#C4476C'].map((color,variant)=>({color,variant}));
  streetScene(createStudio(),canvas.getContext('2d'),640,360,look,plan,faces);
}

// Cache the illustration until the paint changes. The game keeps its
// existing animation loop for signals, fog and paint splashes.
export function paintedStreet(ctx,look) {
  const stage=createStudio();
  const print=document.createElement('canvas');
  let previous,plan;
  function draw(w,h,state,t,insets,palette) {
    const dpr=Math.min(ctx.getTransform().a,2400/Math.max(w,h));
    const street=state.street || '';
    const key=[w,h,dpr,state.phase,insets.top,insets.bottom,insets.card,insets.side,street,...palette,
      ...state.houses.map(h=>h.locked)].join('/');
    if(previous!==key) {
      const shift=(state.rowsCleared+state.missed-(state.celebrate>0 ? 1 : 0))%5;
      plan=layout(w,h,insets,state.phase==='play');
      const pw=Math.max(1,Math.round(w*dpr)),ph=Math.max(1,Math.round(h*dpr));
      if(print.width!==pw || print.height!==ph){
        print.width=pw;
        print.height=ph;
      }
      const layer=print.getContext('2d');
      layer.setTransform(pw/w,0,0,ph/h,0,0);
      const faces=state.houses.map((house,i)=>({
        color:palette[i],variant:(house.variant+shift)%5,lit:house.locked
      }));
      streetScene(stage,layer,w,h,look,plan,faces);
      previous=key;
    }
    ctx.save();
    ctx.imageSmoothingEnabled=look.style!=='pixel';
    ctx.drawImage(print,0,0,w,h);
    ctx.restore();
    return plan.boxes;
  }
  return {draw,dispose(){print.width=print.height=1;}};
}
