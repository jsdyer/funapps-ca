// A shared stage for Atlantic Canada. Work in logical units so the same scene
// can fill a thumbnail, a phone or the strip of sky above a road.
export const palettes = {
  day: {
    postcard: ['#2389a6','#ffefbc','#fdf6d6','#fed262','#236f82','#57b9ac','#65a49e','#135362','#143a4b','#d3442e','#fff1cd','#f7a544'],
    pixel:    ['#3558bb','#91e6fa','#fffade','#ffde50','#244cbb','#36c4dc','#5e97c0','#236777','#131d49','#f24e42','#fff7d7','#ffa33c'],
    paper:    ['#448ea4','#bee6d9','#fff9e5','#ffcd57','#316e87','#55b9b5','#87b9ac','#3c776e','#26435e','#dd563b','#fff6dd','#ed9d49'],
  },
  dusk: {
    postcard: ['#974865','#ffbf76','#ffdc93','#fff1b3','#5a506d','#e68c68','#b76464','#624064','#312949','#c43d46','#ffe8b8','#ffe494'],
    pixel:    ['#492a8f','#ff8f74','#ffc468','#fff5b4','#452681','#df5e93','#b14782','#582976','#211843','#ff556a','#ffe0ba','#fff797'],
    paper:    ['#8d6388','#ffb574','#ffe3b1','#ffeca8','#65587c','#e08e84','#d37065','#764b6d','#433350','#d34656','#ffe9bf','#ffcc81'],
  },
  night: {
    postcard: ['#121e42','#40878b','#92bab1','#ffe8ad','#0c3048','#24627a','#1f5c6b','#123d59','#0a223b','#bd4e43','#b9d7c9','#ffbe53'],
    pixel:    ['#160e48','#5157ad','#837bc5','#f8edaf','#191750','#444897','#434990','#262766','#0c0c32','#f65871','#aac5f2','#ffdc63'],
    paper:    ['#182444','#5495a1','#92c0c4','#f9e9bd','#173358','#436989','#3c7286','#244665','#122540','#c55d52','#b3d2ce','#ffc568'],
  },
};

function tools(c, look, scale) {
  const {style, time} = look;
  const [sky, low, cloud, sun, deep, sea, far, hill, ink, red, white, gold] = palettes[time][style];
  const paper=style==='paper', pixel=style==='pixel';
  const dark=time==='night', lit=time!=='day';
  let seed=26473;
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  function rect(color,x,y,w,h) {
    c.fillStyle=color;
    c.fillRect(x,y,w,h);
  }
  function poly(color,...points) {
    c.fillStyle=color;
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.closePath();
    c.fill();
  }
  function disk(color,x,y,r) {
    c.fillStyle=color;
    c.beginPath();
    c.arc(x,y,r,0,2*Math.PI);
    c.fill();
  }
  function line(color,width,...points) {
    c.strokeStyle=color;
    c.lineWidth=width;
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
    c.stroke();
  }
  function layer(depth,draw) {
    if (!paper) { draw(); return; }
    // Canvas shadows use device pixels, independently of the current transform.
    const d=depth*scale;
    c.save();
    c.shadowColor='#13203872';
    c.shadowBlur=1.8*d;
    c.shadowOffsetX=-.55*d;
    c.shadowOffsetY=d;
    draw();
    c.restore();
  }
  // An indexed ramp with a fixed number of colour bands in the arcade edition.
  function ramp(a,b,y,bottom) {
    const colour=c.createLinearGradient(0,y,0,bottom);
    colour.addColorStop(0,a);
    if (pixel) {
      const stops=[a,b].map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)));
      const rgb=t=>'rgb('+stops[0].map((n,i)=>Math.round(n+(stops[1][i]-n)*t)).join(',')+')';
      for(let i=1;i<8;i++) {
        colour.addColorStop(i/8,rgb((i-1)/7));
        colour.addColorStop(i/8,rgb(i/7));
      }
    }
    colour.addColorStop(1,b);
    return colour;
  }
  return {c,paper,pixel,dark,lit,random,rect,poly,disk,line,layer,ramp,sky,low,
    cloud,sun,deep,sea,far,hill,ink,red,white,gold,snow:look.weather==='snow'};
}

