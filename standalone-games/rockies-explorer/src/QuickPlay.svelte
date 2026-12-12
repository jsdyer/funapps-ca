<script lang="ts">
 import {onMount,tick} from 'svelte';
 import AlpineView from './AlpineView.svelte';
 import {makeChimes} from './chimes';
 import {newRun,tickRun,jump,pauseRun,resumeRun,RUN_SECONDS,pointsFor,cardCount,type Route} from './quick-engine';
 import {createJumpInput} from './jump-input';
 const initial:Route=new URLSearchParams(location.search).get('course')==='ridge'?'ridge':'valley';
 let run=$state.raw(newRun('demo',initial));
 let copied=$state(false);
 let frame:HTMLElement, world:HTMLButtonElement;
 let width=$state(1060),height=$state(520),best=$state(0),record=$state(false);
 let reduced=$state(matchMedia('(prefers-reduced-motion: reduce)').matches);
 let sound=$state(false),unavailable=$state(false);
 const audio=makeChimes();
 const inArcade=window.self!==window.top;
 const region=$derived(run.elapsed<16?'BANFF':run.elapsed<32?'ICEFIELDS':'JASPER');
 const points=$derived(pointsFor(run));
 const total=$derived(cardCount(run.route));
 const ended=$derived(run.mode==='over'||run.mode==='won');
 const bestKey=(route:Route)=>route==='valley'?'funapps-rockies-run-best':'funapps-rockies-ridge-best';
 function readBest(route:Route){try{return Number(localStorage.getItem(bestKey(route)))||0;}catch{return 0;}}
 function start(route:Route){
   run=newRun('playing',route);record=false;copied=false;best=readBest(route);
   world.focus({preventScroll:true});
 }
 function act(){
   if(run.mode==='paused')return;
   if(run.mode==='demo'||ended)start(run.route);
   if(run.mode==='playing')run=jump(run);
 }
 const jumpInput=createJumpInput(act);
 function togglePause(){
   if(run.mode==='paused'){run=resumeRun(run);void tick().then(()=>world.focus({preventScroll:true}));}
   else run=pauseRun(run);
 }
 async function copyScore(){
  const result=run;
  const link='https://funapps.ca/play/rockies-explorer/'+(run.route==='ridge'?'?course=ridge':'');
  const text=`Westward · ${run.route==='ridge'?'Ridge':'Valley'} run • ${points} points • ${run.cards}/${total} postcards • ${run.hearts} hearts left. Can you beat my run? ${link}`;
  try{await navigator.clipboard.writeText(text);if(run===result)copied=true;}
  catch{window.prompt('Copy your result',text);}
 }
 function toggleSound(){
   if(sound){sound=false;return;}
   sound=audio.enable();unavailable=!sound;
   if(sound)audio.play([523,784]);
 }
 onMount(()=>{
  best=readBest(initial);
  let last=performance.now(),raf=0;
  const draw=(now:number)=>{
   const before=run;
   if(!document.hidden&&!(reduced&&run.mode==='demo'))run=tickRun(run,(now-last)/1000);
   last=now;
   if(before.mode==='playing'){
    if(run.mode==='won'||run.mode==='over'){
     if(sound)audio.play(run.mode==='won'?[523,659,784,1047]:[330,247,196]);
     const value=pointsFor(run);
     if(value>best){record=true;best=value;try{localStorage.setItem(bestKey(run.route),String(best));}catch{}}
    }else if(sound&&run.cards>before.cards)audio.play([659,988]);
    else if(sound&&run.hearts<before.hearts)audio.play([185,123]);
   }
   raf=requestAnimationFrame(draw);
  };
  raf=requestAnimationFrame(draw);
  const keys=(e:KeyboardEvent)=>{
   if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLAnchorElement)return;
   if(e.code==='Space'&&e.target instanceof HTMLElement&&e.target.closest('button,input,select,textarea'))return;
   if(e.code==='Space'&&run.mode==='paused'){e.preventDefault();if(!e.repeat)togglePause();return;}
   if(['Space','ArrowUp','KeyW'].includes(e.code)){e.preventDefault();if(!e.repeat)act();}
   if(['KeyP','Escape'].includes(e.code)){e.preventDefault();if(!e.repeat)togglePause();}
  };
  const hide=()=>{if(document.hidden)run=pauseRun(run);};
  const blur=()=>run=pauseRun(run);
  window.addEventListener('keydown',keys);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',hide);
  const ro=new ResizeObserver(()=>{
   const ratio=frame.clientWidth/Math.max(1,frame.clientHeight);
   width=Math.max(600,Math.min(1600,ratio*500));height=Math.max(426,width/ratio);
  });
  ro.observe(frame);
  return()=>{cancelAnimationFrame(raf);ro.disconnect();audio.close();window.removeEventListener('keydown',keys);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',hide);};
 });
