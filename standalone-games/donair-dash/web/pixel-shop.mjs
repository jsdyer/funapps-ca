/*
 * Donair Drop • the all-night counter
 * Low-resolution sprite sheets and backgrounds for the shared shift. Nothing
 * here advances time, draws from the lane randomizer or handles player input.
 */
const ink='#210f29', cream='#ffe49a', gold='#ffb744', coral='#fd6044', white='#fffcea';
const round=Math.round;
function sheet(w,h,draw) {
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  const g=c.getContext('2d');
  g.imageSmoothingEnabled=false;
  draw(g,w,h);
  return c;
}
function box(g,x,y,w,h,c) {
  g.fillStyle=c;
  g.fillRect(round(x),round(y),round(w),round(h));
}
function oval(g,x,y,rx,ry,c) {
  for(let i=-ry;i<=ry;i++) {
    const r=round(rx*Math.sqrt(1-i*i/((ry+.4)*(ry+.4))));
    box(g,x-r,y+i,2*r+1,1,c);
  }
}
function stroke(g,c,width,...v) {
  for(let i=0;i<v.length-2;i+=2) {
    const dx=v[i+2]-v[i],dy=v[i+3]-v[i+1];
    const n=Math.max(Math.abs(dx),Math.abs(dy),1);
    for(let t=0;t<=n;t++) box(g,v[i]+t*dx/n,v[i+1]+t*dy/n,width,width,c);
  }
}
function seed(value) {
  return ()=>((value=(Math.imul(value,1664525)+1013904223)>>>0)/4294967296);
}
function star(g,x,y,r,c) {
  box(g,x-r,y,2*r+1,1,c); box(g,x,y-r,1,r*2+1,c);
  if(r>=3) box(g,x-1,y-1,3,3,white);
}
function stamp(g,image,x,y,w,h=w) {
  g.drawImage(image,round(x-w/2),round(y-h/2),round(w),round(h));
}

