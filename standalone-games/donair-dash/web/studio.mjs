// One take-out window for all Studio looks. The shift owns the ingredients,
// plate position, order, timing, catches and labels. The stand only observes.
import {createStudio} from '/arcade/studio.mjs';

// The original cameras only need scenery when a player chooses a mix.
// Stamp it once into their existing backdrop or menu canvas. Leave ingredients,
// labels, lane coordinates and the 16-bit cabinet's sprite grid to each camera.
export function shopArt(look) {
  function draw(ctx,w,h,paint) {
    createStudio().draw(ctx,w,h,look,paint);
  }
  function wharf(ctx,w,h,top,lip,poster=false) {
    draw(ctx,w,h,(c,a)=>{
      // Classic looks straight across the harbour from the open boardwalk.
      // Point down the Narrows from the opposite quay, with the two
      // bridge towers and the little ferry below the bunting.
      c.save();
      c.translate(w,0);
      c.scale(-1,1);
      a.coast('halifax',0,top,w,lip-top);
      c.restore();
      const size=Math.min(w*.058,(lip-top)*.083);
      const y=x=>top+size*(.22+Math.sin(x/w*Math.PI)*.72);
      const flags=Array.from({length:17},(_,i)=>[w*i/16,y(w*i/16)]);
      a.line(flags,a.ink,2);
      for(let i=0;i<16;i++){
        const x=w*(i+.5)/16, d=size*.38;
        a.poly([[x-d,y(x-d)],[x+d,y(x+d)],[x,y(x)+size*.83]],
          [a.red,a.cream,a.teal,a.gold][i%4]);
      }
      a.rect(0,lip,w,h-lip,a.ink);
      a.rect(0,lip,w,7,a.gold);
      a.rect(0,lip+6,w,4,'#a15737');
      if(!poster){
        c.fillStyle=look.time==='night'?'#0e163528':'#0a18384a';
        c.fillRect(0,top,w,lip-top);
      }
    });
  }
  return {draw,wharf,look};
}

// Scalloped canvas valance, yellow bulbs and whitewashed window jambs.
function windowFrame(a, w, h, top, lip, poster=false) {
  a.coast('halifax',0,top,w,lip-top);
  const band=Math.min(w/(poster?13:11),(lip-top)*.11);
  const jamb=Math.min(w*.029,band*.58);
  for(const x of [0,w-jamb]){
    a.rect(x,top,jamb,lip-top,a.teal);
    a.rect(x+jamb*.32,top,jamb*.28,lip-top,a.cream);
    for(const y of [top+band*1.4,lip-band*.64]) a.oval(x+jamb/2,y,jamb*.24,jamb*.24,a.gold);
  }
  const n=poster?13:11, stripe=w/n;
  for(let i=0;i<n;i++){
    const x=stripe*i;
    const y=top+band*.43;
    const fabric=i%2?a.cream:a.red;
    a.poly([[x,top],[x+stripe,top],[x+stripe,y],[x+stripe*.91,y+band*.19],
      [x+stripe*.72,y+band*.33],[x+stripe*.5,y+band*.37],[x+stripe*.28,y+band*.33],
      [x+stripe*.09,y+band*.19],[x,y]],fabric);
    if(i%2===0){
      a.oval(x+stripe*.5,y+band*.27,band*.12,band*.12,a.gold);
      a.oval(x+stripe*.5,y+band*.25,band*.07,band*.07,'#fff9c7');
    }
  }
  a.rect(0,lip,w,h-lip,a.navy);
  const plank=(h-lip)*.55;
  a.rect(0,lip,w,plank,'#b66036');
  a.rect(0,lip,w,plank*.15,'#ffd689');
  a.rect(0,lip+plank*.75,w,plank*.25,'#713b35');
  for(let k=1;k<8;k++) {
    const x=w*k/8;
    a.line([[x,lip],[x,lip+plank*.75]],'#733a31',Math.max(1,plank*.055));
  }
}

// An enamel-red takeaway basket with a folded check-paper liner.
function basket(c,a,x,y,w,h){
  c.save();
  c.translate(x,y);
  a.oval(0,h*.92,w*.48,h*.27,'#0a1c344d');
  a.poly([[-w*.49,0],[-w*.57,-h*.69],[-w*.13,-h*.37],[w*.32,-h*.53],
    [w*.54,-h*.83],[w*.45,0]],a.cream);
  a.poly([[-w*.52,-h*.03],[w*.52,-h*.03],[w*.43,h*.85],[-w*.43,h*.85]],a.red);
  a.rect(-w*.545,-h*.14,w*1.09,h*.34,a.cream);
  c.fillStyle=a.cream;
  for(let i=-6;i<=6;i++) c.fillRect(i*w/15-w*.02,h*.38,w*.04,h*.31);
  c.restore();
}