function skyScene(p,w,sx) {
  const {c,rect,disk,poly,line,layer,ramp,pixel,paper,dark,lit,random,sky,low,sun,cloud,white,ink}=p;
  rect(ramp(sky,low,0,142),0,0,w,148);
  const sy=dark?51:lit?86:56;
  const r=Math.min(29,w*.104)*(dark ? .74 : 1);
  if (dark) {
    for(let i=0;i<w*.31;i++) {
      const x=w*random(),y=random()*106;
      const s=i%11===0?3:1;
      rect(i%3?white+'ad':white,x-s/2,y-.5,s,1);
      if (s>1) rect(white,x-.5,y-s/2,1,s);
    }
  }
  if (paper) {
    // A folded sunburst, left behind the disc so it reads as a second layer.
    if (!dark) {
      const edge=[];
      for(let i=0;i<36;i++){
        const a=Math.PI*i/18, radius=(i%2?1.4:1.08)*r;
        edge.push(sx+Math.cos(a)*radius,sy+Math.sin(a)*radius);
      }
      layer(1.6,()=>poly(sun+'a8',...edge));
    }
    layer(3,()=>disk(sun,sx,sy,r));
    if(dark) [[-.32,.38,.23],[.4,-.3,.16],[.29,.58,.09]].forEach(([x,y,size])=>disk('#b79a6440',sx+x*r,sy+y*r,size*r));
  } else if(pixel) {
    const block=r/11;
    for(let j=-11;j<11;j++) {
      const half=Math.round(Math.sqrt(121-(j+.5)**2))*block;
      if(!lit || dark || j<4 || j%3!==0) rect(sun,sx-half,sy+j*block,2*half,block+.25);
    }
  } else {
    if (!dark) {
      for(let i=0;i<25;i++){
        const a=i*Math.PI*2/25;
        poly(sun+'26',sx,sy,sx+(w+240)*Math.cos(a),sy+(w+240)*Math.sin(a),sx+(w+240)*Math.cos(a+.1),sy+(w+240)*Math.sin(a+.1));
      }
    }
    disk(sun+'27',sx,sy,r*1.24);
    disk(sun,sx,sy,r);
  }
  function bank(x,y,d) {
    const col=dark?cloud+'4d':cloud;
    c.save();
    c.translate(x,y);
    c.scale(d,d);
    if(pixel) {
      for(const [l,t,len] of [[-48,-3,93],[-36,-7,69],[-27,-11,42],[-17,-15,29],[-12,-18,18],[12,-11,13]]) rect(col,l,t,len,-t);
      rect(low,-32,-3,71,3); rect(col,-53,4,30,2); rect(col,45,-4,11,2);
    } else if(paper) {
      layer(2,()=>{
        c.fillStyle=col;
        c.beginPath();
        c.moveTo(-47,0);
        c.arc(-36,0,11,Math.PI,Math.PI*2);
        c.arc(-15,0,23,Math.PI,Math.PI*2);
        c.arc(11,0,16,Math.PI,Math.PI*2);
        c.arc(32,0,10,Math.PI,Math.PI*2);
        c.closePath();
        c.fill();
      });
    } else {
      poly(col,-66,0,-41,-3,-30,-9,-22,-9,-13,-16,2,-16,16,-7,26,-7,34,-3,61,0);
      rect(col,-26,4,69,1.3);
      rect(col,-70,-8,23,1);
    }
    c.restore();
  }
  const count=Math.max(2,Math.ceil(w/180));
  for(let i=0;i<count;i++){
    const x=w*(i+.22+random()*.55)/count;
    const y=i%2?35:77;
    const d=.58+random()*.6;
    const bankY=Math.abs(x-sx)<r+44 && Math.abs(y-sy)<r+14 ? sy-r-8 : y;
    bank(x,Math.max(3+d*23,bankY),d);
  }
  if (!dark) {
    const gx=w*.365;
    for(const [dx,dy,size] of [[-12,8,5],[0,-2,7],[17,3,4]]) {
      const x=gx+dx,y=47+dy;
      if(pixel) {
        rect(ink,x-size,y,size*.66,1.8);
        rect(ink,x-size*.34,y+1.7,size*.68,1.8);
        rect(ink,x+size*.34,y,size*.66,1.8);
      } else {
        c.beginPath();
        c.moveTo(x-size,y);
        c.quadraticCurveTo(x-size*.4,y-1,x,y+size*.35);
        c.quadraticCurveTo(x+size*.4,y-1,x+size,y);
        c.strokeStyle=ink;c.lineWidth=1.65;c.stroke();
      }
    }
  }
}

