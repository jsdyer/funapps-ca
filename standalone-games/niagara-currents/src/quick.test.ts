import test from 'node:test';import assert from 'node:assert/strict';
import {STAGES,ROUND_SECONDS,fresh,begin,pause,resume,aim,steer,tick,basin,inGlow} from './quick-engine.ts';
test('demo flows immediately and a new round resets it completely',()=>{let s=fresh();for(let i=0;i<90;i++)s=tick(s,1/60);assert.ok(s.time>1);assert.ok(s.fill>0);assert.equal(s.mode,'demo');assert.deepEqual(begin(),fresh('playing'));});
test('water collected and spilled is conserved during a stage',()=>{let s=begin();for(let i=0;i<120;i++)s=tick(s,1/60);assert.ok(Math.abs(s.collected+s.spilled-s.time*6)<1e-8);assert.ok(s.collected>0);s=aim(s,.12);for(let i=0;i<60;i++)s=tick(s,1/60);assert.ok(s.spilled>0);assert.ok(Math.abs(s.collected+s.spilled-s.time*6)<1e-8);});
test('following the light completes all three stages within the round',()=>{let s=begin(),steps=0;while(s.mode==='playing'&&steps++<3000){s=aim(s,basin(s));s=tick(s,1/60);}assert.equal(s.mode,'won');assert.equal(s.completed,3);assert.ok(s.time<ROUND_SECONDS);assert.ok(Math.abs(s.collected-STAGES.reduce((v,x)=>v+x.goal,0))<1e-6);assert.ok(s.score>=840);assert.equal(tick(s,.02),s);});
test('missing the water ends with a recoverable replay and no negative quantities',()=>{let s=aim(begin(),.12);for(let i=0;i<3000&&s.mode==='playing';i++)s=tick(s,1/60);assert.equal(s.mode,'finished');assert.equal(s.time,ROUND_SECONDS);assert.ok(s.fill>=0);assert.ok(s.score>=0);assert.equal(begin().spilled,0);assert.equal(begin().completed,0);});
test('pause preserves all state, resume does not reset progress, frame gaps are capped',()=>{let s=tick(begin(),.05);s=pause(s);assert.equal(tick(s,100),s);const r=resume(s);assert.equal(r.fill,s.fill);assert.equal(r.time,s.time);assert.equal(r.mode,'playing');assert.equal(tick(begin(),100).time,.05);assert.equal(tick(begin(),NaN).time,0);});
test('input bounds and stage target bounds stay inside the waterworks',()=>{let s=steer(begin(),1);for(let i=0;i<100;i++)s=tick(s,.05);assert.ok(s.x<=.88);assert.ok(s.x>=.12);assert.equal(aim(s,-10).aim,.12);assert.equal(aim(s,99).aim,.88);assert.equal(aim(s,NaN),s);for(let stage=0;stage<3;stage++)for(let t=0;t<50;t++){const n={...begin(),stage,stageTime:t};assert.ok(basin(n)>.12);assert.ok(basin(n)<.88);}assert.equal(inGlow(begin()),true);});
import {accuracy,timeBonus,radius} from './quick-engine.ts';
test('last frame awards no water beyond the countdown',()=>{
 const s=tick({...begin(),time:44.99},.05);
 assert.equal(s.time,45);assert.equal(s.mode,'finished');
 assert.ok(Math.abs(s.collected-.06)<1e-8);
});
test('pause cancels a moving gate without a jump on resume',()=>{
 const s=tick(steer(begin(),1),.05);
 assert.equal(tick(resume(pause(s)),.05).x,s.x);
});
for(const course of ['falls','rapids'] as const)for(const hz of [20,60,120]){
 test(course+' is playable with the keyboard at '+hz+' Hz',()=>{
  let s=begin(course);
  while(s.mode==='playing'){
   const gap=basin(s)-s.x;
   assert.ok(basin(s)-radius(s)>.01&&basin(s)+radius(s)<.99);
   s=tick(steer(s,Math.abs(gap)<.012?0:Math.sign(gap)),1/hz);
  }
  assert.equal(s.mode,'won');assert.equal(s.completed,3);
  assert.ok(accuracy(s)>=85);assert.equal(s.score,840+timeBonus(s));
  assert.ok(Math.abs(s.collected+s.spilled-6*s.time)<1e-8);
 });
}