</script>
<svelte:head><title>Westward: Mountain Run — FunApps</title></svelte:head>
<main class="mountain-game" aria-label="Westward Mountain Run">
 {#if !inArcade}<header><a href="https://funapps.ca/" aria-label="Back to FunApps">f<span>FunApps</span></a><h1>Westward<span>Mountain Run</span></h1><a class="planner" href="?mode=planner">Trail planner</a></header>{/if}
 <div class="playfield" bind:this={frame}>
  <button class="world" bind:this={world} disabled={run.mode==='paused'} onpointerdown={jumpInput.pointerDown} onkeydown={jumpInput.keyDown} onclick={jumpInput.click} aria-label="Mountain trail. Tap or press Space to jump over rocks and catch high postcards.">
   <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <AlpineView {width} {height} distance={run.distance} elapsed={run.elapsed} {reduced}/>
    <g transform={`translate(0 ${height-520})`}>
    {#each run.objects as o (o.id)}{#if !o.hit}<g transform={`translate(${o.x} ${o.y})`}>
     {#if o.kind==='rock'}<path d="M-23 12l5-25 18-13 22 12 8 26Z" fill="#4c5968" stroke="#d8e5d9" stroke-width="3"/><path d="M-17-12 0-6 15-13M0-6l-3 19" fill="none" stroke="#a7bbc1" stroke-width="3"/>{:else}<rect x="-21" y="-17" width="42" height="34" rx="5" fill="#ffe093" stroke="#fff4d0" stroke-width="4"/><path d="m-13 8 9-13 6 9 7-16 8 20Z" fill="#337b72"/><circle cx="-10" cy="-8" r="3" fill="#ee9c35"/>{/if}
    </g>{/if}{/each}
    <ellipse cx="164" cy="383" rx={run.y<370?18:28} ry="7" fill="#653f3d" opacity=".25"/>
    <g transform={`translate(164 ${run.y})`} opacity={run.invincible>0?.66:1}>
     <path d={run.y<371?'M-1-25l-16 9-10-2M3-25l19 10 11-8':`M-1-25l${Math.sin(run.distance*.07)*13} 20-6 7M3-25l${-Math.sin(run.distance*.07)*13} 20 9 5`} fill="none" stroke="#173c57" stroke-width="9" stroke-linecap="round"/>
     <rect x="-23" y="-56" width="20" height="31" rx="7" fill="#f5c54e" stroke="#d89427" stroke-width="3"/><path d="M-1-54v31" stroke="#f16f4a" stroke-width="21" stroke-linecap="round"/><path d="M5-47l14 12 10-8" fill="none" stroke="#f3af80" stroke-width="7" stroke-linecap="round"/><circle cx="2" cy="-69" r="13" fill="#f3af80"/><path d="M-14-76h35l-5-12H-9Z" fill="#263f53"/><path d="M-15-75h41" stroke="#263f53" stroke-width="5" stroke-linecap="round"/><circle cx="10" cy="-69" r="2" fill="#173545"/>
    </g>
    {#if run.mode==='demo'}<path d="M130 274q24-36 48 0" fill="none" stroke="#fff1b7" stroke-width="4" stroke-dasharray="6 7"/>{/if}
    {#if run.eventTime>0 && run.mode==='playing'}
     <g transform={`translate(164 ${run.y-114-(reduced?0:(.72-run.eventTime)*45)})`}>
      <rect x="-38" y="-19" width="76" height="33" rx="16" fill={run.event==='card'?'#174f49':'#9d3b2e'}/>
      <text font-family="system-ui" text-anchor="middle" font-size="23" font-weight="800" y="6" fill="#fff6ce">{run.event==='card'?'+50':'−1 ♥'}</text>
     </g>
    {/if}
   </g>
   </svg>
  </button>
  <div class="hud">
   <div><span>{run.mode==='demo'?'BANFF':region}</span><strong>{run.mode==='demo'?RUN_SECONDS:Math.max(0,Math.ceil(RUN_SECONDS-run.elapsed))}<small> sec</small></strong></div>
   <div><span>CARDS</span><strong>{run.mode==='demo'?0:run.cards}<small> / {total}</small></strong></div>
   <div><span>HEARTS</span><strong aria-label={`${run.hearts} hearts`}>{'♥'.repeat(run.hearts)}<b>{'♡'.repeat(3-run.hearts)}</b></strong></div>
   <button class="pause" onclick={togglePause} disabled={run.mode!=='playing'&&run.mode!=='paused'}>{run.mode==='paused'?'Resume':'Pause'}</button>
  </div>
  {#if run.mode==='demo'}
   <section class="intro">
    <p>{initial==='ridge'?'RIDGE RUN · 24 POSTCARDS':'ALBERTA · BANFF TO JASPER'}</p>
    <h2>Catch the view. <br/>Jump the rocks.</h2>
    <button class="start" onclick={()=>start(initial)}>Let’s run</button>
    <span>Tap or press Space to jump.<br/>Run into low cards. Jump for high ones.</span>
   </section>
  {:else if run.mode==='paused'}
   <section class="result" aria-live="polite"><p>{region} · {run.route.toUpperCase()} RUN</p><h2>Trail paused.</h2>
    <button class="start" onclick={togglePause}>Keep running</button>
   </section>
  {:else if ended}
   <section class="result" aria-live="polite">
    <p>{run.route.toUpperCase()} RUN · {record?'NEW BEST':'BEST '+best} · {points} PTS</p>
    <h2>{run.mode==='over'?'Back on your feet?':run.cards===total&&run.hearts===3?'A perfect run!':'Hello, Jasper!'}</h2>
    <strong>{run.cards} of {total} postcards · {run.highCards} airborne</strong>
    <span>{run.mode==='over'?'Jump just before the rock reaches your boots.':run.cards<total?'Grab every card for a full album.':'That’s a full album from the Rockies.'}</span>
    <button class="start" onclick={()=>start(run.route)}>Run again</button>
    <button class="switch" onclick={()=>start(run.route==='valley'?'ridge':'valley')}>{run.route==='valley'?'Try Ridge run · faster, 24 cards':'Try Valley run · gentler, 20 cards'}</button>
   </section>
  {/if}
  <div class="bottom"><p>{run.route==='valley'?'Valley run':'Ridge run'}<span>{run.mode==='demo'?'Banff to Jasper':points+' pts'}</span></p><button class="jump" onpointerdown={jumpInput.pointerDown} onkeydown={jumpInput.keyDown} onclick={jumpInput.click} disabled={run.mode==='paused'}>{ended?'Replay':'Jump'} <kbd>Space</kbd></button></div>
  <div class="progress" role="progressbar" aria-label="Distance to Jasper" aria-valuenow={run.mode==='demo'?0:Math.round(run.elapsed/RUN_SECONDS*100)} aria-valuemin="0" aria-valuemax="100"><i style={`width:${run.mode==='demo'?0:run.elapsed/RUN_SECONDS*100}%`}></i></div>
 </div>
 <footer><span>Salt air traded for mountain air.</span>{#if ended}<button class="sound" data-share-trigger="" aria-live="polite" onclick={copyScore}>{copied?'Copied!':'Copy score'}</button>{:else}<button class="sound" disabled={unavailable} aria-pressed={sound} onclick={toggleSound}>{unavailable?'Audio unavailable':sound?'Sound on':'Sound off'}</button>{/if}<a href="?mode=planner">Trail planner</a></footer>
</main>
<style>
:global(body){margin:0;background:#102f43;color:#fff;font-family:system-ui,-apple-system,sans-serif}:global(*){box-sizing:border-box}
.mountain-game{max-width:1800px;margin:auto;min-height:100dvh;display:flex;flex-direction:column}
header{height:76px;display:flex;align-items:center;justify-content:space-between;padding:0 30px;background:#102f43;gap:15px}
header>a:first-child{font:bold italic 35px Georgia;color:#ffd77e;text-decoration:none;display:flex;align-items:center;gap:10px}
header>a span{font:700 14px system-ui;color:#fff}h1{font:750 22px/1.2 system-ui;margin:0;letter-spacing:-.03em}h1 span{font-weight:400;color:#9bc9d5;font-size:15px;margin-left:12px}
.planner{color:#c9e7e8;font-size:14px;text-underline-offset:4px}
.playfield{position:relative;flex:1;min-height:490px;height:calc(100dvh - 124px);overflow:hidden;background:#69a6c3}
.world{position:absolute;inset:0;width:100%;height:100%;padding:0;border:0;border-radius:0;background:none;touch-action:manipulation;cursor:pointer}
.world svg{display:block;width:100%;height:100%}
.hud{position:absolute;top:20px;left:24px;right:24px;display:flex;gap:32px;align-items:start;pointer-events:none}
.hud>div{background:#103c53df;border:1px solid #ffffff36;border-radius:12px;padding:12px 18px;min-width:105px;box-shadow:0 6px 20px #163e571f}
.hud span{font-size:11px;letter-spacing:.11em;display:block;color:#b4dbe2;font-weight:750}
.hud strong{font-size:27px;display:block;color:#fff1b7;line-height:1.25;font-variant-numeric:tabular-nums}
.hud strong small{font-size:14px;font-weight:400;color:#d9eceb}
.hud b{font-weight:400;color:#8ba6ae}
.pause{margin-left:auto;background:#123e55df;color:#fff;border:1px solid #ffffff66;border-radius:24px;min-height:44px;padding:8px 20px;font-size:14px;pointer-events:auto}
.pause:disabled{opacity:.35;pointer-events:none}
.intro,.result{position:absolute;top:50%;left:55%;transform:translate(-50%,-50%);width:min(480px,85%);padding:25px 32px;text-align:center;border-radius:20px;background:#123c51ee;box-shadow:0 14px 50px #153e5555;border:1px solid #f4ecc456}
.intro p,.result p{font-size:12px;letter-spacing:.13em;font-weight:800;color:#b7dedf;margin:0 0 10px}h2{font:750 clamp(30px,4vw,48px)/1.06 system-ui;letter-spacing:-.04em;margin:0 0 20px;color:#fff9e7}
.start{background:#ffd376;color:#17394a;border:0;border-radius:11px;font-size:19px;font-weight:800;min-height:55px;padding:12px 34px;cursor:pointer;box-shadow:0 5px 0 #b8793e}
.intro>span,.result>span{display:block;font-size:14px;color:#d8e9e8;margin:17px 0 0}
.result>strong{display:block;font-size:42px;color:#ffdb85;line-height:1.25;margin-bottom:10px}
.result .start{margin-top:20px}
.bottom{position:absolute;left:24px;right:24px;bottom:22px;display:flex;align-items:center;justify-content:space-between;pointer-events:none;gap:12px}
.bottom p{margin:0;border-radius:18px;background:#153f50e6;padding:10px 16px;font-weight:650;font-size:14px;box-shadow:0 2px 8px #0002}
.bottom p span{margin-left:20px;color:#f7d8bd}
.jump{pointer-events:auto;min-width:145px;min-height:62px;background:#fcf0cc;color:#123849;border:0;border-radius:12px;font-size:20px;font-weight:800;box-shadow:0 5px 0 #a57a50;cursor:pointer;touch-action:manipulation}
.jump kbd{font:12px system-ui;display:block;color:#5a6c6d}
.jump:disabled{opacity:.5}
.progress{position:absolute;bottom:0;left:0;right:0;height:6px;background:#16374d}
.progress i{height:100%;display:block;background:#ffd374}
footer{height:48px;padding:10px 28px;display:flex;align-items:center;justify-content:space-between;gap:12px;color:#a8c8d4;font-size:12px}
footer a{color:#d1e7df;text-underline-offset:3px}button,a{ -webkit-tap-highlight-color:transparent}button:focus-visible,a:focus-visible{outline:3px solid #fff;outline-offset:3px}
@media(max-width:650px){header{height:64px;padding:0 16px}
header>a span{display:none}h1{font-size:20px}h1 span{display:block;font-size:12px;margin:0;color:#b8dbe0}
.planner{font-size:14px}
.playfield{height:calc(100dvh - 106px);min-height:480px}
.hud{top:14px;left:12px;right:12px;gap:7px;flex-wrap:wrap}
.hud>div{padding:9px 11px;min-width:0}
.hud span{font-size:12px}
.hud strong{font-size:22px}
.hud .pause{padding:7px 13px;min-height:40px;font-size:12px}
.intro,.result{left:50%;top:45%;padding:22px;width:86%;max-width:380px}
.intro p,.result p{font-size:10px}
.intro h2{font-size:34px}
.bottom{left:12px;right:12px;bottom:18px;align-items:end}
.bottom p{font-size:12px;padding:8px 12px}
.bottom p span{display:block;margin:4px 0 0}
.jump{min-width:120px;min-height:62px}
footer{height:42px;padding:7px 14px;font-size:11px}
footer>span:first-child{display:none}}
@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}
.playfield{height:auto;min-height:372px}
.world:focus-visible{outline-offset:-4px}
.hud{gap:9px;flex-wrap:nowrap}
.hud>div{padding:10px 14px;min-width:96px}
.hud strong{font-size:24px}
.hud .pause{min-width:82px;min-height:44px;cursor:pointer}
.hud .pause:disabled{visibility:hidden}
.intro,.result{left:60%;top:47%;padding:24px;width:min(450px,78%)}
.result h2{font-size:clamp(27px,4vw,39px);margin:0 0 10px}
.result>strong{font-size:17px;margin-bottom:0}
.result>span{margin-top:8px}
.result .start{margin-top:14px;min-height:47px}
.switch,.sound{color:#fff;background:transparent;border:none;text-decoration:underline;text-underline-offset:4px;cursor:pointer;font-weight:600;padding:8px 10px;min-height:42px}
.switch{margin:6px auto -9px;display:block;font-size:14px}
footer{flex-shrink:0;height:44px;padding:0 18px;font-size:14px}
footer a{display:flex;align-items:center;min-height:42px}
.sound{margin-left:auto;font-size:14px}
.bottom p{line-height:1.25}
@media(max-width:780px){
 .hud{left:8px;right:8px;top:8px;gap:5px}
 .hud>div{flex:1;padding:6px 3px;text-align:center;min-width:0;max-width:100px}
 .hud span{font-size:10px;letter-spacing:.03em}
 .hud strong{font-size:20px}
 .hud strong small{font-size:12px}
 .hud .pause{min-width:66px;padding:4px 8px;font-size:13px}
 .intro,.result{left:50%;top:43%;padding:18px 14px;width:88%}
 .intro h2{font-size:30px}
 footer{justify-content:space-between}
 .sound{margin-left:0}
 .bottom{bottom:11px}
 .jump{min-width:clamp(96px,24vw,120px);min-height:50px;font-size:17px}
 .bottom p{font-size:12px}
 .bottom p span{margin:2px 0 0;display:block}
}
@media(max-height:580px){
 .intro,.result{top:47%;padding:15px}
 .intro h2,.result h2{font-size:26px;margin-bottom:10px}
 .intro>span,.result>span{font-size:13px;margin-top:9px}
 .start{min-height:42px;font-size:16px;padding:9px 22px}
 .intro p,.result p{margin-bottom:6px}
 .switch{font-size:13px;margin-top:1px}
 .result>strong{font-size:15px}
 .result .start{margin-top:10px;min-height:40px}
 .bottom{bottom:11px}
 .jump{min-width:100px;min-height:46px;font-size:16px}
}
@media(max-height:460px) and (orientation:landscape){
 header{height:44px}
 .playfield{min-height:230px}
 footer{height:36px;font-size:13px}
 footer a,.sound{min-height:34px}
 .hud{left:8px;right:8px;top:8px;gap:5px}
 .hud>div{padding:5px 8px;min-width:auto}
 .hud strong{font-size:17px}
 .hud span{font-size:9px}
 .intro,.result{left:57%;top:54%;padding:12px 14px;width:min(340px,56%);border-radius:14px}
 .intro h2,.result h2{font-size:21px}
 .intro h2 br{display:none}
 .result>span,.bottom p,.jump kbd{display:none}
 .intro .start,.result .start{min-height:38px;padding:8px 14px;font-size:15px}
 .switch{min-height:36px}
 .bottom{right:9px;justify-content:end}
 .jump{min-width:67px;min-height:40px}
}
</style>