// Hard one-pixel outer contours against the harbour at every drop size.
function outlined(sprite) {
  const {width,height}=sprite;
  return sheet(width,height,g=>{
    for(const [x,y] of [[-1,0],[1,0],[0,-1],[0,1]]) g.drawImage(sprite,x,y);
    g.globalCompositeOperation='source-in';
    box(g,0,0,width,height,ink);
    g.globalCompositeOperation='source-over';
    g.drawImage(sprite,0,0);
  });
}
function dice(g,x,y,red) {
  box(g,x+1,y,5,7,red?'#bc2242':'#9c91b5');
  box(g,x,y+1,7,5,red?'#e32a37':'#c8c2dc');
  box(g,x+1,y,5,5,red?'#ff5845':'#fffdf2');
  box(g,x+1,y+1,2,1,red?'#ffae6a':'#fff');
  box(g,x+4,y+3,2,2,red?'#ce2031':'#dbdaef');
}
const art={
  pita(g) {
    oval(g,12,13,10,9,'#b55033'); oval(g,12,12,10,9,'#f1a84e');
    oval(g,12,11,9,8,'#ffe191'); oval(g,11,11,8,7,'#ffecb0');
    for(const [x,y] of [[6,13],[9,5],[16,9],[13,16],[6,8],[11,11],[13,7]]) {
      box(g,x,y,2,2,'#efb35d');box(g,x,y,2,1,'#bf6036');
    }
  },
  beef(g) {
    // Caramelized curls and dark edges keep the three slices distinct.
    for(const [x,y,d] of [[4,5,-1],[2,10,1],[4,16,-1]]) {
      for(const [color,width] of [['#571e2e',6],['#8b301e',5],['#d7673e',3],['#ffac5a',1]]) {
        stroke(g,color,width,x,y+d,x+3,y-1,x+10,y+1,x+12,y+d);
      }
      box(g,x+2,y+1,2,1,'#87341f');box(g,x+8,y+2,1,1,'#87341f');
    }
  },
  onion(g) {
    for(const [r,color] of [[7,'#b3a6cf'],[6,white],[5,'#c8c2e4'],[4,white],[3,'#c8c2e4'],[2,white]]) oval(g,9,9,r,r,color);
    for(const [x,y] of [[15,5],[2,13],[12,15],[9,9]]) dice(g,x,y,false);
  },
  tomato(g) {
    for(const [x,y] of [[4,3],[14,4],[3,12],[12,14]]) {
      dice(g,x,y,true);box(g,x+2,y+3,2,1,'#ffe888');
    }
  },
  sauce(g) {
    // Inverted squeeze bottle and a separate drop of sweet white sauce.
    stroke(g,'#b8a3c3',8,13,2,14,3,9,10,7,10);
    stroke(g,'#e9e4e2',7,14,2,16,4,10,11,8,10);
    stroke(g,white,5,14,3,17,5,11,11,8,10,13,3);
    stroke(g,'#a22139',3,7,11,12,15);
    stroke(g,'#ff523c',3,8,11,13,14);
    stroke(g,'#ff6341',2,9,14,7,17);
    box(g,6,19,1,2,white);oval(g,5,20,1,1,white);
  },
  banana(g) {
    for(const [x,y] of [[8,9],[16,9],[12,16]]) {
      for(const [r,c] of [[5,'#ac5d17'],[4,'#fcd32d'],[2,'#704221']]) oval(g,x,y,r,r,c);
      box(g,x-3,y-3,3,1,'#ffffaa');
    }
  },
  pineapple(g) {
    for(let i=0;i<11;i++) box(g,12-i,3+i,2*i+1,2,i<9?'#ffdf38':'#f79929');
    for(let x=2;x<=22;x++) {
      const d=round((10-Math.abs(12-x))/3);
      box(g,x,13,1,d+1,'#ffb721');box(g,x,14+d,1,3,'#61a540');
    }
    box(g,8,12,2,2,'#d97623');box(g,15,12,2,2,'#d97623');
    box(g,11,8,2,2,cream);
  },
  lettuce(g) {
    for(const [x,y] of [[8,13],[15,13],[7,9],[17,9],[12,6]]) {
      oval(g,x,y+1,5,5,'#218155'); oval(g,x,y,5,4,'#7ac53f');
      stroke(g,'#b9ee53',2,x-3,y-2,x-1,y-3,x+3,y-1);
    }
    stroke(g,'#198442',2,6,10,11,17,17,10);
    stroke(g,'#defb80',3,12,7,10,20);
  },
  mozz(g) {
    box(g,2,10,21,9,'#cb5a12');box(g,3,10,19,8,'#f39121');
    for(let i=0;i<=7;i++) box(g,15-i*2,3+i,3+round(i*2.7),1,'#ffe458');
    for(const [x,y] of [[8,14],[14,7],[18,12],[14,17]]) oval(g,x,y,2,1,'#a04c21');
  },
  tzatziki(g) {
    oval(g,12,13,9,8,'#2662bd');oval(g,12,11,10,5,'#68c5ff');
    oval(g,12,10,9,4,'#f3eee1');
    for(const x of [5,8,12,16,14]) box(g,x,8+x%4,2,1,'#247553');
    oval(g,17,7,4,4,'#238657'); oval(g,17,7,3,3,'#d8fd91');
    box(g,16,6,2,2,'#67b146');
  }
};

const sprites=Object.fromEntries(Object.entries(art).map(([key,fn])=>[key,outlined(sheet(25,25,fn))]));
const orders=new Map();