function water(p,w,sx) {
  const {c,rect,poly,line,layer,ramp,pixel,paper,random,sea,deep,white,sky,sun}=p;
  const edge=146;
  rect(ramp(sea,deep,edge,240),0,edge,w,95);
  if (paper) {
    for (let i=0;i<4;i++) {
      layer(2.2,()=>{
        c.beginPath();
        const y=159+i*22;
        c.moveTo(-4,y);
        for(let x=-4;x<w;x+=74) c.bezierCurveTo(x+37,y-14,x+37,y+14,x+74,y);
        c.lineTo(w+14,245);c.lineTo(-4,245);c.closePath();
        c.fillStyle=ramp(i%2?sea:deep,i%2?deep:sky,y,y+65);c.fill();
        c.lineWidth=1;c.strokeStyle=white+'69';c.stroke();
      });
    }
  }
  for(let i=0;i<w*.32;i++) {
    const y=148+random()*91,x=random()*w,len=(random()*16+4)*(y/205);
    const color=i%3?white+'4f':deep+'66';
    if(pixel){
      rect(color,x,y,len,1.7);
      if (i%3===0) rect(color,x-4,y+2,5,1.5);
    } else if(!paper) poly(color,x,y,x+len*.2,y-1,x+len,y,x+len*.3,y+1);
    else if (i%2) line(color,1.1,x,y,x+len,y);
  }
  for(let i=0;i<27;i++){
    const y=148+random()*85;
    rect(sun+(y>195?'5a':'ac'),sx+(random()-.5)*Math.min(w*.18,54)-10,y,5+random()*20,.55+random()*1.8);
  }
}

function beacon(p) {
  const {poly,rect,disk,layer,ink,white,red,gold,lit}=p;
  layer(2.4,()=>poly(white,-16,0,-9,-69,9,-69,16,0));
  poly(red,-13.1,-28,-11.6,-44,11.6,-44,13.1,-28);
  poly(ink+'3e',3,-68,9,-68,16,0,5,0);
  rect(ink,-4,-14,8,14);rect(ink,-2,-57,4,7);
  rect(ink,-13,-72,26,5);
  rect(ink,-9,-88,18,17);
  rect(lit?gold:'#a2e7e9',-6,-85,12,11);
  if(lit) disk('#ffef99',0,-79,4);
  poly(red,-13,-87,0,-99,13,-87);
  rect(ink,-1,-100,2,4);
  rect(ink,-16,-70,32,2);rect(ink,-16,-79,32,1.5);
  for (const x of [-16,15]) rect(ink,x,-79,1.5,10);
}

function tree(p) {
  const {poly,rect,ink,hill,sea,snow,dark,paper,pixel}=p;
  rect(ink,-4,-21,8,21);
  for (const [top,bottom,r] of [[-73,-11,29],[-89,-35,24],[-100,-57,18]]) {
    // The road can move dozens of these per frame. A hard paper edge
    // reads like a crease without a separate blur pass on every branch.
    if(paper) poly(ink+'65',0,top,-r-1,bottom+2,r-1,bottom+2);
    poly(hill,0,top,-r,bottom,r,bottom);
    poly(ink+'ac',0,top,0,bottom,r,bottom);
    if(snow) poly('#e3f4ed',0,top,-r*.8,bottom-9,-r*.3,bottom-19,0,bottom-12,r*.16,bottom-25,r*.63,bottom-19);
    else if(paper) poly(sea+'55',0,top,-r*.45,bottom,-r,bottom);
    else if(pixel) rect(dark?'#544f89':'#72b869',-r*.68,bottom-9,r*.47,4);
  }
}

