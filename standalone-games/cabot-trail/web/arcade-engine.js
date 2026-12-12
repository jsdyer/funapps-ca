export const TOUR_SECONDS=55;
export const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const PLACES=['Ingonish','Neils Harbour','Pleasant Bay','Chéticamp'];
export const legAt=elapsed=>clamp(Math.floor(elapsed/(TOUR_SECONDS/PLACES.length)),0,PLACES.length-1);
export const TRACK=.54;
export const aligned=(driver,track)=>Math.abs(driver-track)<.255;
export const lane=x=>Math.round(clamp(x/TRACK,-1,1))*TRACK;
export const cleanBonus=bumps=>Math.max(0,4-bumps)*100;

// A key or wheel button makes one deliberate step. A sustained press crosses
// the second track without having to wait for the OS to repeat the key.
const buttonSeconds=.12, pointSeconds=.075, repeatAfter=.16;
export function newSteering(){
  const held=new Map();
  const input={target:0,brake:false,direct:false};
  let direction=0,since=0;
  function sync(s){
    let next=0;
    input.brake=false;
    // Map iteration follows press order. The latest direction wins even if
    // the other finger hasn't left its button. Braking remains independent.
    for(const id of held.values()){
      if(id==='brake')input.brake=true;
      else next=id==='right'?1:-1;
    }
    if(next===direction)return;
    direction=next;
    if(!direction)return;
    input.direct=false;
    since=s.elapsed;
    // Reversing before reaching the middle must actually turn back. A
    // second tap in the same direction can still queue the far track.
    const reversing=(input.target-s.x)*direction<0;
    input.target=reversing
      ? (s.x*direction>=0?direction*TRACK:0)
      : clamp(lane(input.target)+direction*TRACK,-TRACK,TRACK);
  }
  return {
    input,
    active:id=>[...held.values()].includes(id),
    press(key,id,s){held.set(key,id);sync(s);},
    release(key,s){if(held.delete(key))sync(s);},
    aim(x){
      input.direct=true;
      input.target=clamp(x,-TRACK,TRACK);
    },
    update(s){
      if(direction && !input.direct && s.elapsed-since>=repeatAfter)input.target=direction*TRACK;
    },
    reset(x){
      held.clear();direction=0;
      input.brake=false;input.direct=false;input.target=lane(x);
    }
  };
}

export function newDrive(){
  return {status:'ready',elapsed:0,z:0,x:0,speed:45,daylight:TOUR_SECONDS,objects:[],
    serial:0,spawn:.7,photos:0,bumps:0,score:0,invulnerable:0,event:'',eventTime:0,
    album:PLACES.map(()=>0),streak:0,bestStreak:0};
}
export function startDrive(){return {...newDrive(),status:'driving'};}
export function pauseDrive(s){if(s.status==='driving')s.status='paused';}
export function resumeDrive(s){if(s.status==='paused')s.status='driving';}
export function driveStep(s,input,seconds){
  if(s.status!=='driving'||!Number.isFinite(seconds)||seconds<=0)return;
  let left=Math.min(seconds,.25);
  while(left>0 && s.status==='driving'){
    const dt=Math.min(left,1/60,TOUR_SECONDS-s.elapsed);
    left-=dt;
    tick(s,input,dt);
  }
}

// Familiar opening sequence, then distinct lines through each stretch of coast.
// Each group has three postcards and one rock. No two objects are simultaneous.
const route=[
  [0,-1, 1, 0],[1,0,-1,1],[-1,0,1,1],[0,1,0,-1],
  [-1,1,0,0],[1,-1,1,-1],[0,-1,1,0],[1,-1,1,1],[-1,1,-1,0]
].flat();

function tick(s,input,dt){
  s.elapsed=Math.min(TOUR_SECONDS,s.elapsed+dt);
  s.daylight=TOUR_SECONDS-s.elapsed;
  s.speed+=clamp((input.brake?25:55)-s.speed,-70*dt,32*dt);
  s.z+=s.speed*dt*3.5;
  s.eventTime=Math.max(0,s.eventTime-dt);
  s.invulnerable=Math.max(0,s.invulnerable-dt);
  const direction=Number(!!input.right)-Number(!!input.left);
  if(direction)s.x+=direction*1.8*dt;
  else if(Number.isFinite(input.target)){
    const travel=TRACK*dt/(input.direct?pointSeconds:buttonSeconds);
    s.x+=clamp(input.target-s.x,-travel,travel);
  }
  s.x=clamp(s.x,-1,1);
  s.spawn-=dt;
  if(s.spawn<=0){
    const i=s.serial++;
    s.objects.push({id:i,kind:i%4===3?'rock':'photo',x:route[i%route.length]*TRACK,y:0,taken:false});
    s.spawn+=1.45;
  }
  for(const o of s.objects){
    const before=o.y;
    o.y+=dt*(s.speed/55)*.32;
    if(before>=1||o.y<1||o.taken)continue;
    o.taken=true;
    const hit=aligned(s.x,o.x);
    if(o.kind==='photo'){
      if(!hit){s.streak=0;continue;}
      s.photos++;s.score+=100;
      s.streak++;s.bestStreak=Math.max(s.bestStreak,s.streak);
      const leg=legAt(s.elapsed);
      s.album[leg]++;
      s.event=s.album[leg]===1?PLACES[leg]+' +100':s.streak>=3?s.streak+' in a row! +100':'Postcard +100';
      s.eventTime=1;
    }else if(hit && !s.invulnerable){
      s.bumps++;s.streak=0;s.invulnerable=1.5;
      s.event='Bump! Keep cruising';s.eventTime=1;
    }
  }
  s.objects=s.objects.filter(o=>o.y<1.3);
  if(s.elapsed>=TOUR_SECONDS){
    s.status='finished';s.score+=cleanBonus(s.bumps);
  }
}