// Build up the same pocket frame by frame, including both possible topping orders.
function pocket(stack) {
  const id=stack.join('/');
  if(orders.has(id)) return orders.get(id);
  const sprite=outlined(sheet(64,34,g=>{
    const r=seed(880);
    oval(g,32,19,29,10,'#944038');oval(g,32,18,29,10,'#ec9441');
    oval(g,32,17,28,9,cream); oval(g,32,19,26,8,'#cc6c33');
    if(stack.includes('beef')) {
      oval(g,32,16,24,11,'#602335');
      for(let i=0;i<28;i++) {
        const x=8+r()*41,y=4+Math.abs(x-28)*.31+r()*9;
        const d=r()*7-3;
        for(const [c,w] of [['#552035',5],['#9b392e',4],['#c05435',3],['#ef8c4d',1]]) {
          stroke(g,c,w,x,y,x+3,y+d-1,x+6,y+d);
        }
        box(g,x+1,y+1,2,1,'#72222c');
      }
    }
    if(stack.includes('tomato')) for(const [x,y] of [[9,13],[19,6],[27,11],[36,5],[43,11],[32,16],[18,14]]) dice(g,x,y,true);
    if(stack.includes('onion')) for(const [x,y] of [[13,10],[25,3],[49,14],[22,15],[36,10]]) {
      box(g,x,y,4,5,'#c8acc2');box(g,x,y,4,3,white);box(g,x-1,y+1,2,2,'#ede7ee');
    }
    if(stack.includes('sauce')) {
      const sauce=[10,15,23,7,19,17,35,4,31,15,45,8,43,16,54,14];
      stroke(g,'#bb8795',3,...sauce);
      stroke(g,white,2,...sauce);
      box(g,20,18,2,3,white);box(g,43,15,2,4,white);
    }
    // Curved folded front, with a toasted rim and little browned spots.
    for(let x=3;x<62;x++) {
      const f=(x-32)/29;
      const top=round(22-12*f**4), bottom=round(32-10*f**4);
      box(g,x,top,1,bottom-top,'#99402d');
      box(g,x,top,1,bottom-top-2,'#ed9147');
      box(g,x,top-1,1,6,'#ffc465');
      box(g,x,top-1,1,2,'#ffe5a4');
      if(r()<.23) box(g,x,top+2+r()*2,2,1,'#ab4b2d');
    }
  }));
  orders.set(id,sprite);
  return sprite;
}
const complete=pocket(['pita','beef','tomato','onion','sauce']);
const rim=sheet(35,35,g=>{
  for(const [r,c] of [[17,'#421331'],[16,'#f69437'],[15,'#ffe571'],[14,'#fcbe39'],[13,'#302041']]) oval(g,17,17,r,r,c);
  stroke(g,white,1,4,9,9,4,13,3);
});

