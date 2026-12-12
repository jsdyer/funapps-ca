export type RunMode = 'demo' | 'playing' | 'paused' | 'won' | 'over';
export type Route = 'valley' | 'ridge';
export type TrailObject = { id:number; kind:'rock'|'postcard'; x:number; y:number; hit:boolean };
export type RunState = {
  mode:RunMode; route:Route; elapsed:number; distance:number; y:number; vy:number; hearts:number;
  cards:number; highCards:number; invincible:number; nextSpawn:number; serial:number; objects:TrailObject[];
  event:'card'|'hit'|null; eventTime:number; jumpBuffer:number;
};
export const RUN_SECONDS=48;
export const GROUND=374;
const RUNNER=164;
const courses = {
  // Times are when the object crosses the hiker, independent of screen width.
  valley:Array.from({length:10},(_,i)=>[
    {at:2+i*4.6,kind:'low'}, {at:3.65+i*4.6,kind:'rock'}, {at:5.05+i*4.6,kind:'high'}
  ]).flat(),
  ridge: Array.from({length:8},(_,i)=>[
    {at:2+i*5.8,kind:'low'}, {at:3.1+i*5.8,kind:'rock'}, {at:4.2+i*5.8,kind:'high'},
    {at:5.55+i*5.8,kind:'rock'}, {at:6.6+i*5.8,kind:'high'}
  ]).flat()
};
export const cardCount = (route:Route)=>courses[route].filter(o=>o.kind!=='rock').length;
export const pointsFor = (s:RunState)=>Math.floor(s.elapsed)*5+s.cards*50;
export function newRun(mode:RunMode='playing',route:Route='valley'):RunState {
  return {mode,route,elapsed:0,distance:0,y:GROUND,vy:0,hearts:3,cards:0,highCards:0,invincible:0,
    nextSpawn:0,serial:0,objects:[],event:null,eventTime:0,jumpBuffer:0};
}
export function jump(s:RunState):RunState {
  if(s.mode!=='playing' && s.mode!=='demo')return s;
  if(s.y>=GROUND-.1)return {...s,vy:-650};
  // An input just before landing still counts, without enabling a midair jump.
  return s.vy>0 ? {...s,jumpBuffer:.105} : s;
}
export function pauseRun(s:RunState):RunState { return s.mode==='playing'?{...s,mode:'paused',jumpBuffer:0}:s; }
export function resumeRun(s:RunState):RunState { return s.mode==='paused'?{...s,mode:'playing'}:s; }
const distanceAt = (t:number,route:Route) => (route==='ridge'?272:218)*t+.89*t*t;

export function tickRun(previous:RunState,delta:number):RunState {
  if(previous.mode!=='playing'&&previous.mode!=='demo') return previous;
  const dt=Math.max(0,Math.min(.05,Number.isFinite(delta)?delta:0, RUN_SECONDS-previous.elapsed));
  if(!dt)return previous;
  const course=courses[previous.route];
  let s={...previous,objects:previous.objects.map(o=>({...o}))};
  if(s.mode==='demo'&&s.objects.some(o=>!o.hit&&(o.kind==='rock'||o.y<GROUND-60)&&o.x>RUNNER&&o.x<253))s=jump(s);
  s.elapsed+=dt;
  s.distance=distanceAt(s.elapsed,s.route);
  const step=s.distance-previous.distance;
  s.invincible=Math.max(0,s.invincible-dt);
  s.eventTime=Math.max(0,s.eventTime-dt);
  s.y=Math.min(GROUND,s.y+s.vy*dt+880*dt*dt);
  s.vy+=1760*dt;
  if(s.y===GROUND){s.vy=s.jumpBuffer>0?-650:0;s.jumpBuffer=0;}
  s.jumpBuffer=Math.max(0,s.jumpBuffer-dt);
  while(s.serial<course.length&&s.elapsed>=s.nextSpawn){
    const spec=course[s.serial];
    s.objects.push({id:s.serial++,kind:spec.kind==='rock'?'rock':'postcard',
      x:RUNNER+distanceAt(spec.at,s.route)-previous.distance,
      y:GROUND-(spec.kind==='rock'?12:spec.kind==='high'?112:30),hit:false});
    // Prepare objects beyond the widest supported screen. No end-of-run ghosts.
    s.nextSpawn=(course[s.serial]?.at??Infinity)-7;
  }
  for(const o of s.objects){
    o.x-=step;if(o.hit)continue;
    const close=Math.abs(o.x-RUNNER)<(o.kind==='rock'?28:34);
    if(close&&o.kind==='postcard'&&Math.abs(o.y-(s.y-40))<53){
      o.hit=true;s.cards++;if(o.y<GROUND-60)s.highCards++;
      s.event='card';s.eventTime=.72;
    }
    if(close&&o.kind==='rock'&&s.y>GROUND-39&&s.invincible===0){
      o.hit=true;if(s.mode==='playing')s.hearts--;
      s.invincible=1.0;s.event='hit';s.eventTime=.72;
    }
  }
  s.objects=s.objects.filter(o=>o.x>-60);
  if(s.mode==='playing'&&s.hearts<=0)s.mode='over';
  else if(s.mode==='playing'&&s.elapsed>=RUN_SECONDS){s.elapsed=RUN_SECONDS;s.mode='won';}
  if(s.mode==='demo'&&s.elapsed>=RUN_SECONDS)return newRun('demo',s.route);
  return s;
}
