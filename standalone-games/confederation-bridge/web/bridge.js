import {advance, hint, newRun, score, span, stamps} from './crossing.mjs';
import {postcard} from './postcard.mjs';

function createMixer() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let engineGain = null;
  let muted = false;
  function unlock() {
    if (!ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return;
      try { ctx = new Ctor({ latencyHint: "interactive" }); } catch { return; }
      master = ctx.createGain();
      master.gain.value = 0.85;
      master.connect(ctx.destination);
      const seconds = 1;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 420;
      filter.Q.value = 0.7;
      windGain = ctx.createGain();
      windGain.gain.value = 0;
      src.connect(filter);
      filter.connect(windGain);
      windGain.connect(master);
      src.start();
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.value = 74;
      const osc2 = ctx.createOscillator();
      osc2.type = "sine";
      osc2.frequency.value = 41;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      osc.connect(engineGain);
      osc2.connect(engineGain);
      engineGain.connect(master);
      osc.start();
      osc2.start();
    }
    if (ctx.state === "suspended") void ctx.resume();
  }
  function blip(freq, dur, type, gain, slide = 0) {
    if (!ctx || !master || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
    g.gain.setValueAtTime(1e-4, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(gain, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(1e-4, ctx.currentTime + dur);
    osc.connect(g);
    g.connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
    osc.onended = () => {
      osc.disconnect();
      g.disconnect();
    };
  }
  return {
    unlock,
    update(wind, speed, weather, playing) {
      if (!ctx || !windGain || !engineGain) return;
      if (ctx.state === "suspended") return;
      const storm = weather === "fog" || weather === "snow" || weather === "ice" ? 0.09 : 0.04;
      const targetWind = playing ? storm + Math.min(0.18, Math.abs(wind) * 0.08) : 0.02;
      windGain.gain.setTargetAtTime(muted ? 0 : targetWind, ctx.currentTime, 0.08);
      const eng = playing ? 0.018 + speed * 0.02 : 0;
      engineGain.gain.setTargetAtTime(muted ? 0 : eng, ctx.currentTime, 0.05);
    },
    scrape() {
      blip(180 + Math.random() * 40, 0.18, "sawtooth", 0.08, -90);
    },
    knock() {
      blip(90, 0.22, "square", 0.07, -40);
    },
    chime() {
      blip(520 + Math.random() * 40, 0.14, "sine", 0.06, 180);
    },
    setMuted(next) {
      muted = next;
      if (ctx && master) master.gain.setTargetAtTime(muted ? 0 : 0.85, ctx.currentTime, 0.03);
    }
  };
}

const app = document.getElementById('app');
const pick = selector => app.querySelector(selector);
const canvas = pick('canvas');
const scene = postcard(canvas);
const mixer = createMixer();
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const bestKey = 'funapps-hemmed-in-best';
let best = 0;
try { best = Number(localStorage.getItem(bestKey)) || 0; } catch {}
function printBest() {
  app.querySelectorAll('[data-best]').forEach(node => node.textContent = best ? 'Best ' + best : '');
}
printBest();
const keys = new Set();
const held = new Set();
const tapUntil = new Map();
const buttons = [...app.querySelectorAll('[data-hold]')];
let muted = false, drag = null, pointer = null;
let sim = newRun(222), phase = 'title';
sim.entities = [{kind:'truck', at:.86, x:-.48, paint:0, active:true}];
function clearInput(){
  keys.clear();
  held.clear();
  tapUntil.clear();
  drag = null;
  pointer = null;
}
// Even a short tap should give a predictable, visible nudge.
function tap(action) {
  tapUntil.set(action,sim.elapsed + (action==='peek' || action==='brake' ? .28 : .13));
}
function down(action){return held.has(action) || sim.elapsed < tapUntil.get(action);}
function input(){
  const left = down('left') || keys.has('KeyA') || keys.has('ArrowLeft');
  const right = down('right') || keys.has('KeyD') || keys.has('ArrowRight');
  const brake = down('brake') || keys.has('KeyS') || keys.has('ArrowDown');
  const peek = down('peek') || keys.has('Space') || keys.has('ShiftLeft') || keys.has('ShiftRight');
  const boost = keys.has('KeyW') || keys.has('ArrowUp');
  const steer = (Number(right)-Number(left)) || (drag===null ? 0 : (drag-sim.x)*5);
  const active = {left,right,brake,peek};
  for(const btn of buttons) btn.classList.toggle('active',active[btn.dataset.hold]);
  return {steer,brake,peek,boost};
}

function album(selector){
  const row=pick(selector+' .album');
  row.hidden=false;
  row.replaceChildren();
  stamps.forEach((name,i)=>{
    const chip=document.createElement('span');
    const got=sim.album.has(i);
    chip.textContent=(got?'✓ ':'· ')+name;
    if (got) chip.className='got';
    row.append(chip);
  });
}
function paint(){
  scene.draw(sim,phase==='title'||phase==='help',reduced.matches);
  if(phase!=='play') return;
  const values={
    '[data-km]':(span-sim.km).toFixed(1)+' km',
    '[data-count]':sim.album.size+' / 5',
    '[data-points]':String(score(sim)),
    '#weather':sim.weather,
    '#radio':hint(sim)
  };
  for (const [selector, value] of Object.entries(values)){
    const node=pick(selector);
    if(node.textContent!==value) node.textContent=value;
  }
  pick('#nerves').value=Math.round(sim.nerves);
  pick('#progress').style.width=(sim.distance/80*100)+'%';
}

function switchPhase(next){
  clearInput();
  phase=next;
  app.dataset.phase=next;
  const playing=next==='play';
  const menu=next==='pause'||next==='help';
  pick('#cover').hidden=next!=='title';
  pick('#end').hidden=next!=='over';
  pick('#pause').hidden=!menu;
  pick('.hud').hidden=pick('.wheel').hidden=pick('#advisory').hidden=!playing;
  if(menu) {
    pick('#pause-heading').textContent=next==='help'?'How to play':'Crossing paused';
    pick('[data-resume]').textContent=next==='help'?'Back':'Resume drive';
    pick('#pause .album').hidden=next==='help';
    if(next==='pause') album('#pause');
    pick('#pause').scrollTop=0;
  }
  const focus={title:'[data-how]',pause:'[data-resume]',help:'[data-resume]',over:'[data-again]',play:'canvas'};
  canvas.tabIndex=-1;
  pick(focus[next]).focus({preventScroll:true});
  if(!playing) mixer.setMuted(true);
  else mixer.setMuted(muted);
  scene.resize();
  paint();
}
function begin(seed){
  if(!muted) mixer.unlock();
  sim=newRun(seed);
  debt=0;
  switchPhase('play');
}
function finish(){
  const total=score(sim);
  if(total>best){
    best=total;
    try {localStorage.setItem(bestKey,String(best));} catch {}
    printBest();
  }
  pick('#result').textContent=sim.km.toFixed(1)+' km · '+(sim.result==='arrived'?'Borden-Carleton, PEI':'Northumberland Strait');
  pick('#end-title').textContent=sim.result==='arrived'?'Welcome to PEI!':'Nerves got you.';
  album('#end');
  const count=(n,name,plural=name+'s')=>n+' '+(Number(n)===1?name:plural);
  pick('#breakdown').textContent=[
    count(sim.glimpses,'stamp'),count(sim.passes,'clean pass','clean passes'),
    count(sim.scrapes,'scrape'),count(sim.bumps,'truck bump')
  ].join(' · ')+'. You earned '+count(Math.floor(60*sim.view),'view point')+' in '+count(sim.look.toFixed(1),'second')+'.';
  pick('#coach').textContent=sim.bumps>2?'Try easing off when a trailer appears. Move across before it reaches the wagon.':sim.scrapes>2?'Try shorter taps. Leave room for gusts on either side.':sim.album.size===5?'All five stamps collected. That earned a 250-point bonus!':'Collect all five designs to earn a 250-point bonus.';
  pick('#score').textContent=total+' points';
  switchPhase('over');
}
function pause(){
  if(phase==='play') switchPhase('pause');
}
function back(){
  if(phase==='pause') switchPhase('play');
  else if(phase==='help') switchPhase('title');
}
pick('[data-start]').onclick=pick('[data-fresh]').onclick=()=>begin(Date.now());
pick('[data-again]').onclick=()=>begin(sim.seed);
pick('[data-how]').onclick=()=>switchPhase('help');
pick('[data-pause]').onclick=pause;
pick('[data-resume]').onclick=back;
pick('[data-mute]').onclick=()=>{
  muted=!muted;
  if(!muted) mixer.unlock();
  pick('[data-mute]').textContent=muted?'Sound off':'Sound on';
};

window.addEventListener('keydown',e=>{
  if(e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.target.matches('input,textarea,select,[contenteditable]')) return;
  if (e.code==='KeyP'||e.code==='Escape') {
    if(!e.repeat) phase==='play'?pause():back();
    return;
  }
  if(e.target.closest('button,a')) return;
  if(phase!=='play'){
    if(!e.repeat && (e.code==='Enter'||e.code==='Space') && phase==='title') {
      e.preventDefault();
      begin(Date.now());
    }
    return;
  }
  if(['ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space'].includes(e.code)) e.preventDefault();
  const nudge={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right'};
  if (!e.repeat && nudge[e.code]) tap(nudge[e.code]);
  keys.add(e.code);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{ if(document.hidden)pause(); });
for(const button of buttons){
  const action=button.dataset.hold;
  button.onpointerdown=e=>{
    e.preventDefault();
    button.setPointerCapture(e.pointerId);
    held.add(action);
    tap(action);
  };
  button.onpointerup=button.onlostpointercapture=button.onpointercancel=()=>held.delete(action);
  button.onkeydown=e=>{if(e.code==='Space'||e.code==='Enter'){e.preventDefault();held.add(action);}};
  button.onkeyup=button.onblur=()=>held.delete(action);
  button.onclick=e=>{if(e.detail===0)tap(action);};
  button.oncontextmenu=e=>e.preventDefault();
}
function updateDrag(e){
  const rect=canvas.getBoundingClientRect();
  const road= Math.min(rect.width*.43,rect.height*.65);
  drag=Math.min(.78,Math.max(-.78,(e.clientX-rect.left-rect.width/2)/road));
}
canvas.onpointerdown=e=>{
  if(phase!=='play') return;
  pointer=e.pointerId;
  canvas.setPointerCapture(pointer);
  updateDrag(e);
};
canvas.onpointermove=e=>{ if(e.pointerId===pointer) updateDrag(e); };
canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
  if(e.pointerId===pointer){drag=null;pointer=null;}
};
new ResizeObserver(()=>{scene.resize();paint();}).observe(canvas);
let last=performance.now(), debt=0;
function tick(now){
  requestAnimationFrame(tick);
  const delta=Math.min(.09,Math.max(0,now-last)/1000);
  last=now;
  if(phase!=='play') return;
  debt+=delta;
  const action=input();
  const {scrapes,bumps,glimpses}=sim;
  sim.braking=action.brake;
  while(debt>=1/60) {
    advance(sim,action,1/60);
    debt-=1/60;
  }
  if(sim.scrapes>scrapes) mixer.scrape();
  if(sim.bumps>bumps) mixer.knock();
  if(sim.glimpses>glimpses) mixer.chime();
  mixer.update(sim.wind,sim.speed,sim.weather,true);
  paint();
  if(sim.result) finish();
}
requestAnimationFrame(tick);

// The ticket can paint before the modules arrive on slower connections.
pick('[data-start]').textContent='Start crossing →';
pick('[data-start]').disabled=pick('[data-how]').disabled=false;