function brickwork(g,w,h) {
  box(g,0,0,w,h,'#261932');
  const r=seed(144);
  for(let y=0;y<h;y+=6) {
    for(let x=y%12===0?0:-8;x<w;x+=16) {
      box(g,x,y,15,5,['#58273e','#50203d','#421d37','#47213a'][Math.floor(r()*4)]);
      box(g,x,y,15,1,'#662840');box(g,x+2,y+2,3,1,'#32152c50');
    }
  }
}
function tile(g,w,y) {
  // Enamel counter lip and two rows of tiles.
  box(g,0,y-2,w,2,'#431936');
  box(g,0,y,w,10,'#b64d4e');
  box(g,0,y,w,2,'#fd9872');box(g,0,y+3,w,2,'#ee6855');
  box(g,0,y+6,w,3,'#5b203a');box(g,0,y+7,w,1,'#ff9970');
  for(let j=y+9;j<g.canvas.height;j+=6) for(let x=0;x<w;x+=6) {
    const dark=((x+j-y-9)%12)!==0;
    box(g,x,j,6,6,dark?'#1c1530':'#63334e');
    box(g,x,j,6,1,dark?'#2c1d3b':'#783853');
  }
}
function awning(g,w,y) {
  for(let i=0;i<=w;i+=9) {
    const light=!!(i%18);
    const base=light?'#fcb274':'#d74345';
    box(g,i,y,9,4,base);box(g,i+1,y+4,7,2,base);
    box(g,i+1,y+6,7,1,light?'#aa5951':'#8f2041');
    box(g,i,y,9,3,light?'#ffe09d':'#fa6346');
    box(g,i+1,y+1,2,1,light?'#fff4c3':'#ff9467');
  }
}
// Hand-lettered neon signs use the same grid as the brickwork.
const glyphs={
  O:[14,17,17,17,17,17,14],P:[30,17,17,30,16,16,16],E:[31,16,16,30,16,16,31],N:[17,25,25,21,19,19,17],
  H:[17,17,17,31,17,17,17],F:[31,16,16,30,16,16,16],X:[17,17,10,4,10,17,17],
  L:[16,16,16,16,16,16,31],A:[14,17,17,31,17,17,17],T:[31,4,4,4,4,4,4],
  D:[30,17,17,17,17,17,30],I:[31,4,4,4,4,4,31],R:[30,17,17,30,20,18,17],
  S:[15,16,16,14,1,1,30],C:[15,16,16,16,16,16,15],
  1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30]
};
function words(g,text,x,y,color) {
  [...text].forEach((c,i)=>glyphs[c]?.forEach((row,j)=>{
    for(let bit=0;bit<5;bit++) if(row&(16>>bit)) box(g,x+6*i+bit,y+j,1,1,color);
  }));
}
function glow(g,x,y,r,c) {
  const light=g.createRadialGradient(x,y,0,x,y,r);
  light.addColorStop(0,c);light.addColorStop(1,c.slice(0,7)+'00');
  box(g,x-r,y-r,r*2,r*2,light);
}
function sign(g,text,x,y,a,b) {
  const w=text.length*6+8;
  box(g,x-2,y-1,w+4,21,ink);box(g,x,y,w,17,a);box(g,x+1,y+1,w-2,15,ink);
  box(g,x+2,y+2,w-4,13,b);box(g,x+3,y+3,w-6,11,'#311638');
  glow(g,x+w/2,y+9,round(w*.85),a+'4d');
  words(g,text,x+5,y+6,a);words(g,text,x+5,y+5,b);
}
function ferry(g,x,y) {
  box(g,x+1,y-4,22,4,'#ac4b56');box(g,x+2,y-1,20,2,'#4b3150');
  box(g,x,y-5,24,2,'#f5ae83');
  box(g,x+3,y-9,18,4,'#ad7080');box(g,x+4,y-11,16,2,'#633754');
  box(g,x+8,y-13,8,3,'#cb764a');box(g,x+12,y-15,1,3,ink);
  for(let i=0;i<5;i++) box(g,x+5+3*i,y-8,2,2,cream);
  box(g,x+4,y+3,9,1,'#f0996c');box(g,x+12,y+5,7,1,'#c06a68');
  for(let i=0;i<4;i++) box(g,x-4-i*5,y+1+(i%2)*2,5-i,1,'#afb6dc');
}
function skyline(g,w,y) {
  const r=seed(975);
  for(const c of ['#77405c','#482451','#291b42']) {
    let x=0;
    while(x<w) {
      const width=6+Math.floor(r()*12), top=y-round((.4+r())*(c==='#77405c'?26:16));
      box(g,x,top,width,y-top,c);
      box(g,x+2,top-2,4,2,c);
      for(let j=top+3;j<y;j+=4) for(let i=x+1;i<x+width-1;i+=3) {
        if(r()>.53) box(g,i,j,1,2,r()>.4?'#ed9367':'#775284');
      }
      x+=width+Math.floor(r()*4);
    }
  }
}
function bridge(g,w,y) {
  const a=round(w*.17),b=round(w*.57), height=Math.min(56,round(w*.22));
  const peak=y-height;
  for(const x of [a,b]) {
    box(g,x-2,peak-3,5,height+3,'#251833');
    box(g,x-1,peak,1,height,'#73526b');
    box(g,x-2,peak-4,1,1,coral);box(g,x+2,peak-4,1,1,coral);
    for(let i=y-18;i>=peak+3;i-=8)box(g,x-1,i,3,5,'#4f3465');
    box(g,x-4,y-6,9,7,'#2d1a39');
  }
  const deck=y-12;
  for(let x=0;x<=w;x++) {
    const v=(x-a)/(b-a),t=2*(v-Math.floor(v))-1;
    const z=round(peak+(1-t*t)*(height-17));
    box(g,x,z,1,2,'#29182e');
    if(!(x%5)) {
      box(g,x,z,1,deck-z,'#281b3c');box(g,x,z,1,1,'#faa369');
      box(g,x,deck-2,1,2,'#372039');box(g,x,deck-2,1,1,'#ffce77');
    }
  }
  box(g,0,deck,w,3,ink);box(g,0,deck,w,1,'#804456');
}

