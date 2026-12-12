// Paint at native pixel resolution. The landscape changes with the shift,
// while the pan, fire, wood pile, weather and bottles show the current turn.
const width = 480, height = 270, tau = 2 * Math.PI;
const palettes = [
  ['#71699a', '#ef8a76', '#ffd38e', '#ffe9b8', '#b37a81', '#816486', '#4b5578', '#fbdfbf', '#d2b8bb', '#997e9b'],
  ['#464e84', '#a8618c', '#f3a279', '#ffc68c', '#945c7b', '#635580', '#3b4768', '#f6d6bf', '#b6a3b6', '#746f99'],
  ['#1b2f52', '#3f507e', '#88638d', '#c97b87', '#775a84', '#474575', '#253959', '#b0c8d9', '#8296ba', '#535e90']
];

function brush(c) {
  const rect = (x, y, w, h, colour) => {
    c.fillStyle = colour;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  function line(x, y, u, v, colour, thick = 1) {
    const n = Math.ceil(Math.max(Math.abs(x - u), Math.abs(y - v), 1));
    for (let i = 0; i <= n; i++) rect(x + (u - x) * i / n, y + (v - y) * i / n, thick, thick, colour);
  }
  // Scan conversion keeps the skyline and diagonal roof edges crisp.
  function shape(points, colour) {
    const ys = points.map(([, y]) => y);
    for (let y = Math.min(...ys); y < Math.max(...ys); y++) {
      const xs = [];
      points.forEach(([x1, y1], i) => {
        const [x2, y2] = points[(i + 1) % points.length];
        if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) {
          xs.push(Math.round(x1 + (x2 - x1) * (y - y1) / (y2 - y1)));
        }
      });
      xs.sort((a,b) => a-b);
      for (let i = 0; i + 1 < xs.length; i += 2) rect(xs[i], y, xs[i+1] - xs[i], 1, colour);
    }
  }
  function oval(x, y, w, h, colour) {
    for (let j = -h; j <= h; j++) {
      const dx = Math.round(w * Math.sqrt(1 - (j / h) ** 2));
      rect(x - dx, y + j, dx * 2 + 1, 1, colour);
    }
  }
  function leaf(x, y, s, colour) {
    const half = [[0,-9],[2,-5],[4,-6],[3,0],[6,-3],[6,-1],[9,-1],[8,1],[9,2],[4,5],[5,7],[1,6],[1,9]];
    shape([...half, ...half.slice().reverse().map(([a,b]) => [-a,b])]
      .map(([a,b]) => [x+Math.round(a*s), y+Math.round(b*s)]), colour);
  }
  function glow(x, y, size, start) {
    const gradient = c.createRadialGradient(x,y,1,x,y,size);
    gradient.addColorStop(0,start);
    gradient.addColorStop(1,'#f39a4200');
    rect(x-size,y-size,size*2,size*2,gradient);
  }
  return {rect, line, shape, oval, leaf, glow};
}

