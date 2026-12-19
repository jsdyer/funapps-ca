/*
 * The waterfront counter. A perspective projection of the same five lanes.
 * Only the artwork and tap coordinates change. The game owns every landing.
 */
const TAU = 2 * Math.PI;
const brass = '#f8bf6f', cream = '#ffedbd', spruce = '#1c3942', red = '#bf422c';

function rect(c, color, x, y, w, h) {
  c.fillStyle = color;
  c.fillRect(x,y,w,h);
}
function oval(c, color, x,y,rx,ry = rx) {
  c.beginPath();
  c.ellipse(x,y,rx,ry,0,0,TAU);
  c.fillStyle = color;
  c.fill();
}
function poly(c, color, ...points) {
  c.beginPath();
  for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}
function line(c, color, width, ...points) {
  c.beginPath();
  for(let i=0;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
function shade(c, top, bottom, ...stops) {
  const gradient = c.createLinearGradient(0,top,0,bottom);
  stops.forEach((color,i)=>gradient.addColorStop(i/(stops.length-1),color));
  return gradient;
}
function shine(c, x, y, radius, color) {
  const gradient = c.createRadialGradient(x,y,0,x,y,radius);
  gradient.addColorStop(0,color);
  gradient.addColorStop(1,color.slice(0,7)+'00');
  oval(c,gradient,x,y,radius);
}
function grain(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

// Small landmarks are composed in 800-unit artwork coordinates. The canvas
// can be very wide on a phone turned sideways, so crop its sky first.
function bridge(c, horizon) {
  c.save();
  c.translate(0,horizon);
  const cable = '#374b52', pier = '#23474c', sunlit = '#d08c66';
  const height = 85;
  const left = 65, right = 266;
  for(const x of [left,right]){
    rect(c, pier, x-7,-height,5,height+6);
    rect(c, pier, x+4,-height,5,height+6);
    rect(c, sunlit, x+8,-height,1.6,height);
    rect(c, pier, x-7,-height+3,16,5);
    rect(c, pier, x-6,-height+18,13,3);
    rect(c, pier, x-8,-height+37,17,3);
    rect(c, pier, x-11,0,24,7);
    oval(c,'#ffce80',x,-height-2,1.7);
    for(let dy=0;dy<4;dy++) {
      const y=-height+4+dy*14;
      line(c, pier,1.6,x-3,y,x+5,y+14);
      line(c, pier,1.6,x+5,y,x-3,y+14);
    }
  }
  const curve = x=>-height+38-38*((x-165.5)/100.5)**2;
  const cableAt = x=>x<left ? -height+(left-x)*.61 :
      x>right ? -height+(x-right)*.51 : curve(x);
  for(let x=1;x<=380;x+=9)
    line(c,cable,1,x,cableAt(x),x,-26);
  for(let x=0;x<380;x+=2)
    line(c,cable,2,x,cableAt(x),x+2,cableAt(x+2));
  rect(c,pier,0,-29,383,6);
  rect(c,'#cc9867',0,-31,383,2);
  for(let x=15;x<380;x+=20) oval(c,'#ffe495',x,-32,1);
  c.restore();
}

function town(c, horizon, random, scale) {
  // Hazy hills and the darker, window-lit waterfront.
  for(let k=0;k<2;k++) {
    c.beginPath();
    c.moveTo(0,horizon);
    for(let x=0;x<=800;x+=5) {
      const y = horizon - (k?20:38) + Math.sin(x*.018)*8 + Math.sin(x*.044)*3 + random()*3;
      c.lineTo(x, horizon + scale * Math.min(0, y-horizon + 47*Math.sin(x/800*Math.PI)**4));
    }
    c.lineTo(800,horizon);
    c.fillStyle=k?'#895768':'#c16f68';
    c.fill();
  }
  for(let x=-6;x<800;) {
    const w=9+random()*19;
    const h=(x<290?10+random()*10 : x<453 ?
      16+(1-Math.abs(x-370)/90)*(34+random()*56) :
      x>680 ? 12+random()*20 : 3+random()*6);
    const top=horizon-h*scale;
    rect(c,['#56374a','#6c4554','#373f50'][Math.floor(random()*3)],x,top,w,h*scale);
    rect(c,'#eb9666',x+w-3,top,3,h*scale);
    rect(c,'#644155',x+3,top-4,w*.55,5);
    for(let a=top+3;a<horizon-4;a+=6){
      for(let b=x+3;b<x+w-4;b+=5)
        if(random()<.38) rect(c,'#ffc975',b,a,2.5,2);
    }
    for(let i=0;i<3;i++){
      const offset=3+(h*.23*random()+i*2)*scale;
      rect(c,'#51355559',x-2+random()*4,horizon+offset,w*.8,1+random()*1.6);
      if(random()>.65) rect(c,'#ffb873ad',x+5,horizon+offset+1,1+random()*4,1);
    }
    x+=w+1;
  }
  rect(c,'#392f43',0,horizon-3,800,5);
  for(let x=0;x<800;x+=10) {
    if(random()<.33) rect(c,'#ffd780',x,horizon-4,3,2.5);
  }
}

function light(c,x,y) {
  // A white harbour light on a rocky islet.
  c.save();c.translate(x,y);
  poly(c,'#30434a',-66,7,-42,-4,-11,-8,38,-5,76,7);
  poly(c,'#536254',-57,2,-38,-7,1,-11,37,-8,66,2);
  rect(c,cream,12,-26,23,20);
  poly(c,red,8,-25,15,-34,30,-34,38,-25);
  rect(c,spruce,23,-21,7,14);
  poly(c,cream,-15,-7,-7,-59,7,-59,15,-7);
  poly(c,'#d6a887',7,-59,15,-7,6,-7,3,-59);
  poly(c,red,-11,-34,-10,-46,10,-46,11,-34);
  rect(c,spruce,-11,-62,22,4);
  rect(c,spruce,-7,-74,14,12);
  rect(c,'#fff6a1',-5,-72,10,8);
  poly(c,red,-11,-74,0,-84,11,-74);
  rect(c,spruce,-3,-19,6,11);
  shine(c,0,-68,21,'#ffdf84cc');
  c.restore();
}

function pennant(c,x,y) {
  c.save();c.translate(x,y);
  line(c,spruce,1.8,0,0,0,-56);
  oval(c,brass,0,-56,2);
  c.beginPath();c.moveTo(1,-54);
  c.bezierCurveTo(17,-59,24,-47,40,-54);
  c.lineTo(40,-34);
  c.bezierCurveTo(25,-27,16,-39,1,-34);
  c.closePath();c.fillStyle='#fff9ed';c.fill();c.clip();
  rect(c,red,1,-60,10,35);rect(c,red,30,-60,11,35);
  poly(c,red,20,-51,22,-47,24,-48,23,-42,27,-44,27,-42,29,-42,
    25,-39,26,-37,21,-38,21,-35,20,-35,20,-38,15,-38,16,-40,
    12,-44,14,-44,14,-46,18,-43,17,-49,19,-48);
  c.restore();
}

function sailboat(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,s);
  line(c,spruce,1,1,-51,1,1);
  poly(c,cream,3,-48,4,-6,21,-6);
  poly(c,'#ffd69b',-2,-42,-2,-7,-19,-7);
  poly(c,red,2,-51,13,-49,2,-46);
  poly(c,spruce,-25,-4,25,-4,17,3,-18,3);
  rect(c,'#fbcc82',-19,6,39,1);
  rect(c,'#fbc77877',-1,10,10,1.7);
  c.restore();
}

function ferry(c,x,y) {
  c.save();c.translate(x,y);
  rect(c,'#ffc66866',-44,6,87,4);
  rect(c,'#ffc66866',-52,12,38,1.5);
  poly(c,spruce,-44,-8,47,-8,35,4,-37,4);
  rect(c,'#f3ad50',-39,-22,78,15);
  rect(c,cream,-43,-25,86,4);
  rect(c,cream,-24,-33,48,9);
  rect(c,spruce,-27,-35,54,3);
  rect(c,spruce,-5,-43,2,9);
  for(let a=-36;a<37;a+=10) rect(c,spruce,a,-20,6.5,7);
  for(let a=-21;a<19;a+=9) rect(c,spruce,a,-31,6,5);
  rect(c,red,8,-43,6,8);
  c.restore();
}

function awning(c, y) {
  const dark=['#e24b2a','#fff2ce'];
  c.save();c.translate(0,y);
  for(let i=0;i<13;i++) {
    const x=800/13*i;
    c.fillStyle=dark[i%2];
    c.beginPath();c.moveTo(x,-60);c.lineTo(x+62,-60);c.lineTo(x+62,-8);
    c.quadraticCurveTo(x+31,17,x,-8);c.fill();
  }
  const wire = x=> -9+24*Math.sin(Math.PI*((x%400)/400));
  c.beginPath();
  for(let x=0;x<=800;x+=5) c.lineTo(x,wire(x));
  c.strokeStyle='#48313c';c.lineWidth=2;c.stroke();
  for(let i=0;i<12;i++){
    const x=(i+.5)*800/12,cy=wire(x);
    rect(c,'#3b2d35',x-2.5,cy,5,6);
    shine(c,x,cy+9,17,'#ffb342cc');
    oval(c,'#fff6bd',x,cy+9,4.5,5.5);
  }
  c.restore();
}

function postcard(c,w,top,bottom) {
  const random = grain(109);
  c.save();
  c.beginPath();c.rect(0,top,w,bottom-top);c.clip();
  c.translate(0,top);
  const scale = w/800;
  c.scale(scale,scale);
  const h=(bottom-top)/scale, horizon=h*.70;
  const sky=shade(c,0,horizon,'#646a9c','#d9737d','#ffa361','#ffdc8b');
  rect(c,sky,0,0,800,horizon);
  const sunX=525, radius=Math.min(38,h*.18);
  shine(c,sunX,horizon-radius*1.3,122,'#ffd987bf');
  oval(c,'#fff1b2',sunX,horizon-radius*1.3,radius);
  for(let i=0;i<21;i++){
    const x=random()*820, y=horizon-random()*.47*h;
    rect(c,'#fff3c650',x,y,15+random()*65,1+random()*2);
  }
  rect(c,shade(c,horizon,h,'#c57568','#945565','#43516b'),0,horizon,800,h-horizon);
  for(let i=0;i<250;i++){
    const x=random()*800,y=horizon+(h-horizon)*random();
    rect(c,random()<.5?'#ffbf8766':'#432e4c42',x,y,4+random()*34,.7+random()*1.5);
  }
  for(let i=0;i<77;i++){
    const v=random(), width=6+random()*(16+v*42);
    rect(c,'#ffcc7fcc',sunX+(random()-.5)*(30+v*88)-width/2,horizon+v*(h-horizon),width,1+random()*2);
  }
  const k=Math.min(h/151,1);
  town(c,horizon,random,k);
  c.save();
  c.translate(0,horizon);c.scale(k,k);
  bridge(c,0);
  c.restore();
  c.save();c.translate(713,horizon+3);c.scale(k,k);
  light(c,0,0);
  pennant(c,41,-5);
  c.restore();
  c.save();c.translate(161,horizon+(h-horizon)*.55);c.scale(k,k);
  ferry(c,0,0);
  c.restore();
  sailboat(c,606,horizon+(h-horizon)*.42,.94*k);
  sailboat(c,646,horizon+(h-horizon)*.60,.52*k);
  for(const [x,y,s] of [[425,80,1],[457,93,.75],[445,63,.65]]){
    if(h<140) break;
    c.beginPath();c.moveTo(x-9*s,horizon-y);
    c.quadraticCurveTo(x-3*s,horizon-y,x,horizon-y+5*s);
    c.quadraticCurveTo(x+3*s,horizon-y,x+9*s,horizon-y);
    c.lineWidth=2.2*s;c.strokeStyle='#663d4e';c.stroke();
  }
  if(h>190) awning(c,Math.min(30,h*.073));
  c.restore();
}

function layout(w,h,th,ty,backEdge) {
  // The back edge stays wide enough for legible food on a narrow screen.
  const reach=ty-th;
  const back=backEdge ?? th+Math.min(reach*.292, w*.415);
  const farScale=w<400 ? .70 : .62;
  const mid=w*.5;
  const ratio=y=>farScale+(1-farScale)*(y-back)/(ty-back);
  const xAt=(x,y)=>mid+(x-mid)*ratio(y);
  return {w,h,th,ty,back,farScale,xAt};
}

function counterTop(c,projection,a,time) {
  const {w,h,ty,back,xAt}=projection;
  const random=grain(282);
  // Nautical green outside the five lanes, walnut veneer inside.
  rect(c,a?shade(c,back,ty,a.teal,a.navy,a.ink):shade(c,back,ty,'#20515a','#13313d','#071a2a'),0,back,w,h-back);
  rect(c,'#3e2027',0,back-4,w,5);
  rect(c,'#f6b962',0,back-5,w,1.7);
  function board(x0,x1,y0,y1,color) {
    poly(c,color,xAt(x0,y0),y0,xAt(x1,y0),y0,xAt(x1,y1),y1,xAt(x0,y1),y1);
  }
  function trim(x,width,color) {
    board(x-width*.5,x+width*.5,back,ty+2,color);
  }
  const wood=a && ({
    day:['#d8975c','#b67742','#894c32'],
    dusk:['#d16d49','#984244','#732d37'],
    night:['#865066','#5e3d58','#412940']
  })[time];
  for(let i=0;i<5;i++) {
    const edge=w*(.025+.19*i);
    const stock=wood?shade(c,back,ty,...wood):shade(c,back,ty,...(i%2?
      ['#aa6450','#884539','#773931','#61312d']:
      ['#b77153','#99523c','#814535','#6c342a']));
    if(a){
      const next=edge+w*.19;
      a.poly([[xAt(edge,back),back],[xAt(next,back),back],[next,ty],[edge,ty]],stock);
      if(i%2) board(edge,next,back,ty,'#35183626');
    } else board(edge,edge+w*.19,back,ty+2,stock);
    // Draw the grain once and cache it. It must not crawl during play.
    for(let j=0;j<49;j++){
      const x=edge+w*(.01+.17*random());
      const start=back+(ty-back)*random();
      const len=Math.min(ty-start, (ty-back)*(.05+random()*.53));
      const amount=(random()-.5)*w*.015;
      c.beginPath();
      c.moveTo(xAt(x,start),start);
      c.bezierCurveTo(xAt(x+amount,start+len*.32),start+len*.32,
        xAt(x-amount,start+len*.55),start+len*.55,xAt(x,start+len),start+len);
      c.strokeStyle=random()<.53?'#ffd08414':'#48191f23';
      c.lineWidth=.45+random()*1.6;c.stroke();
    }
    for(let j=0;j<2;j++){
      const x=edge+w*(.028+.14*random()),y=back+(ty-back)*random();
      oval(c,'#39191c29',xAt(x,y),y,w*.006,w*.025);
      oval(c,'#fccd9317',xAt(x,y),y,w*.003,w*.018);
    }
  }
  for(let i=0;i<=5;i++){
    const x=w*(.025+.19*i), outer=i===0||i===5;
    trim(x,outer?9:3.5,'#381c24');
    trim(x,outer?6.5:1.7,outer?(a?.gold||brass):'#ffcd8369');
    if(outer) {
      trim(x+(i===0?-2:2),1,'#fff5b4');
      const edge=i===0?0:w;
      const l=xAt(x,back);
      // Lit side panels and a pair of stacked plates at each station.
      const r=Math.min(Math.abs(l-edge)*.345,(ty-back)*.139);
      const sx=edge+(l-edge)*.45;
      // Red checked napkin, tucked under the porcelain at the right.
      if(i===5) {
        c.save();c.translate(sx,back+r*.82);
        c.scale(r*.24,r*.135);c.transform(1,.36,-.20,1,0,0);
        rect(c,'#502531bf',-4.5,-3.7,10,11);
        rect(c,'#fff2d0',-4.5,-4,10,11);
        for(let j=0;j<10;j+=2) {
          rect(c,'#bc352599',j-4.5,-4,1,11);
          rect(c,'#bc352599',-4.5,j-4,10,1);
        }
        c.restore();
      }
      for(let j=0;j<(i===0 ? 4 : 2);j++) {
        const y=back+r*.82-j*r*.105;
        oval(c,'#071f2ebf',sx,y+3,r,r*.42);
        oval(c,'#bbd6ca',sx,y+1.3,r,r*.4);
        oval(c,'#fff7da',sx,y,r,r*.39);
        oval(c,'#437676',sx,y,r*.86,r*.32);
        oval(c,'#ffe9be',sx,y,r*.81,r*.29);
      }
    }
  }
  rect(c,shade(c,back,ty,'#ffe08b3b','#fcaa4100','#11091633'),0,back,w,ty-back);
  rect(c,'#321f29',0,ty,w,h-ty);
  rect(c,'#df8d52',0,ty,w,3);
  rect(c,'#8d4d37',0,ty+3,w,3);
  rect(c,'#60403a',0,h-3,w,1);
  rect(c,'#e1a85d',0,h-2,w,2);
  for(let i=0;i<6;i++){
    const x=w*(.025+i*.19);
    oval(c,'#795044',x,ty+(h-ty)*.59,2.3);
    oval(c,'#f0ae5f',x-.35,ty+(h-ty)*.59-.5,1.2);
  }
}

// Keep the same perspective in the menu and the round. The selected time
// lights both the harbour and the five boards leading to the player's tray.
function kitchen(c,projection,mix){
  const {w,h,th,back}=projection;
  if(!mix){
    postcard(c,w,th,back);
    counterTop(c,projection);
    return;
  }
  mix.draw(c,w,h,(g,a)=>{
    const height=back-th;
    a.coast('halifax',0,th,w,height);
    // Small bulbs stay above the lanes, even in landscape.
    const wire=x=>th+height*(.02+.065*Math.sin(Math.PI*x/w*2)**2);
    a.line(Array.from({length:51},(_,i)=>[i*w/50,wire(i*w/50)]),a.ink,1.6);
    for(let i=0;i<16;i++){
      const x=w*(i+.5)/16, r=Math.min(w*.007,height*.021), y=wire(x)+r;
      if(mix.look.time!=='day') shine(g,x,y,4*r,'#ffcb56cd');
      a.oval(x,y,r,r*1.16,a.cream,a.gold,1);
    }
    const tower=height*.34;
    a.poly([[w*.87,back-1],[w*.9,back-height*.11],[w*.95,back-height*.09],[w,back-height*.17],[w,back]],a.ink);
    a.landmark('lighthouse',w*.93,back-height*.08,tower);
    counterTop(g,projection,a,mix.look.time);
  });
}

function scene(layout,density,mix) {
  const {w,h}=layout;
  const bg=document.createElement('canvas');
  bg.width=Math.round(w*density);bg.height=Math.round(h*density);
  const c=bg.getContext('2d');
  c.scale(bg.width/w,bg.height/h);
  kitchen(c,layout,mix);
  return bg;
}

function highlights(c,layout,data) {
  const {w,back,ty,xAt}=layout;
  const {laneX,target,overTray,lessMotion,elapsed}=data;
  if(!lessMotion) {
    // Tiny points of reflected light on the harbour.
    for(let i=0;i<9;i++){
      const x=w*(.604+.12*(.5+Math.sin(i*6.8)*.5));
      const y=back-(back-layout.th)*(.046+.021*i);
      c.globalAlpha=.35+.35*Math.sin(i*5.6+elapsed*3);
      rect(c,cream,x,y,6+Math.sin(i*8.34)*4,1.6);
    }
    c.globalAlpha=1;
  }
  if(!target) return;
  const lit=overTray(target.lane);
  const x=laneX(target.lane), spread=w*.09;
  const tone=lit?'#91f5cb':'#ffd973';
  const light=shade(c,back,ty,tone+'10',tone+'30',tone+'56');
  poly(c,light,xAt(x-spread,back),back,xAt(x+spread,back),back,x+spread,ty,x-spread,ty);
  for(const side of [-1,1]){
    const edge=x+spread*side;
    line(c,tone+'ba',1.8,xAt(edge,back),back,edge,ty);
  }
  // Catch direction stays still under the reduced-motion preference.
  for(let j=0;j<4;j++){
    const d=(j+(lessMotion ? .55 : (elapsed*.8)%1))*.25;
    const u=layout.farScale/(1-(1-layout.farScale)*d);
    const y=back+(ty-back)*d*u;
    const a=xAt(x,y), b=w*.023*u;
    c.globalAlpha=.55*Math.sin(Math.PI*d);
    line(c,tone,3,a-b,y-b*.42,a,y,a+b,y-b*.42);
  }
  c.globalAlpha=1;
}

function pan(c,x,y,width,rise) {
  c.save();
  c.translate(x,y);
  c.scale(width/100,rise/17);
  oval(c,'#1a0f1a85',0,9,52,7);
  poly(c,'#6c777b',-51,0,51,0,45,10,-45,10);
  poly(c,'#99aeb3',-45,-15,45,-15,51,0,-51,0);
  poly(c,'#d1dbd6',-43,-13,43,-13,48,-2,-48,-2);
  poly(c,'#fff3db',-42,-12,42,-12,46,-3,-46,-3);
  if(width>160){
    c.save();c.clip();
    for(let i=-44;i<45;i+=4) rect(c,'#c3412e48',i,-12,2,10);
    for(let y=-12;y<0;y+=3) rect(c,'#c3412e48',-46,y,92,1.5);
    c.restore();
  }
  for(let i=-42;i<43;i+=7) {
    line(c,'#c3d0ce',2,i,3,i*.95,8);
  }
  rect(c,'#f9e7c7',-51,-1,102,3);
  rect(c,'#ffbc71',-45,9,90,1.7);
  c.restore();
}

function laneNumbers(c,{w,h,ty},{laneX,overTray}) {
  const space=h-ty;
  const radius=Math.min(13,space*.284);
  const y=ty+space*.63;
  c.font='800 '+Math.round(Math.min(radius*1.38,16))+'px system-ui, sans-serif';
  c.textBaseline='middle';
  c.textAlign='center';
  for(let i=0;i<5;i++){
    const x=laneX(i), over=overTray(i);
    if(over) oval(c,'#ffce60',x,y,radius);
    c.fillStyle=over?'#251932':'#ffe3ab';
    c.fillText(String(i+1),x,y,w*.09);
  }
}

function art(canvas,drawDonair,mix) {
  const c=canvas.getContext('2d');
  c.save();
  c.scale(canvas.width/800,canvas.height/450);
  const lay=layout(800,450,0,435,250);
  kitchen(c,lay,mix);
  oval(c,'#3f17229e',408,402,230,26);
  pan(c,400,386,433,42);
  drawDonair(c,['pita','beef','onion','tomato','sauce'],400,386,365);
  c.restore();
}

// The centre stays clear for the existing player, even when a browser zooms.
// The panels are a single static layer and aren't allocated on phones.
function kiosk(canvas) {
  const w=window.innerWidth,h=window.innerHeight;
  const gutter=(w-610)*.5;
  if(gutter<60 || h<472) {
    canvas.hidden=true;
    canvas.width=canvas.height=1;
    return;
  }
  canvas.hidden=false;
  const d=Math.min(window.devicePixelRatio || 1,1.5,2400/w,1600/h);
  canvas.width=Math.ceil(w*d);canvas.height=Math.ceil(h*d);
  const c=canvas.getContext('2d');
  c.scale(canvas.width/w,canvas.height/h);
  for(const side of [-1,1]){
    c.save();
    c.translate(side===-1?0:w-gutter,0);
    c.beginPath();c.rect(0,0,gutter,h);c.clip();
    const at=side===-1?gutter-8:0;
    const x=gutter*.5-side*Math.max(0,gutter*.5-255),unit=Math.min(1.15,gutter/240,h/620);
    const pier=h*.76;
    const timber=grain(33);
    rect(c,shade(c,0,h,'#18434c','#16424c','#102735'),0,0,gutter,h);
    for(let y=0;y<h;y+=48){
      rect(c,'#17273172',0,y,gutter,4);
      rect(c,'#add8bc16',0,y+4,gutter,1);
      for(let j=0;j<16;j++)
        rect(c,'#001b2a25',timber()*gutter,6+y+timber()*41,timber()*144,1.2);
    }
    const drop=h*.146;
    const lightWidth=Math.min(168,gutter*.78);
    poly(c,'#f9bc6212',x-46*unit,drop,x+46*unit,drop,x+lightWidth,pier,x-lightWidth,pier);
    shine(c,x,drop+73*unit,lightWidth*1.45,'#ffbc659e');
    line(c,'#0b2027',3,x,0,x,drop);
    c.save();
    c.translate(x,drop);c.scale(unit,unit);
    shine(c,0,8,49,'#ffd477cc');
    oval(c,'#ffe7a4',0,5,13,13);
    rect(c,'#ae6d3d',-10,-33,20,15);
    poly(c,shade(c,-25,4,'#f67a4c','#af432f'),-17,-26,17,-26,47,0,-47,0);
    rect(c,'#f8955b',-48,-1,96,4);
    rect(c,'#ffde84',-45,3,90,2);
    c.restore();

    c.save();
    c.translate(x,h*.424);c.scale(unit,unit);
    if(side===1) {
      // Varnished helm on the starboard wall.
      oval(c,'#08162273',0,4,52);
      oval(c,'#164148',0,0,51);
      for(let i=0;i<8;i++){
        c.rotate(TAU/8);
        rect(c,'#754131',-4,-70,8,71);
        rect(c,'#cb7544',-3,-70,5,70);
        oval(c,'#c77948',0,-65,6,13);
        oval(c,'#eca363',-1,-67,3,8);
        rect(c,'#e3a75f',-6,-56,12,4);
      }
      for(const [r,col,l] of [[49,'#67392f',12],[47,'#c97243',8],[50,'#f3b566',2]]){
        c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle=col;c.lineWidth=l;c.stroke();
      }
      oval(c,'#6a392b',0,0,17);
      oval(c,brass,0,0,14);
      oval(c,'#9e5b34',0,0,6);
    } else {
      // Lobster-pot buoys hung on one brass hook.
      oval(c,brass,0,-64,5);
      for(const [a,y,paint,turn] of [[-34,8,'#bc4839',.15],[36,17,'#2b7883',-.2],[1,2,'#d46137',.075]]){
        line(c,'#ddac69',3,0,-64,a,y-21);
        c.save();c.translate(a,y);c.rotate(turn);
        rect(c,'#e2b779',-4,-41,8,107);
        oval(c,'#6e2b2280',0,14,20,44);
        oval(c,paint,0,10,18,43);
        c.beginPath();c.ellipse(0,10,18,43,0,0,TAU);c.clip();
        rect(c,'#ffe0aa',-20,-9,40,21);rect(c,'#ffe0aa',-20,19,40,6);
        rect(c,'#fff6c739',-11,-37,5,83);
        rect(c,'#27132c40',11,-34,7,90);
        c.restore();
      }
    }
    c.restore();
    rect(c,'#0d2637',0,pier,gutter,h-pier);
    for(let i=0;i<gutter;i+=45) {
      rect(c,'#071f2b',i,pier,4,h-pier);rect(c,'#183d4b',i+4,pier,1,h-pier);
    }
    rect(c,'#58332e',0,pier,gutter,25);
    rect(c,'#a35a3d',0,pier,gutter,16);
    rect(c,'#d48755',0,pier,gutter,3);
    rect(c,'#1c2630',at,0,8,h);
    rect(c,'#8a6950',at+4,0,1,h);
    c.restore();
  }
}

export function makeCounter() {
  const wall=document.createElement('canvas');
  const redraw=()=>kiosk(wall);
  wall.setAttribute('aria-hidden','true');
  wall.style.cssText='position:fixed;pointer-events:none;inset:0;width:100%;height:100%;background:none;border-radius:0';
  document.body.prepend(wall);
  redraw();
  window.addEventListener('resize',redraw);

  let backdrop, signature, mix, placements=[], lanes=[];
  const prepared=new Map();

  function paint(c,data) {
    const {W:w,H:h,th,ty,size,serving,tray,stack,items,fallingY,laneX,drawIng,drawDonair,drawCues,lessMotion}=data;
    const geometry=layout(w,h,th,ty);
    const {back,farScale,xAt}=geometry;
    const density=Math.min(2,c.canvas.width/w);
    const next=[w,h,th,ty,density].join('/');
    if(signature!==next){
      backdrop=scene(geometry,density,mix);
      signature=next;
    }
    c.save();
    c.drawImage(backdrop,0,0,w,h);
    highlights(c,geometry,data);
    const plateWidth=Math.min(tray.w*.98,h*.286,133);
    function order(st,x,y,alpha) {
      if(!st.length) return;
      const key=st.join('-');
      if(!prepared.has(key)){
        const image=document.createElement('canvas');
        image.width=300;image.height=162;
        drawDonair(image.getContext('2d'),st,150,162,300);
        prepared.set(key,image);
      }
      c.save();c.globalAlpha=alpha;
      c.drawImage(prepared.get(key),x-plateWidth/2,y-plateWidth*.54,plateWidth,plateWidth*.54);
      c.restore();
    }
    pan(c,tray.x,ty,tray.w,Math.min(18,(h-ty)*.48));
    order(stack,tray.x,ty-1,1);
    // A constant speed along the wood looks slightly faster near the player.
    // The projected position at progress=1 coincides with the common tray.
    const landing=fallingY({progress:1},size,ty);
    const rear=back-size*.10;
    placements=items.map(it=>{
      const u=it.progress;
      const zoom=farScale/(1-(1-farScale)*u);
      const x=xAt(laneX(it.lane),back+(ty-back)*zoom*u);
      const y=rear+(landing-rear)*zoom*u;
      return {it,x,y,size:size*(.38+.62*zoom)};
    });
    lanes=Array.from({length:5},(_,i)=>laneX(i));
    for(let i=placements.length-1;i>=0;i--) {
      const {it,x,y,size:s}=placements[i];
      oval(c,'#240d1b65',x+s*.055,y+s*.34,s*.48,s*.16);
      if(mix) oval(c,'#172338dd',x,y,s*.49);
      c.save();
      c.translate(x,y);
      if(!lessMotion) c.rotate(it.rot*.53*Math.sin(it.phase+it.progress*3));
      drawIng(it.key,0,0,s*.94);
      c.restore();
    }
    if(serving) {
      const p=serving.t/.6;
      order(serving.stack,serving.x,ty-(lessMotion?0:p*68),1-p);
    }
    laneNumbers(c,geometry,data);
    c.restore();
    drawCues(c,placements);
  }

  return {
    paint,
    setArt(next){mix=next;signature=null;},
    poster(canvas,drawDonair){art(canvas,drawDonair,mix);},
    trayX(x,y) {
      // A tap on an ingredient at the far end follows its lane to the lip.
      // Elsewhere the tray still stays under the player's finger.
      for(const item of placements) {
        if(Math.hypot(x-item.x,y-item.y)<=item.size*.63) return lanes[item.it.lane];
      }
      // Use the boxes from the actual cue renderer, including compact badges.
      for(const item of placements) {
        if(!item.cueBox) continue;
        const {bx,by,w,h}=item.cueBox;
        if(x>=bx && x<=bx+w && y>=by && y<=by+h) return lanes[item.it.lane];
      }
      return x;
    },
    close() {
      window.removeEventListener('resize',redraw);
      wall.remove();
      backdrop=null;
      signature=null;
      placements=[];
      prepared.clear();
    }
  };
}