function harbour(g,w,top,bottom,mix) {
  if(mix){
    // Draw the scenery on the very same low-res grid as the hand-painted
    // sprites. The moving ferry passes in front of the boats in the distance.
    const height=bottom-top;
    g.save();
    g.translate(0,top);
    g.scale(.5,.5);
    // Frame the city end of the span from the neon booths rather than
    // repeating the Stand's full bridge in this narrower window.
    mix.draw(g,w*2,height*2,(_,a)=>a.coast('halifax',-w*2,0,w*4,height*2));
    g.restore();
    return top+round(height*.82);
  }
  const r=seed(5009);
  const h=bottom-top;
  const shore=round(bottom-Math.min(40,h*.23)),moon=round(w*.78),sky=round(top+h*.26);
  const night=g.createLinearGradient(0,top,0,shore);
  night.addColorStop(0,'#160f36');night.addColorStop(.46,'#3b2668');night.addColorStop(.82,'#96415f');night.addColorStop(1,'#fc8666');
  box(g,0,top,w,shore-top,night);
  for(let i=0;i<85;i++)box(g,r()*w,top+r()*h*.57,1,1,r()>.6?'#9d82cb':'#f9c892');
  const radius=Math.min(14,round(h*.11));
  glow(g,moon,sky,radius*3,'#fc9c787a');
  oval(g,moon,sky,radius,radius,'#f79c5f');
  oval(g,moon,sky-1,radius-1,radius-1,'#ffda87');
  oval(g,moon-1,sky-2,radius-2,radius-2,'#ffe7a3');
  for(let i=0;i<16;i++) {
    const x=Math.floor(r()*w),y=top+(r()*.32+.22)*h;
    box(g,x,y,round(r()*w*.17)+2,1,'#dc739263');
    box(g,x+3,y-1,round(r()*w*.1),1,'#dc739242');
  }
  if(h>85)skyline(g,w,shore);
  box(g,0,shore,w,bottom-shore,'#292052');
  for(let i=0;i<140;i++) {
    const x=r()*w;
    box(g,x,shore+r()*(bottom-shore),r()*6+1,1,
      Math.abs(moon-x)<10?'#ee906d':['#433468','#674170','#866095','#384276'][i%4]);
  }
  if(h>96)bridge(g,w,shore);
  return shore;
}

// Keep the side booths out of the five drop lanes on wide screens.
function lamp(g,x,y) {
  box(g,x-1,0,2,y,'#100e1d');
  box(g,x-3,y,6,4,'#401934');
  for(let j=1;j<=9;j++) {
    box(g,x-j-2,y+j+2,j*2+4,1,'#ea5352');
    box(g,x-j+1,y+j+2,2,1,'#ff8d62');
    box(g,x+j-2,y+j+2,4,1,'#aa304f');
  }
  oval(g,x,y+12,12,3,'#8f2848');oval(g,x,y+13,10,2,cream);
  box(g,x-2,y+14,5,2,white);
  glow(g,x,y+15,38,'#ff944358');
}
function bottle(g,x,y,sauce) {
  const c=sauce?'#efcd99':'#ea4746';
  box(g,x+3,y-24,2,5,coral);box(g,x+1,y-20,6,2,'#962642');
  box(g,x+1,y-18,6,17,c);box(g,x,y-16,8,16,c);
  box(g,x+1,y-11,6,6,'#ffd779');box(g,x+1,y-15,1,10,'#fff2cc');
  box(g,x+6,y-15,2,15,'#68273c66');
}
function stool(g,x,y) {
  box(g,x-4,y+4,8,60,ink);box(g,x-3,y+7,5,60,'#5a4160');box(g,x-2,y+7,1,50,'#805f75');
  oval(g,x,y+7,17,6,'#1a1229');oval(g,x,y+5,17,6,'#967580');
  oval(g,x,y+3,18,7,'#6c1f44');oval(g,x,y,18,6,'#bb3f4d');
  box(g,x-10,y-4,15,1,'#f48263');
}
// Neon tubes in the two booths. Each side shares the same circular housing.
function neon(g,x,y,anchor) {
  const tint=anchor?'#12c3ec':'#ff315c', core=anchor?'#acffff':'#ffcb9c';
  g.save();
  g.translate(x,y);
  glow(g,0,0,39,tint+'bb');
  for(const [r,c] of [[21,ink],[19,tint],[18,core],[17,'#301733']]) oval(g,0,0,r,r,c);
  glow(g,0,0,23,tint+'68');
  for(const [weight,c] of [[3,tint],[1,core]]) {
    g.save();
    if(weight===3)g.translate(-1,-1);
    if(anchor) {
      stroke(g,c,weight,0,-6,0,11,-6,9,-10,4,-10,2,-6,4);
      stroke(g,c,weight,0,11,6,9,10,4,10,2,6,4);
      stroke(g,c,weight,-6,-4,6,-4);
      stroke(g,c,weight,-2,-7,-3,-10,0,-12,3,-10,2,-7,0,-6,-2,-7);
    } else {
      stroke(g,c,weight,0,7,0,12);
      for(const side of [1,-1]) {
        g.save();
        g.scale(side,1);
        if(weight===3 && side===-1)g.translate(-2,0);
        stroke(g,c,weight,0,-12,3,-7,6,-8,4,-1,8,-4,9,-1,12,-1,7,4,8,7,0,6);
        g.restore();
      }
    }
    g.restore();
  }
  g.restore();
}
function shopWall(canvas) {
  const g=canvas.getContext('2d');
  const scale=3, w=canvas.width=round(innerWidth/scale),h=canvas.height=round(innerHeight/scale);
  const margin=round((innerWidth-610)/(2*scale));
  box(g,0,0,w,h,'#180f27');
  if(margin<=0) return;
  brickwork(g,w,h);
  const ledge=round(h*.74);
  tile(g,w,ledge);
  for(let side=0;side<2;side++) {
    g.save();
    if(side) {g.translate(w,0);g.scale(-1,1);}
    if(margin>40) {
      const x=round(margin/2),y=round(h*.36);
      lamp(g,x,round(h*.12));
      if(margin>60){
        if(h>130) neon(g,x,y+5,side);
        // Small stacks of paper cups and condiments on the counter.
        bottle(g,16,ledge,false);bottle(g,27,ledge,true);
        for(let i=0;i<4;i++) {
          box(g,4,ledge-6-i*3,10,6,'#e95644');box(g,3,ledge-7-i*3,12,2,cream);
        }
      }
      stool(g,x,ledge+round(h*.18));
    }
    box(g,margin-7,0,8,h,ink);box(g,margin-6,0,2,h,'#773455');
    box(g,margin-4,0,1,h,'#fc7873');
    g.restore();
  }
  box(g,0,0,w,h,'#110c294e');
}

