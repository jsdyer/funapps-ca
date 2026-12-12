import React,{useEffect,useRef,useState} from 'react';
import {ROUND_SECONDS,STAGES,fresh,begin,pause,resume,aim,steer,tick,basin,inGlow,accuracy,timeBonus,radius,clamp,type WaterState,type Course} from './quick-engine.ts';
import {Falls} from './Falls.tsx';
import './quick.css';
const keyFor=(course:Course)=>course==='falls'?'funapps:niagara:quick-best':'funapps:niagara:rapids-best';
function readBest(course:Course){try{return Number(localStorage.getItem(keyFor(course)))||0;}catch{return 0;}}
const direction=(k:string)=>['arrowleft','a'].includes(k)?-1:['arrowright','d'].includes(k)?1:0;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

export default function Quick(){
 const [s,setS]=useState(()=>fresh('demo',new URLSearchParams(location.search).get('course')==='rapids'?'rapids':'falls'));
 const [best,setBest]=useState(()=>readBest(s.course)),[copied,setCopied]=useState(false);
 const [record,setRecord]=useState(false),[stretch,setStretch]=useState(1);
 const [announcement,setAnnouncement]=useState('Move the gate into the glowing basin.');
 const ref=useRef(s),field=useRef<HTMLDivElement>(null),held=useRef(new Map<string,{dir:number;x:number}>());
 const update=(next:WaterState)=>{ref.current=next;setS(next);};
 const start=(course:Course=ref.current.course)=>{
  held.current.clear();setRecord(false);setCopied(false);setBest(readBest(course));update(begin(course));
  setAnnouncement('Follow the glowing basin. Fill all three before time runs out.');
  field.current?.focus({preventScroll:true});
 };
 const copyScore=async()=>{
  const result=ref.current;
  const link='https://funapps.ca/play/niagara-currents/'+(s.course==='rapids'?'?course=rapids':'');
  const text=`Niagara · ${s.course==='rapids'?'Rapids':'Falls'} • ${s.score} points • ${s.completed}/3 basins • ${accuracy(s)}% caught. Can you beat my score? ${link}`;
  try{await navigator.clipboard.writeText(text);if(ref.current===result)setCopied(true);}
  catch{window.prompt('Copy your result',text);}
 };
 const togglePause=()=>{
  if(ref.current.mode==='playing'){
   held.current.clear();update(pause(ref.current));setAnnouncement('Current paused.');
  }else if(ref.current.mode==='paused'){
   update(resume(ref.current));setAnnouncement('Current resumed.');field.current?.focus({preventScroll:true});
  }
 };
 const press=(id:string,dir:number,allowTap=true)=>{
  if(ref.current.mode==='demo'&&dir)start();
  if(ref.current.mode!=='playing')return;
  const previous=held.current.get(id);
  if(dir)held.current.set(id,{dir,x:ref.current.x});else if(!held.current.delete(id))return;
  const dirs=[...held.current.values()].map(v=>v.dir);
  let next=steer(ref.current,Number(dirs.includes(1))-Number(dirs.includes(-1)));
  // A quick tap can begin and end between animation frames. Give it a small,
  // predictable movement without adding a second step after a long press.
  if(allowTap&&previous&&!dirs.length&&Math.abs(previous.x-next.x)<.025){
   next=aim(next,previous.x+previous.dir*.045);
  }
  update(next);
 };
 useEffect(()=>{
  let frame=0,last=0;
  const loop=(now:number)=>{
   const elapsed=last?(now-last)/1000:0;last=now;
   if(!document.hidden&&!(reduced&&ref.current.mode==='demo')){
    const before=ref.current,next=tick(before,elapsed);
    if(before!==next){
     update(next);
     if(next.mode==='playing'&&next.stage!==before.stage){
      setAnnouncement(`${STAGES[before.stage].name} filled. Next, ${STAGES[next.stage].name}. Return to the centre.`);
     }
     if(before.mode==='playing'&&(next.mode==='won'||next.mode==='finished')){
      held.current.clear();
      const previous=readBest(next.course);
      if(next.score>previous){
       setRecord(true);setBest(next.score);
       try{localStorage.setItem(keyFor(next.course),String(next.score));}catch{}
      }
      setAnnouncement(`${next.completed} basins filled, ${next.score} points. ${accuracy(next)} percent of water caught.`);
     }
    }
   }
   frame=requestAnimationFrame(loop);
  };
  frame=requestAnimationFrame(loop);
  const suspend=()=>{
   held.current.clear();
   if(ref.current.mode==='playing'){update(pause(ref.current));setAnnouncement('Current paused while you were away.');}
  };
  const visibility=()=>{last=0;if(document.hidden)suspend();};
  const keydown=(e:KeyboardEvent)=>{
   if(e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented)return;
   const k=e.key.toLowerCase(),dir=direction(k);
   if(dir){e.preventDefault();if(!e.repeat)press(k,dir);}
   else if(['p','escape'].includes(k)&&!e.repeat){e.preventDefault();togglePause();}
   else if(k===' '&&(e.target===field.current||e.target===document.body)&&!e.repeat){
    e.preventDefault();if(['demo','won','finished'].includes(ref.current.mode))start();else togglePause();
   }
  };
  const keyup=(e:KeyboardEvent)=>{const k=e.key.toLowerCase();if(direction(k))press(k,0);};
  const ro=new ResizeObserver(([{contentRect:r}])=>setStretch(clamp(.7*r.width/Math.max(1,r.height),.32,1.45)));
  if(field.current)ro.observe(field.current);
  window.addEventListener('blur',suspend);document.addEventListener('visibilitychange',visibility);document.addEventListener('keydown',keydown);document.addEventListener('keyup',keyup);
  return()=>{ro.disconnect();cancelAnimationFrame(frame);window.removeEventListener('blur',suspend);document.removeEventListener('visibilitychange',visibility);document.removeEventListener('keydown',keydown);document.removeEventListener('keyup',keyup);};
 },[]);
 const move=(e:React.PointerEvent)=>{
  if(held.current.size||!e.isPrimary)return;
  const b=field.current!.getBoundingClientRect();
  update(aim(ref.current,((e.clientX-b.left)/b.width*1000-100)/800));
 };
 const nudge=(dir:number)=>{if(ref.current.mode==='demo')start();if(ref.current.mode==='playing')update(aim(ref.current,ref.current.x+dir*.065));};
 const arrow=(dir:number)=><button aria-label={dir===-1?'Move gate left':'Move gate right'}
  onClick={e=>{if(!e.detail)nudge(dir);}}
  onPointerDown={e=>{
   if(e.button!==0)return;
   e.preventDefault();press('p'+e.pointerId,dir);e.currentTarget.setPointerCapture(e.pointerId);
  }}
  onPointerUp={e=>press('p'+e.pointerId,0)}
  onPointerCancel={e=>press('p'+e.pointerId,0,false)}
  onLostPointerCapture={e=>press('p'+e.pointerId,0,false)}>
   <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"><path d="M16 5l-8 8 8 8" transform={dir===1?'rotate(180 13 13)':undefined} stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg>
  </button>;
 const active=STAGES[s.stage],lit=inGlow(s),x=100+s.x*800,tx=100+basin(s)*800,r=radius(s)*800;
 const progress=Math.min(100,s.fill/active.goal*100),running=s.mode==='playing',ended=s.mode==='won'||s.mode==='finished';
 const t=reduced?0:s.time;
 const catchRate=accuracy(s);
 return <main className="water-game">
 {window.self===window.top&&<header><a className="brand" href="https://funapps.ca/">f.<span>FUNAPPS</span></a><h1>Niagara: Current Keeper</h1></header>}
 <section className="water-field" aria-label="Niagara water game">
 <div className="interactive-water" ref={field} tabIndex={0} role="application"
  aria-label="Move the water gate with left and right or A and D. Drag or move the pointer to aim the stream at the basin. Space pauses or resumes."
  onPointerDown={e=>{if(e.button!==0||!e.isPrimary)return;if(ref.current.mode==='demo')start();if(ref.current.mode!=='playing')return;move(e);e.currentTarget.setPointerCapture(e.pointerId);}}
  onPointerMove={e=>{if(ref.current.mode==='playing'&&(e.pointerType==='mouse'||e.buttons))move(e);}}>
 <svg viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden="true">
 <Falls stage={s.stage} stretch={stretch}/>
 <defs>
  <pattern id="ripple" width="95" height="28" patternUnits="userSpaceOnUse" patternTransform={`translate(${t*12%95},0)`}><path d="M5 15q15-8 30 0t30 0" stroke="#b4e9dc" opacity=".22" strokeWidth="2" fill="none"/></pattern>
 </defs>
 <g clipPath="url(#inside)">
 {Array.from({length:20},(_,i)=>{const y=180+(t*130+i*31)%215,cx=269+i*24;return <path key={i} d={`M${cx} ${y}q-4 15 2 33`} stroke="#e0fff3" strokeWidth={i%3===0?5:2} opacity=".7" fill="none"/>})}
 </g>
 <rect y="405" width="1000" height="295" fill="url(#ripple)"/>
 <path d={`M500 270Q500 365 ${x} 474`} fill="none" stroke="#124b69" strokeWidth="48" opacity=".32"/>
 <path d={`M500 270Q500 365 ${x} 474`} fill="none" stroke="#6be7e2" strokeWidth="30"/>
 <path d={`M500 270Q500 365 ${x} 474`} fill="none" stroke="#ecfff0" strokeWidth="6" strokeDasharray="20 16" strokeDashoffset={-t*170}/>
 <rect x="117" y="467" width="766" height="13" rx="6" fill="#194e64"/>
 <rect x="122" y="466" width="756" height="3" rx="2" fill="#b9e8df" opacity=".45"/>
 <g data-basin="" transform={`translate(${tx},586)`}>
  <ellipse cy="21" rx={r+12} ry="24" fill={active.color} opacity={lit?.32:.1}/>
  <path d={`M${-r} -22L${-r*.86} 29Q0 49 ${r*.86} 29L${r} -22Z`} fill="#123f59" stroke={active.color} strokeWidth="5"/>
  <path d={`M${-r*.78} ${25-progress*.41}Q0 ${34-progress*.41} ${r*.78} ${25-progress*.41}`} fill="none" stroke={active.color} strokeWidth="9" opacity=".75"/>
  <ellipse cy="-22" rx={r} ry="13" fill={active.color} opacity={lit?.96:.48}/>
  <text y="16" textAnchor="middle" fill="#fffbd6" fontSize={stretch<.55?41:33} fontFamily="Georgia" transform={`scale(1 ${stretch})`}>{active.icon}</text>
  {!lit&&<path d="M-16-69L0-53 16-69" stroke={active.color} fill="none" strokeWidth="7"/>}
 </g>
 {!lit&&running&&<path d={`M${x} 524H${tx}`} stroke={active.color} opacity=".9" strokeWidth="4" strokeDasharray="7 6"/>}
 <path d={`M${x} 481V${lit?564:684}`} stroke={lit?'#f8fff2':'#6ee1e9'} strokeWidth="19" opacity={lit?.9:.56} strokeDasharray="14 7" strokeDashoffset={-t*120}/>
 <g data-gate="" transform={`translate(${x},473) scale(1 ${stretch})`}>
  <rect x="-51" y="-24" width="102" height="41" rx="12" fill="#be6034" stroke="#ffdda6" strokeWidth="4"/>
  <path d="M-25-12l-12 9 12 9M25-12l12 9-12 9" stroke="#fff1b2" strokeWidth="4" fill="none"/>
  <circle r="19" fill="#ffcc83" stroke="#994d2a" strokeWidth="4"/>
  <path d="M-10 0h20M0-10v20" stroke="#9e602f" strokeWidth="4"/>
 </g>
 {lit&&!reduced&&Array.from({length:7},(_,i)=>{const phase=(t*2+i*.16)%1;return <circle key={i} cx={x+(i-3)*14*phase} cy={565-35*Math.sin(phase*Math.PI)} r={5*(1-phase)+1} fill="#efffdc" opacity={1-phase}/>})}
 </svg>
 </div>
 <div className="water-hud">
  <div><span>TIME</span><strong>{s.mode==='demo'?ROUND_SECONDS:Math.max(0,Math.ceil(ROUND_SECONDS-s.time))}<small>s</small></strong></div>
  <div className="stage-hud">
   <span>{s.mode==='demo'?'NIAGARA FALLS':active.name.toUpperCase()}</span>
   <div className="stage-dots" aria-label={`${s.mode==='demo'?0:s.completed} of 3 basins filled`}>{STAGES.map((_,i)=><i key={i} className={s.mode!=='demo'&&i<s.completed?'done':i===s.stage?'current':''}/>)}</div>
   {s.mode!=='demo'&&<div className="fill-meter" aria-label={`${active.name}: ${Math.round(progress)} percent full`}>
    <div><i style={{width:`${progress}%`,background:active.color}}/></div><strong>{Math.round(progress)}%</strong>
   </div>}
  </div>
  <div><span>SCORE</span><strong>{s.mode==='demo'?0:s.score}</strong></div>
 </div>
 {!ended&&<div className="flow-tip" aria-hidden="true">
  {s.mode==='demo'?'Follow the basin':s.mode==='paused'?'Paused':s.flash>0?`${STAGES[s.stage-1]?.name} filled!`:lit?'On target':tx>x?'Slide right →':'← Slide left'}
 </div>}
 {s.mode==='demo'&&<div className="water-overlay intro">
  <p className="eyebrow">{s.course==='rapids'?'RAPIDS · SMALLER TARGETS':'THREE BASINS · 45 SECONDS'}</p>
  <h2>Catch the falls.</h2>
  <p>Slide the copper gate to keep the stream inside the moving basin.</p>
  <button className="play" onClick={()=>start()}>Play the current</button>
  <small>Drag, move the mouse or use ← →</small>
 </div>}
 {s.mode==='paused'&&<div className="water-overlay paused"><h2>Current paused</h2><button className="play" onClick={togglePause}>Keep playing</button></div>}
 {ended&&<div className="water-overlay result">
  <p className="eyebrow">{s.course.toUpperCase()} · {s.completed}/3 BASINS · {record?'NEW BEST':'BEST '+best}</p>
  <h2>{s.mode==='finished'?'One more go?':catchRate>=90?'Gold current!':catchRate>=75?'Silver current!':'Bronze current!'}</h2>
  <p>{s.score.toLocaleString()} points · {catchRate}% caught<br/>{s.mode==='won'?'+'+timeBonus(s)+' for time · Gold at 90%':'Return to the centre between basins.'}</p>
  <button className="play" onClick={()=>start()}>Play again</button>
  <button className="switch" onClick={()=>start(s.course==='falls'?'rapids':'falls')}>{s.course==='falls'?'Try the rapids · smaller targets':'Back to the falls · wider targets'}</button>
 </div>}
 </section>
 <footer>
  <div className="gate-controls">{arrow(-1)}<span>SLIDE<br/><kbd>A</kbd> <kbd>D</kbd></span>{arrow(1)}</div>
  <div className="water-actions">{ended?<button data-share-trigger="" onClick={copyScore} aria-label="Copy score" aria-live="polite">{copied?'Copied!':'Copy'} </button>:<button disabled={!running&&s.mode!=='paused'} onClick={togglePause}>{s.mode==='paused'?'Resume':'Pause'}</button>}<button onClick={()=>start()}>Restart</button></div>
  <a className="planner-link" href="?mode=planner">Channel puzzles</a>
 </footer>
 <p className="water-sr" role="status" aria-live="polite">{announcement}</p>
 </main>;
}