function house(p,colour) {
  const {poly,rect,layer,red,ink,white,gold,lit,snow}=p;
  const walls=colour||red;
  layer(2.3,()=>poly(walls,-44,0,-44,-59,-15,-87,20,-87,44,-59,44,0));
  rect(ink,-31,-36,16,36);
  rect(lit?gold:white,-28,-33,10,13);
  for (const x of [-6,16]) {
    rect(white,x,-39,16,24);
    rect(lit?gold:ink,x+2,-37,12,20);
    rect(white,x,-30,16,2);
  }
  rect(ink,17,-100,11,22);
  layer(1.6,()=>poly(ink,-53,-55,-22,-89,25,-89,54,-55));
  poly(snow?'#e0f2f1':white+'57',-53,-55,-22,-89,25,-89,54,-55,45,-55,21,-82,-20,-82,-44,-55);
  rect(white,-43,-52,86,3);
}

function landmark(p,x,y,height,object,colour) {
  const {c}=p;
  c.save();c.translate(x,y);c.scale(height/100,height/100);
  if(object==='lighthouse') beacon(p);
  if(object==='spruce') tree(p);
  if(object==='cottage') house(p,colour);
  c.restore();
}

// All prop coordinates are bottom-centred. Props can also be used on the
// moving side of the road, separate from the cached coastal panorama.
export function drawLandmark(ctx,x,y,height,look,object) {
  if(!(height>0))return;
  landmark(tools(ctx,look,height/100*ctx.getTransform().a),x,y,height,object);
}

function vessel(p,x,y,h,isFerry=false) {
  const {c,rect,poly,line,layer,lit,ink,white,red,gold,sea,pixel}=p;
  c.save();
  c.translate(x,y);c.scale(h/100,h/100);
  if (isFerry) {
    rect(ink,-7,-100,5,47);
    rect(ink,-22,-88,33,4);
    poly(red,-3,-94,26,-89,-3,-82);
    layer(1.9,()=>poly(white,-97,-16,-97,-46,-58,-46,-49,-72,53,-72,60,-46,97,-46,97,-16));
    rect(ink,-59,-75,120,6);rect(ink,-105,-48,210,5);
    for (let x=-41;x<47;x+=20) rect(ink,x,-65,13,14);
    for(let x=-87;x<92;x+=19) rect(lit?gold:ink,x,-41,12,15);
    poly(ink,-116,-23,116,-23,91,0,-91,0);
    poly(red,-106,-14,106,-14,91,0,-91,0);
    for (const x of [-80,0,80]) {
      if(!pixel) {
        c.beginPath();c.arc(x,-22,10,0,Math.PI*2);
        c.lineWidth=6;c.strokeStyle=white;c.stroke();
      }
    }
    line(white,3,-162,1,123,1);line(sea,2,-179,5,-61,5);
  } else {
    rect(ink,-4,-100,3,87);
    poly(red,-1,-100,22,-96,-1,-91);
    layer(1.3,()=>poly(white,-8,-92,-46,-20,-8,-20));
    poly(white,1,-75,33,-20,1,-20);
    poly(ink,-51,-17,48,-17,34,0,-36,0);
    rect(red,-40,-10,77,5);
    line(white,3,-62,1,58,1);
  }
  c.restore();
}