function tray(g,x,y,width) {
  const left=round(x-width/2);
  box(g,left,y,width,6,ink);
  box(g,left+2,y+5,width-4,3,ink);
  box(g,left+1,y+1,width-2,4,'#805d81');
  box(g,left+3,y+5,width-6,2,'#c2989e');
  box(g,left+1,y+1,width-2,2,'#ffedc0');
  box(g,left+4,y+3,width-8,2,'#b14555');
  for(let j=left+5;j<left+width-5;j+=5) box(g,j,y+3,2,2,white);
}
function menu(g,w,h,mix) {
  harbour(g,w,0,99,mix);tile(g,w,99);
  for(const x of [0,w-13]) {
    box(g,x,0,13,98,ink);box(g,x+2,0,8,97,'#642043');box(g,x+6,0,2,97,'#bc4b53');
  }
  awning(g,w,0);
  for(const x of [20,45,163,188])box(g,x,3,1,14,ink);
  sign(g,'OPEN',17,15,'#ed3545','#fff1a7');
  sign(g,'LATE',160,15,'#0888af','#8bffed');
  for(const [x,y] of [[139,14],[80,20],[154,68],[53,39],[43,85],[159,42]]) star(g,x,y,3,cream);
  for(const [x,y,k] of [[28,54,'onion'],[42,74,'banana'],[179,53,'tomato'],[170,80,'lettuce']]) {
    box(g,x-5,y-15,1,4,'#ffa582');box(g,x+4,y-18,1,5,cream);
    stamp(g,sprites[k],x,y,22);
  }
  // A halo of light above the finished order.
  glow(g,w/2,67,65,'#ff994976');
  for(const x of [87,101,114]) {
    stroke(g,'#ffebbb8a',2,x,38,x+2,34,x-1,31,x+2,27);
  }
  oval(g,104,104,57,3,'#5b2233');
  tray(g,104,96,110);
  stamp(g,complete,w/2,67,112,60);
}
function finish(g) {
  tray(g,56,46,86);
  stamp(g,complete,56,25,84,45);
  for(const [x,y] of [[98,10],[10,24],[94,29],[24,7],[108,19]]) star(g,x,y,3,cream);
}
function paintOverlay(dest,w,h,draw) {
  const g=dest.getContext('2d');
  g.clearRect(0,0,dest.width,dest.height);
  g.save();
  g.imageSmoothingEnabled=false;
  g.drawImage(sheet(w,h,draw),0,0,dest.width,dest.height);
  g.restore();
}

