// The two gates never open together. A passage needs five gate and boat moves
// plus two shortest paths through the chamber's five possible water levels.
export const passages = [
  {name:'Morning at the lower reach',entry:1,exit:3,initial:1},
  {name:'Down to the village wharf',entry:3,exit:0,initial:2},
  {name:'The last evening passage',entry:0,exit:4,initial:3}
].map(p=>({...p,fill:1,drain:1}));

export function valves(p, from, to) {
  const visited = new Set([from]);
  const queue = [{water:from, path:[]}];
  for (const {water,path} of queue) {
    if (water === to) return path;
    for (const action of ['fill','drain']) {
      const next = water + (action==='fill' ? p.fill : -p.drain);
      if (next<0 || next>4 || visited.has(next)) continue;
      visited.add(next);
      queue.push({water:next,path:[...path,action]});
    }
  }
  throw new Error('Unreachable lock level');
}
export const par = p=>5+valves(p,p.initial,p.entry).length+valves(p,p.entry,p.exit).length;

// Each pair can reach every level. Rotate the four valve types and exhaust
// their harder layouts before repeating one, even on consecutive UTC days.
const schedules=[[2,1],[1,2],[1,3],[3,1]].map(([fill,drain])=>{
  const choices=[];
  for(let a=0;a<=4;a++) for(let b=0;b<=4;b++) {
    if(a===b) continue;
    for(let c=0;c<=4;c++){
      const p={initial:a,entry:b,exit:c,fill,drain};
      if(b!==c && par(p)>=10) choices.push(p);
    }
  }
  return choices;
});
export function dailyPassage(date=new Date()) {
  const key=date.toISOString().slice(0,10);
  const day=Math.floor(date.getTime()/86400000);
  const choices=schedules[day%schedules.length];
  // A prime step larger than the 80 possible layouts permutes their order.
  const index=Math.floor(day/schedules.length)*97%choices.length;
  return {...choices[index],key,name:'The daily lock'};
}

export function initialState(p) {return {water:p.initial,boat:0,gate:null,steps:0};}
export function target(s){return s.boat===0?'entry':'exit';}
export function allowed(p,s,action) {
  if(s.boat===2) return false;
  switch(action) {
    case 'fill': return !s.gate && s.water+p.fill<=4;
    case 'drain': return !s.gate && s.water-p.drain>=0;
    case 'gate': return !!s.gate || s.water===p[target(s)];
    case 'move': return s.gate===target(s);
    default: return false;
  }
}
export function advance(p,s,action) {
  if(!allowed(p,s,action)) return s;
  const next={...s,steps:s.steps+1};
  if(action==='fill') next.water+=p.fill;
  if(action==='drain') next.water-=p.drain;
  if(action==='gate') next.gate=s.gate?null:target(s);
  if(action==='move') next.boat++;
  return next;
}