function landscape(stage) {
  const art = document.createElement('canvas');
  art.width = width;
  art.height = height;
  const c = art.getContext('2d');
  const {rect, line, shape, oval, leaf, glow} = brush(c);
  const [sky, mid, horizon, cloud, hill, far, forest, snow, shade, shadow] = palettes[stage];
  const dark = '#25263e';
  let seed = 39471;
  const random = n => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 4294967296 * n);
  };
  const gradient = c.createLinearGradient(0,0,0,120);
  gradient.addColorStop(0,sky);
  gradient.addColorStop(.61,mid);
  gradient.addColorStop(1,horizon);
  rect(0,0,width,height,gradient);
  if (stage === 2) {
    for (let k = 0; k < 125; k++) rect(random(width),random(84),1,1,'#fffad4');
    oval(355,42,15,15,'#fff3c3');
    oval(361,37,14,14,'#303f68');
  } else {
    const sunY = 56+stage*23;
    glow(359,sunY,60,'#fff59dcc');
    oval(359,sunY,21,21,'#fff5bf');
  }
  for (let k = 0; k < 24; k++) {
    const x=random(width), y=12+random(80), w=10+random(56);
    rect(x,y,w,2,cloud+'92');
    rect(x+4,y-3,w*.56,3,cloud+'52');
    rect(x-14,y+4,w/3,1,cloud+'85');
  }
  for (let k = 0; k < 3; k++) {
    const y = 105 + k*16;
    const colour = [hill,far,forest][k];
    for (let x=0; x<width; x++) {
      const top = y + Math.sin((x + k*59) / 34) * 8 + Math.sin(x / 16) * 3 + random(3);
      rect(x,top,1,172-top,colour);
      if (x % 4 === 1) {
        const h = random(6+k*5)+2;
        shape([[x-3,top+2],[x,top-h],[x+3,top+2]], colour);
      }
    }
  }
  rect(0,150,width,120,shade);
  shape([[0,155],[81,148],[187,162],[325,158],[404,144],[480,148],[480,270],[0,270]],snow);
  shape([[0,160],[102,174],[175,179],[82,188],[274,208],[0,225]],shade);
  shape([[480,152],[310,163],[397,165],[270,181],[480,201]],shade);
  shape([[0,239],[276,221],[480,237],[480,270],[0,270]],shade);
  for (let i=0; i<235; i++) rect(random(width),155+random(115),1+random(13),1,random(3)?snow:shade);

  function pine(x, ground, h, colour, highlights) {
    const y=ground-h;
    rect(x-2,ground-16,4,16,colour);
    for(let i=0; i<5; i++) {
      const y0 = y + h * i * .15, y1=y0 + h*.32;
      const w=Math.round(h*(.095+i*.026));
      shape([[x,y0],[x+w,y1],[x+w*.35,y1-2],[x+w*.65,y1+2],[x,y1],[x-w,y1+2]],colour);
      if(highlights) {
        shape([[x,y0],[x-w,y1-2],[x-w*.28,y1-6],[x-1,y0+h*.19],[x+w*.6,y1-6]],highlights);
        rect(x-w+2,y1-2,Math.floor(w*.4),1,snow);
      }
    }
  }
  for (let i=0; i<30; i++) pine(random(width),153+random(8),20+random(43),forest,null);
  for (const [x,y,h] of [[10,164,116],[55,157,63],[93,159,89],[329,151,58],[378,149,69],[410,149,110],[461,154,85]]) {
    pine(x,y,h,'#28425a',shadow);
  }
  // A curving set of tracks leading up to the door.
  for(let j=0; j<12; j++) {
    const x=135+Math.sin(j*.65)*12;
    rect(Math.round(x),181+j*6,5,3,shadow);
    rect(Math.round(x+10),184+j*6,5,3,shadow);
  }
  // Sugar house. Siding and window sills follow the two wall planes.
  oval(215,179,142,10,shade);
  shape([[90,124],[147,66],[213,123],[214,181],[90,181]],'#7d3236');
  for(let j=0;j<11;j++) {
    const w=Math.min(59,7+j*6);
    rect(149-w,77+j*5,w*2,4,'#ac4d38');
  }
  rect(90,126,124,54,'#a53a30');
  for(let x=92;x<213;x+=5) {
    rect(x,127,2,53,'#c85736');
    rect(x+3,130,1,50,'#742935');
  }
  shape([[214,121],[328,115],[328,170],[214,181]],'#69283a');
  for(let x=218;x<327;x+=5) {
    const d = Math.floor((x-215)/11);
    rect(x,125-d,2,54,'#8d3333');
  }
  line(213,179,330,168,dark,3);
  rect(88,179,126,3,dark);
  for(const x of [89,210,327]) rect(x,x===327?116:124,4, x===327?53:56,'#e99a60');
  function windowAt(x,y,w,h) {
    rect(x-3,y-3,w+6,h+6,dark);
    rect(x-2,y-2,w+4,h+4,'#f5b267');
    rect(x-1,y-1,w+2,h+2,'#672d33');
    rect(x,y,w,h,'#ffb345');
    rect(x,y,w,h*.45,'#ffe598');
    glow(x+w/2,y+h/2,24,'#f8983f66');
    rect(x+Math.floor(w/2)-1,y,2,h,'#913d32');
    rect(x,y+Math.floor(h/2),w,2,'#913d32');
    rect(x-4,y+h+2,w+8,3,snow);
    rect(x-3,y+h+5,w+6,2,shade);
  }
  windowAt(103,143,15,18);
  windowAt(173,143,21,18);
  for(let i=0;i<3;i++) windowAt(228+i*34,136-i*3,20,19);
  rect(128,134,34,47,dark);
  rect(131,136,28,45,'#573039');
  windowAt(136,141,17,13);
  rect(154,164,3,3,'#ffbf60');
  rect(125,179,39,2,'#f9b673');
  rect(121,182,47,2,'#684451');
  rect(119,184,51,2,snow);
  // Overhanging snow on the roof.
  shape([[146,67],[266,57],[343,116],[206,129]],'#503344');
  shape([[146,64],[267,55],[340,111],[208,122]],shade);
  shape([[142,60],[267,51],[340,109],[273,107],[203,118]],snow);
  for(let i=0;i<26;i++) rect(175+random(90),68+random(25),random(17)+2,1,shade);
  for(let i=0;i<20;i++) rect(215+i*6,116-i*.4,3,random(8)+3,snow);
  line(78,128,146,65,dark,6);
  line(146,65,217,128,dark,6);
  line(77,124,146,60,snow,5);
  line(146,60,219,124,snow,5);
  line(81,130,146,69,'#df864e',2);
  line(147,69,216,130,'#df864e',2);
  oval(148,105,16,16,'#6b2c36');
  oval(148,105,14,14,'#ffda8b');
  leaf(148,105,1.25,'#ba3724');
  rect(232,39,24,43,dark);
  rect(234,39,20,41,'#9b4739');
  for(let j=0;j<7;j++){
    rect(234,41+6*j,20,1,'#643344');
    rect(237+(j%2)*8,42+6*j,1,5,'#733440');
  }
  rect(229,35,30,6,dark);
  rect(228,32,31,4,snow);
  rect(232,30,18,3,snow);
  for(let i=0;i<17;i++) rect(91+random(112),179+random(5),random(10)+4,2,snow);

  function maple(x, ground, sign) {
    const tx = dx => x + sign * dx;
    const bark = '#422d40';
    const branch = (a,b,d,e,t) => line(tx(a),b,tx(d),e,bark,t);
    for(const [a,b,d,e,t] of [[0,98,32,52,9],[27,58,42,17,5],[34,48,84,27,4],
      [65,33,79,8,3],[78,13,97,0,2],[80,30,119,26,2],[31,60,61,51,3],
      [58,52,78,41,2],[42,17,32,-5,3],[34,46,19,21,3],[23,26,22,2,2],
      [3,125,-31,57,10],[-21,76,-45,65,5],[-27,64,-19,15,4],[-23,37,-48,20,2],
      [0,64,-6,14,8],[3,49,16,-6,4],[-7,29,-19,-2,3]]) branch(a,b,d,e,t);
    for(let y=0; y<ground; y++){
      const w=2+Math.floor(y/13)+Math.max(0,y-ground+18);
      const centre=tx(Math.round(5*Math.sin(y/38)));
      rect(centre-w,y,w*2+1,1,bark);
      rect(centre+sign*(w-5),y,4,1,'#8b4850');
      rect(centre-sign*(w-1),y,3,1,dark);
      if(y>70 && random(4)) rect(centre+random(8)-4,y,2,random(11)+2,'#633b43');
    }
    line(tx(39),44,tx(82),26,snow,2);
    line(tx(86),27,tx(116),24,snow,2);
    line(tx(34),57,tx(59),49,snow,2);
    oval(x-6,ground,33,4,snow);
    // Tin sap pails on the trunks.
    const px=tx(5), py=ground-54;
    line(px-10,py+13,px,py,dark,2);
    line(px,py,px+10,py+13,dark,2);
    shape([[px-13,py+13],[px+13,py+13],[px+10,py+37],[px-10,py+37]],dark);
    shape([[px-11,py+13],[px+11,py+13],[px+8,py+35],[px-8,py+35]],'#809ca9');
    rect(px-6,py+15,4,20,'#e2e9dc');
    rect(px+6,py+15,2,18,'#3b596f');
    rect(px-14,py+12,28,4,dark);
    rect(px-13,py+12,26,2,'#cdd9ce');
    rect(px-2,py-2,4,5,'#ecad5f');
  }
  maple(29,206,1);
  maple(456,193,-1);
  // A rough bench, visible even before the first bottle.
  rect(0,241,151,29,'#392835');
  rect(0,248,148,22,shadow);
  rect(7,247,11,23,'#733942');
  rect(126,247,11,23,'#733942');
  rect(0,233,154,10,'#5d3840');
  rect(0,233,153,4,'#d38351');
  rect(0,239,146,2,'#995242');
  oval(323,250,125,9,shadow);
  // The cast iron evaporator, brass trim and spout.
  rect(267,190,129,57,dark);
  rect(270,193,123,50,'#444055');
  rect(267,243,10,10,dark);
  rect(385,243,10,10,dark);
  rect(275,201,67,39,dark);
  rect(279,205,59,31,'#4b2431');
  rect(348,202,39,38,dark);
  rect(350,204,35,33,'#594650');
  for(let j=0;j<4;j++) rect(355,210+j*6,25,3,dark);
  rect(260,175,139,21,'#29253a');
  rect(261,176,137,16,'#bd5e35');
  rect(262,178,5,13,'#f7bd64');
  rect(275,178,2,13,'#f59645');
  rect(378,178,18,13,'#7c3036');
  rect(256,172,147,6,dark);
  rect(257,173,145,2,'#ffb85a');
  rect(392,206,23,8,dark);
  rect(409,209,8,12,dark);
  rect(393,206,20,3,'#e9a94f');
  rect(408,208,5,11,'#b46434');
  rect(401,199,4,8,dark);
  rect(396,197,15,5,'#df5836');
  // A small collecting tin under the spout.
  shape([[402,233],[425,233],[423,250],[404,250]],dark);
  rect(405,235,16,13,'#778699');
  rect(407,235,4,13,'#ccdbcf');
  rect(416,235,4,13,'#506173');
  rect(401,231,25,4,dark);
  rect(403,231,21,2,'#bdac96');
  return art;
}