function street(w,h,th,ty,mix) {
  let water;
  const canvas=sheet(w,h,g=>{
    water=harbour(g,w,th,ty,mix);
    tile(g,w,ty);
    // Window jamb, striped restaurant valance and lanes reflected in glass.
    for(const x of [0,w-4]) {
      box(g,x,th,4,ty-th,'#42193a');box(g,x+2,th,1,ty-th,'#9d4255');
    }
    box(g,0,th,w,ty-th,'#16143065');
    awning(g,w,th);
  });
  return {canvas,water};
}

function glints(g,w,th,ty,t,lessMotion) {
  // A few pulses landing on different beats, frozen for reduced-motion players.
  for(let i=1;i<6;i++) {
    const x=w*(i*.173),y=th+(ty-th)*(.11+(i*3%7)/21);
    const size=lessMotion?1:1+Math.max(0,round(Math.sin(t*2.5+i*2)*1.5));
    star(g,x,y,size,'#ffdca6ae');
  }
}
function progress(g,order,step,w,th,portion) {
  box(g,0,0,w,th,'#221033');
  box(g,0,0,w,1,'#ecd193');
  const px=Math.min(w*.1,th*.73);
  for(let i=0;i<order.length;i++) {
    const x=w-6-(4.5-i)*px,y=(th-2)/2;
    const tone=i===step?'#ffc641':i<step?'#218278':'#553554';
    box(g,x-px/2+1,y-px/2,px-2,px,tone);
    if(i<step){
      stroke(g,'#97f3c6',2,x-px*.25,y-1,x-px*.08,y+px*.16,x+px*.2,y-px*.2);
    } else stamp(g,sprites[order[i]],x,y,px*.87);
  }
  box(g,0,th-2,w,2,'#681b47');box(g,0,th-2,w*portion,2,gold);
}
function splash(g,data) {
  const {practice,served,streak,W,th,ingredient,pops,lessMotion}=data;
  g.textBaseline='middle';
  g.fillStyle='#ffc16d';
  g.font='bold '+round(Math.min(14,Math.max(11,W*.03)))+'px monospace';
  g.fillText(data.hint,W*.03,th*.31,W*.39);
  g.fillStyle='#fff3d5';
  g.font='bold '+round(Math.max(14,Math.min(22,W*.043)))+'px monospace';
  g.fillText(ingredient,W*.03,th*.65,W*.40);
  for(const p of pops) {
    g.globalAlpha=Math.min(1,(.76-p.t)*2);
    g.font='bold '+round(Math.max(16,W*.041))+'px monospace';
    const half=Math.min(W*.49,g.measureText(p.text).width*.5+6);
    const x=Math.max(half,Math.min(p.x,W-half)),y=p.y-(lessMotion?0:p.t*34);
    g.textAlign='center';
    g.lineWidth=5;g.strokeStyle='#160824';g.lineJoin='round';
    g.strokeText(p.text,x,y,W-12);g.fillStyle=p.color;g.fillText(p.text,x,y,W-12);
  }
}

