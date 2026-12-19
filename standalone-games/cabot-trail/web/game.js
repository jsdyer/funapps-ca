if(window.parent!==window)document.documentElement.classList.add("in-arcade");
import {newDrive,newSteering,startDrive,pauseDrive,resumeDrive,driveStep,legAt,lane,PLACES,cleanBonus} from './arcade-engine.js';
import * as chase from './landscape.js';
const $=id=>document.getElementById(id),canvas=$('road');
const details=document.querySelector('details');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let state=newDrive(),demo=startDrive(),lastTime=0,lastHUD=0,dirty=true;
// Change only the camera. Draw right away to keep the rendered positions and
// tap targets in sync, even during pauses and while loading the other view.
let camera=chase,look,stage,request=0;
function paint(){
  // Every lens uses the same logical pixels, even on a low-res Studio canvas.
  // Hit areas and steering stay in CSS coordinates when the print changes.
  const rect=canvas.getBoundingClientRect(),ratio=Math.min(devicePixelRatio||1,2);
  const w=Math.max(1,Math.round(rect.width)),h=Math.max(1,Math.round(rect.height));
  if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
  }
  const ctx=canvas.getContext('2d');
  ctx.setTransform(ratio,0,0,ratio,0,0);
  const draw=(c,art)=>camera.drawDrive(c,w,h,state.status==='ready'?demo:state,input,reduced.matches,look,art);
  if(look)stage.draw(ctx,w,h,look,draw);
  else draw(ctx);
}
let best=0;
try{best=Number(localStorage.getItem('cabot-quick-best'))||0;}catch{}
if(best)$('best').textContent='Best cruise · '+best+' points';
const album=PLACES.map(name=>{
  const badge=document.createElement('span');
  badge.textContent=name;badge.dataset.name=name;
  $('album').append(badge);
  return badge;
});

const controls=newSteering(), input=controls.input;
let drag=null,cardTap=null;
let aimX=0,aimY=0,dragOrigin=0;
function sync(){
  for(const id of ['left','right','brake'])$(id).classList.toggle('active',controls.active(id));
}
function clear(){
  drag=null;cardTap=null;controls.reset(state.x);sync();
}
function hideCard(){
  clear();details.open=false;$('card').hidden=true;$('pause').disabled=false;
  $('pause').textContent='Pause';dirty=true;
  canvas.focus({preventScroll:true});updateHUD();
}
function start(){state=startDrive();hideCard();}
function resume(){resumeDrive(state);hideCard();}
function pause(){
  if(state.status!=='driving')return;
  pauseDrive(state);clear();
  $('kicker').textContent='PULLED OVER · '+PLACES[legAt(state.elapsed)].toUpperCase();
  $('title').textContent='The coast can wait.';
  $('copy').textContent='Your drive is paused.';
  $('shareResult').hidden=true;$('start').textContent='Resume';$('best').textContent='Steer with A/D or ← →. Hold down to brake.';
  $('card').hidden=false;$('pause').textContent='Resume';updateHUD();
}
function finish(){
  clear();
  const record=state.score>best;
  best=Math.max(best,state.score);
  try{localStorage.setItem('cabot-quick-best',String(best));}catch{}
  const count=state.album.filter(Boolean).length;
  $('kicker').textContent=count+' / 4 STOPS · '+state.photos+' POSTCARDS';
  $('title').textContent=count===4?'Album complete!':'Back from the coast.';
  $('copy').textContent=state.score+' points including a '+cleanBonus(state.bumps)+'-point finish bonus. Longest streak of '+state.bestStreak+'.';
  $('start').textContent='Drive again';
  const share=$('shareResult');
  share.textContent='Copy score';share.hidden=false;
  const result='Cabot Trail · '+state.score+' points · '+count+'/4 stops · '+state.photos+' postcards · '+state.bumps+' bumps. https://funapps.ca/play/cabot-trail/';
  share.onclick=async()=>{
    const query=window.funappsViews?.viewQuery;
    const challenge=result+(query?'?'+query:'');
    try{await navigator.clipboard.writeText(challenge);share.textContent='Copied!';}
    catch{window.prompt('Copy your result',challenge);}
  };
  $('best').textContent=(record?'New best! ':'Best cruise · ')+best+' points';
  $('card').hidden=false;$('pause').disabled=true;
  updateHUD();
}
function toggle(){
  if(state.status==='paused')resume();
  else if(state.status==='driving')pause();
  else start();
}
$('start').onclick=$('pause').onclick=toggle;
details.addEventListener('toggle',e=>{if(e.target.open)pause();});
function press(key,id){
  if(state.status==='ready')start();
  if(state.status!=='driving')return;
  controls.press(key,id,state);sync();
}
function release(key){controls.release(key,state);sync();}