function halifax(p,w) {
  const {poly,rect,line,layer,random,hill,far,lit,paper,ink,white,gold,red}=p;
  const shore=146;
  // Low headland on the far side and stepped office towers above the wharf.
  poly(far,0,shore,0,129,w*.28,115,w*.45,132,w*.73,99,w,120,w,shore);
  const size=Math.min(w/430,1);
  for (let i=0;i<2;i++) {
    for(let x=w*(i ? .61 : .54);x<w;){
      const elevation=1-Math.abs(x/w-.8)*3.4;
      const width=(10+random()*19)*size;
      const y=shore-13-(i?39:60)*elevation*(.19+random()*.81);
      const body=i?ink:hill;
      rect(body,x,y,width+.6,shore-y+2);
      if (random()>.44) rect(body,x+width*.25,y-4,width*.55,5);
      rect(white+'33',x,y,width*.22,shore-y);
      for (let j=y+4;j<shore-2;j+=5) {
        for(let k=x+1.8;k<x+width-2;k+=4){
          if(random()>.55) rect(lit?gold:white+'81',k,j,1.95,2.1);
        }
      }
      x+=width+(i?2:0);
    }
  }
  rect(ink,w*.53,142,w*.47,7);
  rect(white+'a6',w*.565,147,w*.41,1.3);
  // Compression towers straddle a cable parabola. The deck rises in the
  // middle of the Narrows, leaving room beneath for the Dartmouth ferry.
  const a=w*.115, b=w*.467, span=b-a, end=w*.742;
  const top=53, road=103;
  const anchor=1.54;
  const cable=t=>top+5+(t<0?-t*2.74:t>1?(t-1)*2.92:4*t*(1-t))*36;
  const deck=t=>road+(t-.5)**2*11;
  const parts=Math.max(10,Math.round(span/12));
  const width=Math.min(9,span*.073);
  const main=[];
  for (let i=0;i<=110;i++){
    const x=(a+anchor*span)*i/110,t=(x-a)/span;
    main.push(x,cable(t));
  }
  for(let i=-parts+1;i<parts*2;i++) {
    const t=i/parts,x=a+t*span;
    if(x<0 || t>anchor)continue;
    line(ink,Math.min(1.35,width*.26),x,cable(t),x,deck(t));
  }
  layer(1.5,()=>line(ink,Math.min(3.2,width*.44),...main));
  const deckPoints=[];
  for(let i=0;i<=40;i++){
    const x=end*i/40;
    deckPoints.push(x,deck((x-a)/span));
  }
  for(const t of [1.23,anchor,1.73]) {
    const x=a+t*span;
    rect(ink,x-width*.32,deck(t),width*.64,145-deck(t));
  }
  layer(2.1,()=>line(ink,5.5,...deckPoints));
  line(white+'ab',1,...deckPoints.map((v,i)=>i%2?v-2:v));
  for(let i=0;i<end;i+=10) {
    const level=deck((i-a)/span);
    rect(ink,i,level-7,1,5);
    if(lit) rect(gold,i-1,level-8,2.5,2.5);
  }
  for (const x of [a,b]) {
    rect(ink,x-width,shore-13,width*2,17);
    layer(2.1,()=>poly(ink,x-width*.63,141,x-width*.45,top,x+width*.45,top,x+width*.63,141));
    rect(hill,x-width*.21,top+3,width*.4,road-top-7);
    rect(white+'50',x-width*.54,top,width*.15,shore-top-13);
    rect(ink,x-width*.75,top,width*1.5,4);
    rect(red,x-1.5,top-3.5,3,3.5);
    if(lit) rect(gold,x-1,top-3,2,2);
    for(let y=top+13;y<road;y+=8) rect(ink,x-width*.4,y,width*.8,2);
    for(let j=0;j<6;j++) rect(ink+'70',x+(random()-.5)*width-6,152+j*3,12,1.7);
  }
  vessel(p,w*.294,180,Math.min(33,w*.108),true);
  vessel(p,w*.838,192,Math.min(52,w*.161));
  if (paper) {
    line(white+'6d',1.2,0,177,w*.13,177);
    line(white+'6d',1.2,w*.2,185,w*.325,185);
  }
}

