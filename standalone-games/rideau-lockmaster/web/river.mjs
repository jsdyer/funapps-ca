// Postcard view across the cut. Draw the far bank once per passage, then
// animate the three pools, mitre gates and launch independently.
export function river(canvas) {
  const c=canvas.getContext('2d');
  const still=matchMedia('(prefers-reduced-motion: reduce)');
  const scale=Math.min(devicePixelRatio||1,2);
  const w=720,h=388;
  canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  c.scale(scale,scale);
  const bank=document.createElement('canvas');
  bank.width=canvas.width;bank.height=canvas.height;
  const box=(x,y,w,h,colour)=>{c.fillStyle=colour;c.fillRect(x,y,w,h);};
  const disc=(x,y,r,colour)=>{c.fillStyle=colour;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill();};
  function poly(colour,...points) {
    c.fillStyle=colour;c.beginPath();
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();
  }
  function fade(y1,y2,a,b) {
    const g=c.createLinearGradient(0,y1,0,y2);g.addColorStop(0,a);g.addColorStop(1,b);return g;
  }
  const dark='#163546',cream='#fff0c4',brick='#bd4636';
  const themes=[
    ['#85cec9','#fff4c8','#fff5b8','#60958a','#347666','#315a55'],
    ['#86bdd3','#f9db9d','#fff2c2','#c89a51','#b35d37','#554f43'],
    ['#565485','#f09669','#ffe2a5','#935a67','#5d4c6d','#273752']
  ];
  function scenery(stage) {
    const [sky,haze,sun,hill,trees,shade]=themes[stage];
    box(0,0,w,h,fade(0,150,sky,haze));
    disc([126,567,493][stage],[57,43,84][stage],33,sun);
    for(const [x,y] of [[25,48],[62,41],[394,50],[439,44],[611,76],[640,68]]){
      box(x,y,69,5,'#fff2d379');
    }
    poly(hill,[0,83],[67,94],[140,88],[211,112],[339,105],[459,119],[554,108],[691,68],[720,68],[720,172],[0,172]);
    for(let i=0;i<42;i++){
      const x=18*i,y=134+Math.sin(i*.53)*10;
      const a=30+Math.cos(i*1.8)*15;
      if(i%3) poly(trees,[x-15,y+5],[x,y-a],[x+15,y+5]);
      else disc(x,y-9,a*.6,trees);
    }
    if(stage!==1) {
      // An Ottawa silhouette, complete with copper roof and clock.
      box(215,92,165,45,'#c28e62');
      poly(shade,[205,94],[229,73],[368,73],[390,94]);
      for(let i=0;i<12;i++) box(220+i*13,100,6,12,stage===2?cream:dark);
      for(const x of [224,358,284]){
        const cy=x===284?49:81;
        box(x,cy,28,126-cy,'#d9a86c');
        box(x,cy+23,28,4,shade);
        poly(shade,[x-4,cy],[x+14,cy-33],[x+32,cy]);
        box(x+13,cy-41,2,17,shade);
        if(cy===49){disc(x+14,cy+12,10,shade);disc(x+14,cy+12,8,cream);box(x+13,cy+6,2,8,dark);box(x+14,cy+12,5,2,dark);}
      }
    }else{
      for(const [x,y,col] of [[90,104,brick],[210,86,'#e5c180'],[296,108,cream],[363,97,brick]]){
        box(x,y,66,51,col);box(x+40,y-31,10,22,shade);
        poly(shade,[x-9,y],[x+7,y-21],[x+51,y-21],[x+74,y]);
        for(let i=0;i<3;i++)box(x+9+18*i,y+7,9,14,dark);
      }
    }
    for(const x of [0,18,49,174,337,383,415,504,626,662,686,719]){
      const size= x<50||x>660 ? 74:41;
      for(let k=0;k<3;k++){
        const y=147-k*size*.28;
        poly(shade,[x-size*.33,y],[x,y-size*.81],[x+size*.33,y]);
      }
    }
    box(533,104,74,44,cream);box(585,76,11,24,brick);
    poly(brick,[524,108],[542,83],[590,83],[616,108]);
    box(543,115,16,33,dark);box(568,115,25,17,dark);box(579,115,3,17,cream);
    box(616,40,3,110,dark);box(619,43,46,24,'#d92d23');box(630,43,24,24,'#fff9df');
    poly('#d92d23',[642,46],[645,52],[648,50],[647,55],[651,54],[649,60],[643,60],[642,64],[641,60],[635,60],[633,54],[637,55],[636,50],[639,52]);
    for(const [x,y] of [[362,30],[391,20],[411,31]])poly(dark,[x-10,y-4],[x-3,y-3],[x,y],[x+4,y-3],[x+11,y-4],[x,y+4]);
    box(0,141,720,8,'#d1b578');box(0,149,720,240,'#665851');
    for(let row=0;row<14;row++)for(let i=-1;i<13;i++){
      box(i*61+row%2*30,150+row*17,59,15,['#967b63','#af8765','#a58968','#96785f'][(i+row*7+5)%4]);
    }
    bank.getContext('2d').drawImage(canvas,0,0);
  }
  const surface=n=>337-40*n;
  function pool(x,width,n){
    const y=surface(n);
    box(x,y,width,h-y,fade(y,h,'#288a99','#15425e'));
    box(x,y,width,5,'#c0f2de');
    for(let i=0;i<14;i++){
      box(x+10+i*67%(width-60),y+10+i*13,15+i%4*9,3,i%3?'#90dacf55':'#f2eaba88');
    }
  }
  function door(x,open) {
    const y=130+open*231;
    box(x-13,y,26,261,dark);
    for(let i=0;i<13;i++)box(x-9,y+20*i+4,18,18,'#754735');
    box(x-16,y-4,32,11,'#f4cb79');
    for(let i=0;i<4;i++)box(x-12,y+22+i*69,24,7,'#9faaaa');
  }
  function boat(x,y){
    c.save();c.translate(x,y);
    box(-47,-54,4,55,dark);poly(brick,[-47,-54],[-75,-44],[-47,-36]);
    box(-32,-51,61,40,cream);box(-42,-58,76,8,brick);
    for(const x of [-26,-8,10])box(x,-45,14,18,dark);
    box(5,-73,11,16,dark);box(2,-74,17,4,brick);
    poly(dark,[-69,-23],[34,-23],[76,-31],[52,9],[-52,9]);
    poly('#e45a39',[-65,-19],[34,-19],[70,-26],[54,-1],[-54,-1]);
    for(const x of [-39,-21,29])disc(x,-10,4,cream);
    box(-65,6,131,4,'#9fe4dc');
    c.restore();
  }
  function frame(a){
    c.drawImage(bank,0,0,w,h);
    pool(0,214,a.entry);pool(214,292,a.water);pool(506,214,a.exit);
    door(214,a.left);door(506,a.right);
    // The gauge's ticks match the actual pool heights.
    box(464,163,23,193,dark);
    for(let i=0;i<5;i++) {
      box(457,surface(i),17,4,cream);
      if(Math.abs(a.water-i)<.08)disc(477,surface(i)+2,6,'#ffcc58');
    }
    boat(a.x,surface(a.boatLevel));
  }
  let id,previous;
  return (p,s,stage,reset=false)=>{
    cancelAnimationFrame(id);
    if(reset||!previous)scenery(stage);
    const next={...p,boatLevel:[p.entry,s.water,p.exit][s.boat],water:s.water,left:Number(s.gate==='entry'),right:Number(s.gate==='exit'),x:[108,360,611][s.boat]};
    if(!previous || reset || still.matches){previous=next;frame(next);return;}
    const old=previous,start=performance.now(),duration=old.x===next.x?220:430;
    function paint(t){
      const ratio=Math.max(0,Math.min(1,(t-start)/duration)),ease=ratio*ratio*(3-2*ratio);
      previous={...next};
      for(const key of ['x','water','left','right','boatLevel'])previous[key]=old[key]+(next[key]-old[key])*ease;
      frame(previous);
      if(ratio<1)id=requestAnimationFrame(paint);
    }
    id=requestAnimationFrame(paint);
  };
}