for(const id of ['left','right','brake']){
  const b=$(id);
  b.onpointerdown=e=>{
    if(e.button!==0||state.status==='paused'||state.status==='finished')return;
    e.preventDefault();b.setPointerCapture(e.pointerId);
    press(e.pointerId,id);
  };
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,e=>release(e.pointerId));
  // A button activated by assistive technology still gets a full track change.
  b.addEventListener('click',e=>{
    if(e.detail===0 && id!=='brake'){press('activate',id);release('activate');}
  });
}
function aim(event,release=false){
  // A bend may scroll under a stationary finger, or V may change camera
  // during a drag. Releasing in place must keep the last track selected.
  if(release && Math.hypot(event.clientX-aimX,event.clientY-aimY)<2){
    controls.aim(lane(input.target));
    return;
  }
  aimX=event.clientX;aimY=event.clientY;
  const rect=canvas.getBoundingClientRect();
  if(cardTap && Math.hypot(event.clientX-cardTap.x,event.clientY-cardTap.y)<=9){
    controls.aim(cardTap.track);
    return;
  }
  cardTap=null;
  const x=camera.trackAt((event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height,dragOrigin);
  controls.aim(release?lane(x):x);
}
canvas.onpointerdown=e=>{
  if(drag!==null||e.button!==0)return;
  if(state.status==='ready')start();
  if(state.status!=='driving')return;
  const rect=canvas.getBoundingClientRect();
  const track=state.elapsed>0?camera.postcardAt(e.clientX-rect.left,e.clientY-rect.top):null;
  cardTap=track===null?null:{x:e.clientX,y:e.clientY,track};
  dragOrigin=state.x;
  drag=e.pointerId;canvas.setPointerCapture(drag);aim(e);
};
canvas.onpointermove=e=>{if(e.pointerId===drag)aim(e);};
canvas.onpointerup=e=>{if(e.pointerId===drag){drag=null;aim(e,true);}};
for(const ev of ['pointercancel','lostpointercapture'])canvas.addEventListener(ev,e=>{
  if(e.pointerId===drag){drag=null;controls.aim(lane(state.x));}
});
const keyMap={arrowleft:'left',a:'left',arrowright:'right',d:'right',arrowdown:'brake',s:'brake'};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target.closest('a,summary,details'))return;
  const k=e.key.toLowerCase();
  if(Object.hasOwn(keyMap,k)){
    e.preventDefault();if(!e.repeat)press(k,keyMap[k]);
  }else if((k==='p'||k==='escape')&&(state.status==='driving'||state.status==='paused')){
    e.preventDefault();if(!e.repeat)toggle();
  }else if(e.code==='Space'||k==='enter'){
    if(e.target.id==='brake'){
      e.preventDefault();if(!e.repeat)press(k,'brake');
    }else if(!e.target.closest('button')){
      e.preventDefault();if(!e.repeat)toggle();
    }
  }
});
window.addEventListener('keyup',e=>release(e.key.toLowerCase()));
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();lastTime=0;});

function updateHUD(){
  const leg=legAt(state.elapsed);
  const set=(id,text)=>{if($(id).textContent!==String(text))$(id).textContent=text;};
  set('photos',state.photos);set('bumps',state.bumps);set('time',Math.ceil(state.daylight));
  set('cue',state.status==='driving'&&state.eventTime>0?state.event:'');
  set('place',PLACES[leg]);
  album.forEach((badge,i)=>{
    const got=state.album[i]>0;
    badge.classList.toggle('got',got);
    badge.classList.toggle('here',leg===i);
    const label=(got?'✓ ':'')+PLACES[i];
    if(badge.textContent!==label)badge.textContent=label;
  });
}
window.addEventListener('resize',()=>dirty=true);
new ResizeObserver(()=>dirty=true).observe(canvas);
function frame(time){
  const dt=lastTime?Math.min(.1,(time-lastTime)/1000):0;lastTime=time;
  if(!document.hidden){
    if(state.status==='driving'){
      controls.update(state);
      driveStep(state,input,dt);dirty=true;
      if(state.status==='finished')finish();
    }else if(state.status==='ready'&&!reduced.matches){
      const target=demo.objects.find(o=>o.kind==='photo'&&!o.taken);
      driveStep(demo,{target:target?.x??0},dt);
      if(demo.status==='finished')demo=startDrive();
      dirty=true;
    }
    if(dirty){
      paint();
      if(time-lastHUD>80) {updateHUD();lastHUD=time;}
      dirty=false;
    }
  }
  requestAnimationFrame(frame);
}
window.funappsViews?.register(async (alternate,view,settings)=>{
  const id=++request;
  const [next,studio]=await Promise.all([
    view==='driver'?import('./studio.mjs'):alternate?import('./overhead.js'):chase,
    settings&&!stage?import('/arcade/studio.mjs'):null
  ]);
  if(id!==request)return;
  if(studio)stage=studio.createStudio();
  camera=next;look=settings;
  document.documentElement.classList.toggle('overhead',view==='overhead');
  document.documentElement.classList.toggle('driver',view==='driver');
  paint();
}, {
  playing:()=>state.status==='driving',
  resume:()=>{if(state.status==='paused')resume();}
});

updateHUD();requestAnimationFrame(frame);
