import {hazardAhead} from './crossing.mjs';

// All scenery, sprites and road marks are painted at the same native pixel size.
// Depth uses the same seconds-to-contact coordinate as the collision model.
export function postcard(canvas) {
  const c = canvas.getContext('2d', {alpha:false});
  const ink = '#142e3d', cream = '#fff3cb', gold = '#ffbe49', red = '#db492c';
  const round = Math.round;
  let w, h;
  function resize() {
    const ratio = canvas.clientWidth / (canvas.clientHeight || 1);
    w = canvas.width = Math.max(240, round(294 * ratio));
    h = canvas.height = Math.min(720, round(w / Math.max(.25, ratio)));
    c.imageSmoothingEnabled = false;
  }
  function box(x, y, a, b, colour) {
    c.fillStyle = colour;
    c.fillRect(round(x),round(y),round(a),round(b));
  }
  function poly(colour, ...p) {
    c.fillStyle = colour;
    c.beginPath();
    for (let i=0; i<p.length; i+=2) c.lineTo(round(p[i]),round(p[i+1]));
    c.closePath();
    c.fill();
  }
  function dot(x,y,r,colour) {
    c.fillStyle=colour;
    c.beginPath();
    c.arc(round(x),round(y),r,0,2*Math.PI);
    c.fill();
  }
  function tree(x,y,s) {
    for (let i=0;i<3;i++) {
      const b = y - s*i*0.21;
      const half = s*(.23-.04*i);
      poly(i===2?'#27514e':'#184246', x-half,b, x,b-.55*s, x+half,b);
    }
  }
  function cloud(x,y,s,colour) {
    box(x,y,66*s,2*s,colour);
    box(x+9*s,y-3*s,37*s,3*s,colour);
    box(x+16*s,y-6*s,14*s,3*s,colour);
    box(x+39*s,y-2*s,17*s,2*s,colour);
    box(x-10*s,y+5*s,24*s,s,colour);
  }
  function gull(x,y,s) {
    poly(ink,x-s*6,y-s,x-s*3,y-s,x,y+s,x+3*s,y-s*2,x+6*s,y-s*2,x+3*s,y-s,x,y+s*3,x-s*3,y);
  }
  function lighthouse(x,y,s) {
    c.save();
    c.translate(round(x),round(y));
    c.scale(s,s);
    box(-21,-9,16,9,cream);
    box(-14,-9,9,9,'#ebac72');
    poly(red,-24,-9,-18,-15,-8,-15,-2,-9);
    box(-19,-6,3,6,ink);
    box(-13,-6,2,3,ink);
    poly(cream,-10,0,-5,-34,5,-34,10,0);
    poly('#dd9f72',2,-34,5,-34,10,0,4,0);
    poly('#d7402e',-8,-14,-7,-21,7,-21,8,-14);
    box(-3,-7,4,7,ink);
    box(-2,-28,3,4,ink);
    box(-8,-36,16,3,ink);
    for (let x=-7; x<=7;x+=2) box(x,-39,1,4,ink);
    box(-8,-40,16,1,ink);
    box(-5,-45,10,9,ink);
    box(-3,-44,6,7,'#ffd867');
    box(-2,-43,3,5,'#fff4ce');
    poly(red,-7,-45,0,-52,7,-45);
    box(0,-55,1,5,ink);
    box(13,-33,1,33,'#614239');
    box(14,-32,13,7,red);
    box(17,-32,7,7,cream);
    box(20,-31,1,5,red);
    box(19,-30,3,3,red);
    c.restore();
  }
  function boat(x,y,s) {
    c.save();
    c.translate(round(x), round(y));
    c.scale(s,s);
    box(-29,3,66,1,'#8ccdc1');
    box(-26,5,31,1,'#56a6a7');
    box(-2,-25,1,20,ink);
    box(-2,-24,7,3,red);
    box(6,-17,1,10,ink);
    box(-9,-15,20,10,cream);
    box(-10,-16,22,2,red);
    for (let i=0;i<4;i++) box(-8+i*5,-13,3,4,ink);
    box(-18,-8,37,4,cream);
    poly(ink,-22,-6,22,-6,16,2,-14,2);
    box(-17,-4,35,3,red);
    c.restore();
  }
  function coast(s,time,hy) {
    const sky = c.createLinearGradient(0,0,0,hy);
    const cold = s.weather==='Snow'||s.weather==='Ice';
    const fog = s.weather==='Fog';
    const sun = w*.27 - 8*s.x;
    sky.addColorStop(0, cold||fog ? '#608999':'#257990');
    sky.addColorStop(.42, cold||fog ? '#94b1b7':'#8bc0b9');
    sky.addColorStop(.76, cold||fog ? '#e9d6c8':'#ffb580');
    sky.addColorStop(1, cold||fog ? '#fcddb4':'#ffd693');
    box(-4,-4,w+8,hy+6,sky);
    const r = Math.min(35, w*.085);
    dot(sun,hy-r*1.13, r, '#fff4b7');
    for (let i=0;i<5;i++) box(sun-r,hy-r*.75+i*r*.17,2*r,1,'#ffcf89');
    cloud((w*.05+time*.55)%(w+100)-40,hy*.44,1.15,'#fff0cc');
    cloud((w*.32+time*.32)%(w+110)-46,hy*.63,.63,'#ffdbad');
    cloud((w*.63+time*.71)%(w+100)-30,hy*.39,.81,'#ffefd1');
    cloud((w*.98+time*.32)%(w+90)-40,hy*.55,.56,'#ffe5bf');
    for(let i=0;i<w+8;i+=4){
      const depth = 4+Math.sin(i*.053)*3+Math.sin(i*.19)*1.3;
      box(i,hy-depth,4,depth+2,'#6d9390');
    }
    const sea = c.createLinearGradient(0,hy,0,h*.7);
    sea.addColorStop(0,'#48999c');
    sea.addColorStop(.3,'#198398');
    sea.addColorStop(1,'#165774');
    box(-4,hy,w+8,h-hy+10,sea);
    for(let i=0;i<150;i++) {
      const t=((i*71)%149)/149;
      const x=(time*(2+i%4)+i*213)%(w+24)-12;
      const y=hy+3+t*t*h*.42;
      const glow=Math.abs(x-sun)<r*(.92-t*.28);
      box(x,y,3+i%10+t*10,1+t,glow?'#ffd695':i%2?'#68bcb5':'#338da1');
    }
    const spire = w*.817-7*s.x;
    const y = hy - 3;
    const sc = Math.min(1.09,w/400);
    for(let i=0;i<13;i++) {
      tree(spire+sc*(27+i*6),y+2,sc*(12+(13*i)%19));
    }
    lighthouse(spire,y,sc);
    poly('#a44936',w*.694,hy+7,spire-18,y,spire+12,y-3,w+5,y-2,w+5,hy+13,spire+20,hy+9);
    poly('#d9764b',w*.694,hy+7,spire-18,y,spire+16,y,spire+12,y+6,spire+3,y+5,spire+1,y+8);
    poly('#708840',w*.707,hy+5,spire-16,y-2,spire+11,y-4,w+4,y-6,w+4,y,spire+11,y-1);
    box(w*.72,hy+10,w*.2,1,'#91c4b0');
    // Pier silhouettes appear on the bend before the high navigation span.
    const join = w*.53;
    const dx = Math.max(13, w*.039);
    for(let p=0;p<10;p++) {
      const x = join-p*dx;
      const drop = 6*Math.sin(Math.PI*p/10);
      const next = 6*Math.sin(Math.PI*(p+1)/10);
      const deck=hy-1-drop;
      poly('#405e66',x,deck,x-dx,hy-1-next,x-dx,hy+2-next,x,deck+3);
      poly('#335866',x-4,deck+2,x+4,deck+2,x+1,deck+5,x+1,hy+6,x+3,hy+9,x-3,hy+9,x-1,hy+6,x-1,deck+5);
    }
    boat(w*.117 + Math.sin(time*.21)*6,hy+29+Math.sin(time*1.2)*1.5, Math.min(1,w/340));
    for (let i=0;i<3;i++) gull(w*(.39+.055*i) + Math.sin(time*.5+i)*5,hy-49+i%2*8,1-.15*i);
    if (fog) box(0,0,w,h*.74,'#d8e4dfad');
  }

  // Draw the road in perspective, then paint moving wall joints and reflectors.
  function highway(hy,travel,peek,project) {
    const shoulder = '#fff3cd';
    const wallShade = ['#829399','#9fa6a1'];
    const wallTop = p => p.y-((1-peek)*.92+.22)*(p.y-hy)*.64-3;
    const far = project(9), near = project(-.37);
    poly('#465462',far.x-far.half,far.y,far.x+far.half,far.y,near.x+near.half,near.y,near.x-near.half,near.y);
    for(let k=0;k<17;k++){
      const dist = (k - 1 - (travel%1))*.55;
      if (dist + .55 < -.37) continue;
      const a=project(Math.max(-.37,dist)), b=project(dist+.55);
      if ((k+Math.floor(travel))%2===0) {
        poly('#41505f',a.x-a.half,a.y,b.x-b.half,b.y,b.x+b.half,b.y,a.x+a.half,a.y);
      }
    }
    for(const side of [-1,1]) {
      for (const mark of [0.023,.866]) {
        const stripe=mark>.5?.026:.013;
        poly(mark>.5?shoulder:'#f4b651',near.x+side*near.half*mark,near.y,far.x+side*far.half*mark,far.y,far.x+side*far.half*(mark+stripe),far.y,near.x+side*near.half*(mark+stripe),near.y);
      }
      for(let k=18;k>=0;k--){
        const dist=(k-1-(travel%1))*.55;
        if(dist+.55<-.37) continue;
        const a=project(Math.max(-.37,dist)), b=project(dist+.55);
        const x1=a.x+side*a.half,x2=b.x+side*b.half;
        const y1=wallTop(a),y2=wallTop(b);
        const id=(k+Math.floor(travel))%2;
        poly(wallShade[id],x1,a.y,x2,b.y,x2,y2,x1,y1);
        poly('#565f65',x1,a.y,x2,b.y,x2,b.y-b.scale*6,x1,a.y-a.scale*6);
        poly('#e9dab6',x1,y1,x2,y2,x2+side*b.scale*9,y2-b.scale*5,x1+side*a.scale*9,y1-a.scale*5);
        if(id) {
          box(x2-3*b.scale,y2+2,Math.max(2,5*b.scale),Math.max(1,8*b.scale),'#f27d42');
        }
      }
    }
  }
  function truck(x,y,size,paint) {
    c.save();c.translate(round(x),round(y));c.scale(size,size);
    const colour = ['#a93e29','#137565','#26516c'][paint];
    box(-24,-6,48,6,ink);
    box(-23,-12,10,11,ink);
    box(13,-12,10,11,ink);
    box(-24,-51,48,46,ink);
    box(-22,-49,44,38,'#f2e3c5');
    box(-20,-44,40,22,colour);
    // Painted mountains and potato sacks on a scuffed trailer.
    poly('#edb64c',-20,-22,-20,-27,-9,-35,1,-31,8,-37,20,-29,20,-22);
    dot(-7,-38,3,cream);
    box(-21,-19,42,1,'#b69b79');
    box(0,-49,1,38,'#907c62');
    box(-20,-10,40,3,'#a3a5a1');
    for(const a of [-19,14]) {
      box(a,-10,5,3,'#ff623b');box(a,-48,5,2,'#cf392d');
    }
    c.restore();
  }
  function badge(x,y,size,id) {
    c.save();c.translate(round(x),round(y));c.scale(size,size);
    dot(0,0,19,'#a65d22');
    dot(0,-1,18,'#ffbe45');
    dot(0,-1,15,'#fff3b2');
    dot(0,-1,13,'#106965');
    if(id===0){
      poly(cream,-5,7,-2,-6,2,-6,5,7);box(-4,-1,8,3,red);box(-4,-7,8,2,red);box(-2,-10,4,3,gold);
    } else if(id===1) {
      poly(cream,-1,-10,-1,3,-9,3);poly(gold,1,-7,8,3,1,3);poly(red,-10,4,10,4,6,7,-6,7);
    } else if(id===2) {
      poly(cream,-11,-6,-4,-6,0,-3,5,-7,11,-7,5,-4,0,4,-5,-3);
    } else if(id===3) {
      for(let i=-4;i<=4;i+=4) poly(cream,-10,i,-5,i-2,2,i,9,i-2,10,i,2,i+2,-5,i);
    } else {
      poly('#ff7d4d',0,-12,3,-6,6,-8,4,-2,9,-5,8,-2,11,-1,5,4,6,6,1,5,1,9,-1,9,-1,5,-6,6,-5,4,-11,-1,-8,-2,-9,-5,-4,-2,-6,-8,-3,-6);
    }
    c.restore();
  }
  function wagon(x,y,size,vx,brake) {
    c.save();c.translate(round(x),round(y));c.scale(size,size);
    c.transform(1,0,-vx*.075,1,0,0);
    box(-29,-6,58,7,'#223344');
    box(-23,-9,9,10,ink);box(14,-9,9,10,ink);
    box(-28,-21,56,4,ink);
    poly(ink,-25,-4,-25,-22,-20,-35,20,-35,25,-22,25,-4);
    poly('#d23828',-23,-5,-23,-21,-19,-33,19,-33,23,-21,23,-5);
    box(-17,-38,34,3,ink);
    box(-12,-42,24,5,'#ffd370');
    box(-9,-42,2,5,'#835033');box(6,-42,2,5,'#835033');
    box(-17,-34,34,2,'#ff9659');
    poly('#153b4d',-19,-20,-16,-31,16,-31,19,-20);
    poly('#61949d',-16,-24,-15,-30,15,-30,16,-24);
    poly('#a1c5be',2,-24,7,-30,11,-30,6,-24);
    box(-21,-19,42,3,'#ff7042');
    box(-21,-16,42,6,'#8f2a26');
    box(-9,-14,18,2,ink);
    for(const sx of [-21,12]) {
      box(sx,-15,9,4,brake?'#fff6cc':'#ff6438');
      box(sx+2,-15,3,4,brake?'#ffb334':'#ffb179');
    }
    box(-24,-8,48,3,cream);box(-24,-5,48,1,ink);
    box(-6,-10,12,5,ink);box(-5,-9,10,3,'#f6cc77');
    c.restore();
  }

  function draw(s,title,reduce) {
    const time = reduce ? 0 : s.elapsed;
    const peek = title ? .92 : s.peek;
    const hy = round(h*(.39 - peek*.032));
    const base = h*.85;
    const half = Math.min(w*.43,h*.65);
    const towards = Math.sin(s.km*1.7)*w*.046 - s.x*half*.16;
    const project = z => {
      const scale=1/(1+Math.max(-.37,z)*1.77);
      const y=hy+scale*(base-hy);
      const x=w*.5+towards*(1-scale);
      return {scale,y,x,half:half*scale};
    };
    c.save();
    if(!reduce && s.shake) c.translate(round(Math.sin(time*82)*s.shake*8),0);
    coast(s,time,hy);
    highway(hy,s.distance/.55,peek,project);
    // Project two mint chevrons onto the clear lane in the driver's sight line.
    // Keep the cue in front of the wagon until the obstacle passes.
    const threat = hazardAhead(s);
    if (threat) {
      const side = threat.x < 0 ? 1 : -1;
      for (const z of [.44, .73]) {
        const p = project(z);
        const x = p.x + side * p.half * .5;
        const dx = Math.min(p.half * .23, 28);
        const dy = Math.min(dx * .4, h * .028);
        for (const [offset,colour] of [[2,ink],[0,'#91ffe0']]) {
          const y = p.y + offset;
          poly(colour,x-dx,y,x,y-dy,x+dx,y,x+dx,y+dy*.65,x,y-dy*.35,x-dx,y+dy*.65);
        }
      }
    }
    // Visible traffic and collectible markers come from the very same route.
    for(let i=s.entities.length-1;i>=0;--i){
      const e=s.entities[i], z=e.at-s.distance;
      if(!e.active||z> (s.weather==='Fog'?1.85:3.7)||z<-.12) continue;
      const p=project(z);
      const x=p.x+e.x*p.half;
      const size=Math.min(1.6,half/115)*p.scale;
      if(e.kind==='truck') truck(x,p.y,size,e.paint);
      if(e.kind==='ice') poly('#97e1eb',x-p.half*.28,p.y,x+p.half*.24,p.y+2*size,x+p.half*.3,p.y-9*size,x-p.half*.22,p.y-10*size);
      if(e.kind==='stamp'){
        const diam=Math.max(.44,size);
        box(x-6*p.scale,p.y,12*p.scale,2,ink);
        badge(x,p.y-25*diam+(reduce?0:Math.sin(time*5)*1.4),diam,e.badge);
      }
    }
    if (s.weather==='Snow') {
      for(let i=0;i<75;i++)box((i*53+time*14)%w,(i*91+time*56)%h,1+i%2,1+i%2,cream);
    }
    wagon(w*.5+half*s.x,base,Math.min(1.5,half/115),s.vx,s.braking);
    c.restore();
  }
  return {resize, draw};
}