function makePainter(mix) {
  let scene, buffer;
  return (ctx,data)=>{
    const {W,H,th,ty,size,items,ticket,step,stack,serving,pops,target,laneX,overTray,fallingY,elapsed,lessMotion,
           tray:player,flash,shake,practice,timeLeft}=data;
    // Keep a consistent low-res pixel grid, even at 2× display density.
    const w=round(Math.max(175,Math.min(272,W*.48))),h=round(H*w/W),sx=w/W,sy=h/H;
    const lip=round(ty*sy),header=round(th*sy),unit=size*sx;
    if(!buffer||buffer.width!==w||buffer.height!==h) {
      scene=street(w,h,header,lip,mix);
      buffer=sheet(w,h,()=>{});
    }
    const g=buffer.getContext('2d');
    g.drawImage(scene.canvas,0,0);
    glints(g,w,header,lip,elapsed,lessMotion);
    if(lip-scene.water>14) {
      g.globalAlpha=.72;
      ferry(g,lessMotion?w*.58:(elapsed*6+w*.58)%(w+30)-24,scene.water+11);
      g.globalAlpha=1;
    }
    if(target) {
      const x=laneX(target.lane)*sx, y=fallingY(target,size,ty)*sy;
      const aligned=overTray(target.lane);
      const light=aligned?'#bdffe4':'#ffcf55';
      box(g,x-unit*.58,y,unit*1.16,lip-y,aligned?'#5dfdd632':'#ffb64721');
      for(const sign of [-1,1]) box(g,x+sign*unit*.58,y,1,lip-y,aligned?'#68e5d167':'#ffbd4c5a');
      if(y+unit*.7<lip-6) stroke(g,light,2,x-4,lip-8,x,lip-5,x+4,lip-8);
    }
    const panWidth=player.w*sx;
    const pocketWidth=Math.min(player.w*.98,H*.286,133)*sx;
    tray(g,player.x*sx,lip,round(panWidth));
    if(stack.length) stamp(g,pocket(stack),player.x*sx,lip-pocketWidth*.265,pocketWidth,pocketWidth*.53);
    if(h-lip>=17) {
      for(let lane=0;lane<5;lane++) {
        const x=laneX(lane)*sx;
        const lit=overTray(lane);
        box(g,x-6,h-10,13,10,lit?gold:'#221033');
        words(g,String(lane+1),x-2,h-9,lit?ink:cream);
      }
    }
    for(const it of items) {
      const x=laneX(it.lane)*sx,y=fallingY(it,size,ty)*sy;
      if(it===target) {
        stamp(g,rim,x,y,unit*1.18);
        const glint=lessMotion?2:2+round(Math.sin(elapsed*7));
        star(g,x+unit*.41,y-unit*.39,glint,white);
      }
      stamp(g,sprites[it.key],x,y,unit*(it===target ? .83 : .88));
    }
    if(serving) {
      const t=serving.t/.6;
      g.globalAlpha=1-t;
      stamp(g,complete,serving.x*sx,lip-pocketWidth*.265-(lessMotion?0:t*68*sy),pocketWidth,pocketWidth*.53);
      g.globalAlpha=1;
    }
    if(!lessMotion) for(const pop of pops) {
      if(!pop.text.startsWith('+') || pop.t>.4) continue;
      for(let i=0;i<5;i++) {
        const dir=3.4+i*.64;
        star(g,pop.x*sx+Math.cos(dir)*(10+pop.t*44),pop.y*sy+Math.sin(dir)*pop.t*56,2-round(pop.t*4),gold);
      }
    }
    progress(g,ticket,step,w,header,data.portion);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    if(shake>0&&!lessMotion) ctx.translate(round(Math.sin(shake*150)*shake*16),0);
    ctx.drawImage(buffer,0,0,W,H);
    if(flash>0){ctx.fillStyle='rgba(255,90,79,'+flash*.42+')';ctx.fillRect(0,0,W,H);}
    data.drawCues(ctx,items.map(it=>({it,x:laneX(it.lane),y:fallingY(it,size,ty),size})));
    splash(ctx,data);
    ctx.restore();
  };
}

let styles,active;
export async function openShop(poster,receipt,mix) {
  function styleShop(){
    paintOverlay(poster,208,117,(g,w,h)=>menu(g,w,h,mix));
    active.paint=makePainter(mix);
    return active;
  }
  if(active) return styleShop();
  // If a download fails, no DOM class is applied and the first view stays playable.
  styles ||= new Promise((resolve,reject)=>{
    const link=document.createElement('link');
    link.rel='stylesheet';
    link.href=new URL('pixel-shop.css',import.meta.url);
    link.onload=resolve;
    link.onerror=()=>{styles=null;link.remove();reject(new Error('Counter styles unavailable'));};
    document.head.append(link);
  });
  await styles;
  const wall=document.createElement('canvas');
  wall.className='shop-wall';
  wall.setAttribute('aria-hidden','true');
  const paintWall=()=>shopWall(wall);
  paintWall();
  paintOverlay(receipt,112,56,finish);
  document.body.prepend(wall);
  document.body.classList.add('pixels');
  window.addEventListener('resize',paintWall);
  active={icon(g,key){
    g.imageSmoothingEnabled=false;
    g.drawImage(sprites[key],0,0,96,96);
  },close(){
    window.removeEventListener('resize',paintWall);
    wall.remove();
    document.body.classList.remove('pixels');
    active=null;
  }};
  return styleShop();
}