function cabot(p,w) {
  const {c,line,poly,layer,random,lit,paper,snow,dark,ink,white,hill,far}=p;
  // Four headlands and see-through coves on the Skyline Trail.
  const foliage=dark?'#266064':lit?'#963e52':paper?'#45836a':'#347469';
  const rim=snow?'#ecf5f0':dark?'#3e7b81':lit?'#e78248':'#afba69';
  const granite=dark?'#283954':lit?'#8a5454':paper?'#b9775b':'#9d624c';
  const point=w*.81,base=124;
  layer(1.3,()=>poly(far,0,96,w*.14,100,w*.17,94,w*.25,105,w*.36,110,w*.54,134,w*.57,145,0,146));
  layer(1.8,()=>poly(hill,0,75,w*.12,89,w*.16,111,w*.236,116,w*.266,129,w*.382,134,w*.422,147,w*.483,155,0,156));
  layer(2.6,()=>poly(ink,0,65,w*.087,84,w*.144,123,w*.237,136,w*.267,155,w*.386,170,0,173));
  poly(foliage,0,64,w*.087,84,w*.144,123,w*.237,136,w*.17,138,w*.071,119,0,123);
  if(paper) poly(rim,0,96,w*.13,128,w*.19,131,w*.091,104,0,75);
  for(let i=0;i<13;i++){
    const x=random()*.195*w;
    landmark(p,x,98+(x/w)*230,12+random()*18,'spruce');
  }
  poly(granite,0,125,w*.047,122,w*.1,137,w*.071,155,w*.056,140,0,157);
  poly(granite,w*.10,137,w*.165,139,w*.229,156,w*.157,147,w*.135,164);
  poly(granite,w*.198,145,w*.237,137,w*.269,157,w*.236,152);
  line(white+'ad',1,w*.135,164,w*.153,149);
  line(white,1.2,w*.21,174,w*.39,171,w*.44,171);
  // The beacon's beam is behind its lamp and above the dark cliff.
  if(lit) {
    const y=base-47;
    const light=c.createLinearGradient(point,y,w*.35,y);
    light.addColorStop(0,'#ffefac8c');light.addColorStop(1,'#ffefac00');
    poly(light,point,y-3,w*.35,y-32,w*.35,y+26,point,y+2);
  }
  layer(2.5,()=>poly(ink,w*.62,157,w*.701,141,w*.738,123,w*.91,117,w,89,w,166,w*.7,159));
  poly(granite,w*.65,154,w*.694,145,w*.735,125,w*.78,123,w*.77,145,w*.726,145,w*.704,153);
  poly(granite,w*.795,127,w*.86,125,w*.829,160,w*.78,147);
  poly(hill,w*.859,134,w*.964,114,w*.925,152,w*.846,158);
  layer(1.35,()=>poly(rim,w*.704,141,w*.733,121,w*.9,113,w,83,w,101,w*.909,125,w*.738,131));
  for(let i=0;i<8;i++){
    const x=.907+.127*random();
    landmark(p,x*w,116-(x-.91)*264,14+random()*19,'spruce');
  }
  // A rock platform stays under the lighthouse even when the grass
  // disappears against a moonlit sky or the window is very narrow.
  poly(ink,point-13,base+5,point-9,base-1,point+11,base-1,point+15,base+6);
  landmark(p,point,base,60,'lighthouse');
  poly(ink,w*.86,124,w*.86,119,w*.91,117,w*.92,125);
  landmark(p,w*.881,121,Math.min(21,w*.056),'cottage',white);
  line(white,1.5,w*.59,157,w*.739,160,w*.815,165);
  vessel(p,w*.61,192,Math.min(39,w*.13));
}