// The take-out sign is drawn independently of a running shift, so the
// gallery can show the exact same scene without loading or starting a game.
function menu(c,a){
  windowFrame(a,832,468,0,375,true);
  // Two enamel shakers at the back of the counter and a striped soda cup.
  a.poly([[656,241],[756,241],[740,388],[671,388]],a.cream);
  a.poly([[666,274],[751,274],[748,298],[669,298]],a.red);
  a.poly([[668,321],[748,321],[745,346],[671,346]],a.red);
  a.line([[711,236],[726,166],[769,151]],a.red,11);
  a.rect(651,229,110,14,a.cream);
  for(const [x,y,fill] of [[106,295,a.cream],[156,307,a.gold]]){
    a.poly([[x-14,y],[x+14,y],[x+23,y+79],[x-23,y+79]],fill);
    a.rect(x-17,y-11,34,17,a.teal);
    for(let i=-1;i<=1;i++) a.oval(x+9*i,y-3,2.6,2.6,a.cream);
  }
  basket(c,a,416,378,389,55);
  c.save();c.translate(416,372);
  a.oval(0,-64,185,69,'#efb860','#973e21',5);
  a.oval(0,-73,164,53,'#86462e');
  for(const [x,y,r] of [[-91,-99,.15],[50,-123,.22],[103,-92,-.3],[-47,-122,-.25],[-14,-79,.23],[69,-68,-.19]]){
    c.save();c.translate(x,y);c.rotate(r);
    a.poly([[-59,-7],[-31,-23],[23,-17],[46,-27],[63,2],[46,11],[8,4],[-49,17]],'#98532d','#6d3424',4);
    a.line([[-52,-5],[-31,-17],[21,-11],[44,-20]],'#cc8757',5);
    c.restore();
  }
  // Diced tomato, white onion and the unmistakable zigzag of sweet sauce.
  for(const [x,y,r,tomato] of [[-125,-107,.3,1],[-68,-132,-.3],[-23,-148,.25,1],[25,-126,.4],[75,-137,.26,1],
      [120,-100,-.4],[-74,-85,-.5,1],[-102,-81,.2],[0,-92,.6,1],[87,-85,-.12,1]]){
    c.save();c.translate(x,y);c.rotate(r);
    const d=tomato?32:26;
    a.rect(-d/2,-d/2,d,d,tomato?'#f14527':'#fffaf1',tomato?'#a33324':'#d2c1ac',4);
    a.rect(-d/3,-d/3,d*.38,d*.24,tomato?'#ff9a56':'#e2dae5');
    c.restore();
  }
  c.lineJoin=c.lineCap='round';
  const drizzle=[[-113,-101],[-34,-142],[-71,-74],[39,-121],[4,-69],[102,-116]];
  a.line(drizzle,'#60311c73',26);a.line(drizzle,'#fffffa',19);
  a.poly([[-162,-158],[-132,-111],[-74,-68],[0,-56],[76,-70],[130,-103],[166,-157],
    [188,-94],[176,-52],[120,-24],[56,-12],[-48,-12],[-119,-25],[-171,-54],[-188,-91]],'#ffde98','#a85d31',5);
  for(const dir of [-1,1]){
    c.save();c.scale(dir,1);
    for(const [x,y] of [[158,-78],[137,-57],[107,-49],[62,-32]]) a.oval(x,y,8,4,'#d59346');
    c.restore();
  }
  c.restore();
  // Flare marks echo the shape of the valance lights.
  for(const side of [-1,1]) for(let i=0;i<3;i++){
    const x=416+side*(186-16*i), y=231-i*22;
    a.line([[x,y],[x+side*(28-i*7),y-14-i*10]],'#fff2bc',7);
  }
}

// On wider screens the player sits inside a clapboard kiosk. Draw the two
// small side panels only on resize, avoiding a second full-screen game loop.
function decor(c,a,w,h,lifeRing){
  const s=Math.min(w*.33,h*.14), x=w*.5, y=h*.5;
  if(s<22) return;
  a.line([[x,0],[x,y-s*.78]],a.gold,3);
  if(lifeRing){
    // Leave a hole through the middle of the life ring.
    c.save(); c.translate(x,y); c.rotate(Math.PI*.125);
    for(let i=0;i<24;i++){
      const u=i*Math.PI/12, v=u+Math.PI/12+.007;
      const pt=(t,r)=>[Math.cos(t)*r*s,Math.sin(t)*r*s];
      a.poly([pt(u,1),pt(v,1),pt(v,.54),pt(u,.54)],i%6<3?a.red:a.cream);
    }
    c.restore();
  } else {
    for(const [dx,dy,col] of [[-.58,-.28,a.red],[.58,-.15,a.gold],[0,.23,a.teal]]){
      const u=x+s*dx,v=y+s*dy;
      a.line([[x,y-s*1.5],[u,v-s*.69]],a.cream,3);
      a.rect(u-s*.073,v-s*.86,s*.146,s*1.86,a.gold);
      a.poly([[u-s*.095,v-s*.73],[u+s*.095,v-s*.73],[u+s*.29,v-s*.36],
        [u+s*.29,v+s*.63],[u+s*.18,v+s*.75],[u-s*.18,v+s*.75],[u-s*.29,v+s*.63],[u-s*.29,v-s*.36]],col);
      a.rect(u-s*.29,v-s*.23,s*.58,s*.29,a.cream);
      a.rect(u-s*.29,v+s*.24,s*.58,s*.12,a.cream);
    }
  }
}