export function grove(board) {
  const c = board.getContext('2d');
  const {rect, line, shape, oval, leaf, glow} = brush(c);
  let stage, still;
  return function paint(state, time) {
    const period = Math.min(2, Math.floor(state.turn / 5));
    if (stage !== period) {
      stage = period;
      still = landscape(stage);
    }
    c.drawImage(still, 0, 0);
    const wind = state.winds[state.turn] || 0;
    for(let i=0;i<5;i++){
      const y=(i*9+time*5)%47;
      const x=244+Math.sin(y*.18)*4+y*(wind*.55+.32);
      oval(Math.round(x),Math.round(28-y),6+Math.floor(y/5),5,'#fff2cf88');
    }
    for(let i=0;i<50;i++){
      const x=(i*103+time*(5+wind*22)+12*Math.sin(i*42+time*.4)+width)%width;
      const y=(i*17+time*(10+i%5))%height;
      rect(x,y,i%2+1,2,'#fff9debd');
    }
    for (let i=0; i<state.logs; i++) {
      const layer=i>4?2:i>2?1:0;
      const x=176+layer*9+(i-(layer===2?5:layer===1?3:0))*18, y=241-layer*15;
      shape([[x,y-9],[x+26,y-17],[x+32,y-4],[x,y+9]],'#55313c');
      line(x+3,y-8,x+25,y-15,'#b46544',4);
      oval(x,y,10,10,'#472d3c');
      oval(x,y,8,8,'#f1b36a');
      oval(x,y,5,5,'#b4603f');
      oval(x,y,4,4,'#ed9b50');
      rect(x-1,y-1,3,3,'#934a39');
    }
    for(let i=0; i<state.bottles; i++){
      const x=16+33*i;
      rect(x-6,192,13,14,'#4c2532');
      rect(x-7,192,15,5,'#b72e29');
      rect(x-6,193,12,1,'#ffb850');
      shape([[x-5,200],[x+6,200],[x+14,207],[x+14,232],[x-13,232],[x-13,207]],'#452333');
      rect(x-11,207,23,23,'#9e3d22');
      rect(x-9,208,3,20,'#fc9e32');
      rect(x-8,211,17,14,'#ffe7a0');
      leaf(x,218,.69,'#b63329');
    }
    const ready = state.syrup >= 65 && state.syrup <= 85;
    const syrup = ready ? '#ffae27' : state.syrup > 85 ? '#9c3f26' : '#edcb87';
    rect(260,169,138,4,'#523041');
    rect(262,169,134,3,syrup);
    if (ready) {
      glow(331,170,53,'#fe9a4177');
      const drop = Math.round(time*21%9);
      oval(412,223+drop,2,3,'#d7791d');
      rect(403,231,21,2,'#ffbb3f');
    }
    for(let i=0; i<Math.ceil(state.heat/2); i++) {
      const x=267+Math.floor(124*(i+1)/(Math.ceil(state.heat/2)+1));
      for(let j=0; j<7;j++){
        const dy=(j*6+time*12+i*9)%43;
        const drift=Math.sin((dy+time*5)*.2)*4;
        oval(Math.round(x+drift+dy*wind*.25),Math.round(165-dy),2+Math.round(dy*.085),4,'#fff6ddac');
      }
      rect(x+2,167+2*Math.sin(i+time*3),3,2,'#fff0ae');
    }
    glow(310,227,40+state.heat*2,'#ff6f2377');
    for(let i=0; i<8; i++){
      const x=281+i*7, n=Math.floor(6+state.heat+8*(.5+.5*Math.sin(i*7+time*6)));
      shape([[x,234],[x+2,234-n],[x+6,227],[x+8,234]],'#e95117');
      shape([[x,234],[x+3,237-n],[x+7,234]],'#ffb12b');
      rect(x,232,6,3,'#ffeb87');
    }
    rect(278,234,60,3,'#231f33');
    for(let i=0;i<5;i++) rect(285+i*11,228,2,7,'#231f33');
  };
}