function stjohns(p,w) {
  const {c,poly,line,rect,layer,random,lit,dark,ink,white,red,gold,far,hill,snow}=p;
  const grass=snow?'#ecf5f0':dark?'#3c7d79':lit?'#ba7562':'#9ab070';
  const stone=dark?'#536287':lit?'#ad735c':'#a26f55';
  // The Narrows. The flag and crenellations break the skyline at Signal Hill.
  layer(1.3,()=>poly(far,w*.44,146,w*.51,128,w*.64,114,w*.744,94,w,82,w,146));
  layer(2,()=>poly(hill,0,78,w*.15,83,w*.22,81,w*.343,105,w*.493,118,w*.537,149,0,150));
  layer(2.6,()=>poly(ink,0,95,w*.182,83,w*.26,90,w*.308,114,w*.376,122,w*.437,155,0,162));
  poly(stone,w*.206,87,w*.27,102,w*.302,122,w*.290,136,w*.277,152,w*.238,120);
  poly(stone,w*.021,117,w*.079,108,w*.158,95,w*.134,113,w*.086,129,w*.071,151,w*.037,143);
  poly(hill,w*.125,125,w*.15,135,w*.173,105,w*.203,99,w*.176,131,w*.186,154,w*.132,149);
  line(white+'45',1.35,w*.09,126,w*.123,114,w*.136,103);
  line(white+'45',1.1,w*.268,111,w*.275,128,w*.288,132);
  poly(stone,w*.304,119,w*.336,120,w*.399,153,w*.34,151);
  poly(grass,0,86,w*.149,77,w*.263,81,w*.32,113,w*.197,95,w*.08,109,0,143);
  poly(grass,w*.242,85,w*.284,92,w*.314,99,w*.379,118,w*.321,118);
  // Narrow strips of surf follow the headland and the outward side of the bluff.
  line(white+'91',1.45,0,164,w*.195,161,w*.326,159,w*.443,158);
  line(white+'88',1,w*.386,153,w*.542,152,w*.531,149);
  poly(hill,w*.046,151,w*.104,141,w*.127,151,w*.236,149,w*.257,156,w*.156,157,0,159);
  poly(ink,w*.17,157,w*.214,147,w*.259,156,w*.291,151,w*.343,156);
  const x=w*.2;
  const tower=Math.min(33,.118*w);
  c.save();c.translate(x,85);c.scale(tower/33,tower/33);
  rect(ink,-5,-62,1.6,35);
  // The flag is small, so its 11-point leaf uses a single silhouette.
  c.save();
  c.translate(-4,-62);
  c.transform(1,.08,0,1,0,0);
  rect(red,0,0,24,12);
  rect('#fff7df',6,0,12,12);
  poly(red,12,1,13,3,14,2.5,13.6,5,15.2,4,15.5,5,17.5,4.6,17,6.1,
       17.6,6.6,14.8,8.4,15.2,9.3,12.5,9,12.5,11,11.5,11,11.5,9,
       8.8,9.3,9.2,8.4,6.4,6.6,7,6.1,6.5,4.6,8.5,5,8.8,4,10.4,5,10,2.5,11,3);
  c.restore();
  layer(1.6,()=>poly(ink,-24,0,-24,-17,-17,-17,-17,-35,8,-35,8,-24,17,-24,17,0));
  rect(stone,-11,-32,17,30);
  rect(stone,8,-21,8,17);
  for(let j=-17;j<=7;j+=7)rect(ink,j,-39,4,6);
  for(let j=-7;j<=1;j+=7) {
    rect(lit?gold:ink,j,-26,3,7);
    rect(ink,j,-13,3,10);
  }
  c.restore();
  const colours=[red,lit?'#ba904c':'#f3ac34',dark?'#324f76':'#347ba0',dark?'#ac6c7e':'#dd7680',lit?'#488473':'#4a968b'];
  layer(2,()=>poly(hill,w*.6,145,w*.76,109,w*.85,107,w,97,w,148));
  for(let i=0;i<2;i++){
    const left=i?w*.67:w*.745;
    for(let x=left,j=0;x<w+7;j++){
      const s=Math.min(w*.055,22)*(1+random()*.37);
      const y=(i?143:122)-(x-left)/w*66;
      landmark(p,x,y,s,'cottage',colours[(j+i*2)%colours.length]);
      x+=s;
    }
  }
  layer(1.5,()=>poly(ink,w*.56,150,w*.68,140,w*.85,128,w,123,w,156));
  for(let i=0;i<3;i++)rect(white+'8a',w*.6+random()*w*.32,157+i*4,17,1.4);
  vessel(p,w*.517,185,Math.min(62,w*.18));
  vessel(p,w*.755,195,Math.min(33,w*.11));
}

// No animation state, image requests or event listeners. Cache the result until
// the size, location or look changes. Snow and stars in motion are separate.
export function drawCoast(ctx,w,h,look,place) {
  if(!(w>0&&h>0))return;
  ctx.save();
  try {
    ctx.beginPath();ctx.rect(0,0,w,h);ctx.clip();
    const scale=h/240;
    ctx.scale(scale,scale);
    const width=w/scale;
    const p=tools(ctx,look,ctx.getTransform().a);
    const sx=width*(place==='cabot' ? .57 : place==='stjohns' ? .575 : .664);
    skyScene(p,width,sx);
    water(p,width,sx);
    if(place==='stjohns') stjohns(p,width);
    else if(place==='cabot') cabot(p,width);
    else halifax(p,width);
  } finally { ctx.restore(); }
}