export function preview(canvas,look){
  const c=canvas.getContext('2d');
  c.save();
  try {
    c.setTransform(canvas.width/832,0,0,canvas.height/468,0,0);
    createStudio().draw(c,832,468,look,menu);
  } finally { c.restore(); }
}

export function makeStand(look) {
  const stage=createStudio();
  const sides=['left','right'].map(edge=>{
    const panel=document.createElement('canvas');
    panel.setAttribute('aria-hidden','true');
    panel.style.cssText='position:fixed;pointer-events:none;top:0;border-radius:0;background:none;'+edge+':0';
    const trim=createStudio();
    return {panel,trim};
  });
  function resize(){
    const w=Math.min(350,Math.floor((innerWidth-610)/2)),h=innerHeight;
    const density=Math.min(devicePixelRatio||1,2);
    for(const {panel,trim} of sides){
      panel.hidden=w<72||h<=470;
      if(panel.hidden) continue;
      panel.style.width=w+'px';panel.style.height=h+'px';
      panel.style[panel===sides[0].panel?'left':'right']=Math.max(0,(innerWidth-610)/4-w/2)+'px';
      panel.width=Math.round(w*density);panel.height=Math.round(h*density);
      const c=panel.getContext('2d');
      c.scale(density,density);
      trim.draw(c,w,h,{...look,weather:'clear'},(g,a)=>decor(g,a,w,h,panel===sides[0].panel));
    }
  }
  return {
    open(){
      for(const {panel} of sides) document.body.prepend(panel);
      document.body.dataset.stand=look.style;
      window.addEventListener('resize',resize);
      resize();
    },
    close(){
      for(const {panel} of sides) panel.remove();
      window.removeEventListener('resize',resize);
      delete document.body.dataset.stand;
    },
    poster(canvas){preview(canvas,look);},
    paint(ctx,data){
      const {W:w,H:h,th,ty,tray,stack,items,serving,size,lessMotion,
        target,laneX,fallingY,drawStack,drawIng,drawCues,overTray}=data;
      const drops=items.map(it=>({it,x:laneX(it.lane),y:fallingY(it,size,ty),size}));
      const depth=h-ty;
      stage.draw(ctx,w,h,look,(c,a)=>{
        windowFrame(a,w,h,th,ty-depth*.14);
        // The current lane lights up under the target. A dark outline gives
        // the cue contrast over both bright sky and night water.
        if(target){
          const x=laneX(target.lane), y=Math.max(th,fallingY(target,size,ty));
          c.fillStyle=overTray(target.lane)?'#ffffc244':'#ffc33829';
          c.fillRect(x-size*.57,y,size*1.14,ty-y);
          const v=[[x-9,ty-14],[x,ty-6],[x+9,ty-14]];
          a.line(v,'#272034',7);
          a.line(v,overTray(target.lane)?'#fcf9da':'#ffd44b',3.6);
        }
        basket(c,a,tray.x,ty,tray.w*.91,depth*.39);
        drawStack(stack,tray.x,ty,1,c);
        for(const {it,x,y} of drops){
          c.save();
          c.translate(x,y);
          a.oval(0,0,size*.5,size*.5,'#13283b');
          if(!lessMotion) c.rotate(it.rot*Math.sin(it.phase+it.progress*4));
          drawIng(it.key,0,0,size*.92,1,c);
          c.restore();
        }
        if(serving){
          const p=serving.t/.6;
          drawStack(serving.stack,serving.x,ty-(lessMotion?0:p*68),1-p,c);
        }
      });
      // Keep labels full-resolution, including in the 8-bit look.
      drawCues(ctx,drops);
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.font='800 '+Math.min(14,depth*.34)+'px system-ui,sans-serif';
      for(let i=0;i<5;i++){
        const x=laneX(i), y=ty+depth*.73;
        if(overTray(i)){
          ctx.fillStyle='#ffcf49';
          ctx.beginPath();ctx.arc(x,y,depth*.23,0,Math.PI*2);ctx.fill();
          ctx.fillStyle='#13283b';
        }else ctx.fillStyle='#fff1d2';
        ctx.fillText(String(i+1),x,y);
      }
    }
  };
}
