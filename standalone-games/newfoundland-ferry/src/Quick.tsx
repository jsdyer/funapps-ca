import { useEffect, useRef, useState } from "react";
import {
  createRush, startRush, pauseRush, resumeRush, loadLane, tickRush,
  TARGET, watches, laneOrder, deal,
} from "./rush-engine";
import type { Run, Watch } from "./rush-engine";
import Harbour, { colours, shapes, Mark } from "./Harbour";
import "./quick.css";

function scoreKey(watch: Watch) {
  return ["ferry-rush-best", "ferry-sunset-best", "ferry-midnight-best"][watch];
}
function readBest(watch: Watch) {
  try {
    const n = Number(localStorage.getItem(scoreKey(watch)));
    return Number.isFinite(n) && n >= 0 && n <= 2100 ? n : 0;
  } catch { return 0; }
}
export default function Quick() {
  const state = useRef<Run>(createRush());
  const [s, setS] = useState(state.current);
  const [best, setBest] = useState(() => readBest(0));
  const [sound, setSound] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const last = useRef<number | null>(null);
  const game = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  function play(notes: number[], duration=.1) {
    const ctx=audio.current;
    if (!ctx || ctx.state!=="running") return;
    notes.forEach((frequency, i)=>{
      const wave=ctx.createOscillator(), gain=ctx.createGain();
      const then=ctx.currentTime+.08*i;
      wave.type="triangle";
      wave.frequency.value=frequency;
      gain.gain.setValueAtTime(.001,then);
      gain.gain.exponentialRampToValueAtTime(.07,then+.025);
      gain.gain.exponentialRampToValueAtTime(.001,then+duration);
      wave.connect(gain).connect(ctx.destination);
      wave.start(then);
      wave.stop(then+duration);
    });
  }
  function toggleSound() {
    if (sound) {
      audio.current?.close().catch(()=>{});
      audio.current=null;
      setSound(false);
    } else {
      try {
        audio.current=new AudioContext();
        audio.current.resume().then(()=>play([392,523])).catch(()=>setSound(false));
        setSound(true);
      } catch { /* The game works without Web Audio. */ }
    }
  }
  function change(next: Run) {
    if (state.current===next) return;
    state.current=next;
    setS(next);
  }
  function pick(watch: Watch, untimed=state.current.untimed) {
    setBest(readBest(watch));
    change(createRush(watch,untimed));
  }
  function start(watch=state.current.watch) {
    last.current=null;
    setBest(readBest(watch));
    change(startRush(watch,state.current.untimed,deal(watch)));
    game.current?.focus({ preventScroll: true });
  }
  function choose(index:number) {
    const run=state.current;
    if (run.phase!=="playing" || !run.current) return;
    const lane=laneOrder(run)[index];
    const next=loadLane(run,lane);
    if (next.phase==="sailing") play([146.83,220,293.66],1.25);
    else if (next.current) play([155,117]);
    else play([330,440+next.combo*22]);
    change(next);
  }
  function pause() { change(pauseRush(state.current)); }
  function resume() {
    last.current=null;
    change(resumeRush(state.current));
    game.current?.focus({ preventScroll:true });
  }
  const playing=s.phase==="playing", sailing=s.phase==="sailing";
  const ready=s.phase==="ready", paused=s.phase==="paused";
  const arrived=s.phase==="arrived", finished=arrived || s.phase==="ended";
  useEffect(()=>{
    if (!playing && !sailing) return;
    let raf=0;
    const frame=(t:number)=>{
      const dt=last.current===null ? 0 : (t-last.current)/1000;
      last.current=t;
      const run=state.current;
      if (!run.untimed || !run.current || run.flash>0) change(tickRush(run,dt));
      raf=requestAnimationFrame(frame);
    };
    raf=requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(raf);
  },[playing,sailing]);
  useEffect(()=>{
    const onKey=(e:KeyboardEvent)=>{
      if (e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey ||
          (e.target as HTMLElement).closest('input,textarea,select,[contenteditable=true],[role=search]')) return;
      const phase=state.current.phase;
      if (/^[123]$/.test(e.key)&&phase==="playing") {
        e.preventDefault();
        if (!e.repeat) choose(Number(e.key)-1);
      } else if (e.key.toLowerCase()==="p" || e.key==="Escape" ||
        (e.code==="Space" && !(e.target as HTMLElement).closest("button,a,summary"))) {
        if ((phase==="ready"&&e.code!=="Space")||phase==="arrived"||phase==="ended") return;
        e.preventDefault();
        if (e.repeat) return;
        if (phase==="ready") start();
        else if (phase==="paused") resume();
        else pause();
      }
    };
    const onHidden=()=>{ if (document.hidden) pause(); };
    document.addEventListener("keydown",onKey);
    window.addEventListener("blur",pause);
    document.addEventListener("visibilitychange",onHidden);
    return ()=>{
      document.removeEventListener("keydown",onKey);
      window.removeEventListener("blur",pause);
      document.removeEventListener("visibilitychange",onHidden);
      audio.current?.close().catch(()=>{});
    };
  },[]);
  useEffect(()=>{
    if (finished && !s.untimed) {
      const n=Math.max(best,readBest(s.watch),s.score);
      setBest(n);
      try { localStorage.setItem(scoreKey(s.watch),String(n)); } catch {}
    }
    if (paused || finished) next.current?.focus({preventScroll:true});
  },[s.phase]);
  const watch=watches[s.watch];
  const symbols=laneOrder(s);
  const waiting=s.current;
  const time=Math.ceil(watch.seconds-s.elapsed);
  const carName=["car","pickup","camper"];
  const cue=waiting ? shapes[waiting.lane]+" "+carName[waiting.lane] : "";
  const target=waiting ? symbols.indexOf(waiting.lane)+1 : 0;
  const rotation=s.watch===2 && [4,8].includes(s.loaded.length);
  const instruction=ready ? "Match 12 vehicles. "+watch.hint :
    paused ? "Clocks stopped" : sailing ? "All aboard for Port aux Basques!" :
    finished ? (arrived ? "Welcome to Newfoundland!" : "Time’s up") :
    waiting ? cue + (s.watch===0?" · Lane "+target:"") :
    rotation ? "New lane signs!" : "Next vehicle…";
  return <main className={"rush-app"+(paused?" paused":"")} data-phase={s.phase}>
    <header className="rush-top">
      <div>
        <div className="route">North Sydney <i aria-hidden="true">→</i> Port aux Basques</div>
        <h1>Newfoundland <em>Ferry</em></h1>
      </div>
      <div className="tools">
        {typeof AudioContext!=="undefined"&&<button type="button" aria-label="Sound" title="Sound" aria-pressed={sound} onClick={toggleSound}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M2 9H6L12 4V20L6 15H2Z"/>
            <path d={sound?"M16 8q4 4 0 8M19 5q7 7 0 14":"M16 9L22 15M16 15L22 9"}/>
          </svg>
        </button>}
        {!ready&&!finished&&<button type="button" aria-label={paused?"Resume game":"Pause game"} onClick={paused?resume:pause}>{paused?"Resume":"Pause"}</button>}
      </div>
    </header>
    <div className="rush-hud">
      <div><b>{s.loaded.length}/{TARGET}</b> aboard</div>
      <div className={!s.untimed&&time<=5?"urgent":""}><b>{s.untimed?"∞":time+"s"}</b> {s.untimed?"practice":"left"}</div>
      <div><b>{s.score}</b> pts</div>
      <div><b>{best}</b> best</div>
    </div>
    <div className="rush-stage" ref={game} tabIndex={-1} role="group" aria-label="Boarding ramp. Press 1, 2 or 3 to select a lane. P pauses.">
      <Harbour s={s} readyLane={s.watch}/>
      {(finished||paused)&&<div className="veil">
        <div className="ticket">
          <div className="eyebrow">{watch.name} sailing {s.untimed?" · Practice":""}</div>
          <h2>{paused?"Ramp on hold":!arrived?"Try the next crossing":s.score===2100?"Perfect crossing!":"All twelve aboard!"}</h2>
          <p>{s.score} points · {s.longest} best streak</p>
          <p>{s.errors} wrong · {s.missed} missed</p>
        </div>
      </div>}
    </div>
    <div className="rush-controls">
      <div className="prompt" role="status" aria-atomic="true">
        <strong key={waiting?.id??s.phase}>{instruction}</strong>
        {playing && <span className={s.flash>0&&(s.wrong!==null||s.combo===0)?"feedback error":"feedback"}>
          {s.flash>0?s.feedback:watch.name+" · "+s.combo+" streak"}
        </span>}
      </div>
      {ready ? <>
        <div className="sailings" role="group" aria-label="Choose a sailing">
          {watches.map((w,i)=><button key={i} type="button" onClick={()=>pick(i as Watch)} aria-pressed={i===s.watch}>
            <b>{w.name}</b>
            <small>{["Guided","No hints","Rotate"][i]}{s.untimed?"":" · "+w.seconds+"s"}</small>
          </button>)}
        </div>
        <div className="launch">
          <label><input type="checkbox" checked={s.untimed} onChange={e=>pick(s.watch,e.target.checked)}/> No timer</label>
          <button type="button" className="primary" onClick={()=>start()}>Start boarding <span aria-hidden="true">→</span></button>
        </div>
      </> : paused||finished ? <div className="actions">
        <button type="button" className="primary" ref={next} onClick={()=>paused?resume():start()}>{paused?"Resume boarding":"Play again"}</button>
        {arrived&&s.watch<2&&<button type="button" onClick={()=>pick((s.watch+1) as Watch)}>Try {watches[s.watch+1].name}</button>}
        <button type="button" onClick={()=>pick(s.watch)}>{paused?"End shift":"Sailings"}</button>
      </div> : <>
        <div className="time-track" aria-hidden="true"><div style={{transform:"scaleX("+(waiting?waiting.remaining/waiting.duration:0)+")",background:waiting?colours[waiting.lane]:""}} /></div>
        <div className="rush-lanes" role="group" aria-label="Choose the matching lane">
          {symbols.map((lane,index)=>{
            const count=s.loaded.filter(c=>c.lane===lane).length;
            const highlight=s.watch===0 && waiting?.lane===lane;
            return <button key={index} type="button" className={(highlight?"target ":"")+(s.wrong===lane&&s.flash>0?"wrong":"")}
              aria-label={`Lane ${index+1}, ${shapes[lane]}, ${count} of 4 aboard`}
              aria-keyshortcuts={String(index+1)}
              disabled={!playing}
              onClick={()=>choose(index)}
              style={{"--paint":colours[lane]} as React.CSSProperties}>
              <svg viewBox="-22 -22 44 44" width="40" height="40" aria-hidden="true">
                <circle r="22" fill={colours[lane]}/><Mark lane={lane}/>
              </svg>
              <span><b>{shapes[lane]}</b><small>Lane {index+1} · {count}/4</small></span>
              <kbd>{index+1}</kbd>
            </button>;
          })}
        </div>
        <div className="keys">{sailing?"Bon voyage!":"Tap a lane or press 1, 2, 3. Press P to pause."}</div>
      </>}
    </div>
    <footer className="rush-footer">
      <a href="?mode=puzzles">Deck puzzles</a>
      <details onToggle={e=>{if(e.currentTarget.open)pause()}}>
        <summary>How to play</summary>
        <p>Load twelve vehicles for Port aux Basques. Match the symbol over the waiting vehicle to a button below the ferry. Use keys 1, 2 and 3 or tap the buttons. A wrong lane breaks your streak but gives you another chance at the same car. An empty bar means that driver has missed the ferry.</p>
        <p>Each match starts at 100 points. Consecutive matches add 20 each up to 200. A clean run earns 2,100. Each timed sailing keeps its own best score on this device. No timer is practice.</p>
        <p>Morning highlights the answer. Sunset removes the hints. At Midnight the buttons also rotate after the fourth and eighth vehicles. For a different challenge, choose Deck puzzles and balance the load on both sides.</p>
        <p>The harbour scene and boarding rules are fictional. <a href="https://www.marineatlantic.ca/sailing-information/sailing-routes" target="_blank" rel="noopener">See the real ferry route.</a></p>
      </details>
      <a className="home" href="https://funapps.ca/#arcade">FunApps</a>
    </footer>
  </main>;
}
