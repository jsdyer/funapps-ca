import test from 'node:test';import assert from 'node:assert/strict';
import {newRun,tickRun,jump,pauseRun,resumeRun,GROUND,RUN_SECONDS} from '../src/quick-engine.ts';
test('the attract screen moves immediately without spending lives',()=>{let s=newRun('demo');for(let i=0;i<600;i++)s=tickRun(s,1/60);assert.equal(s.mode,'demo');assert.equal(s.hearts,3);assert.ok(s.distance>2000);assert.ok(s.objects.length>0);});
test('jump clears a rock; a grounded collision costs one heart',()=>{const rock={id:1,kind:'rock' as const,x:164,y:GROUND-12,hit:false};let grounded=tickRun({...newRun(),objects:[rock],nextSpawn:10},.016);assert.equal(grounded.hearts,2);let airborne={...newRun(),y:GROUND-65,objects:[rock],nextSpawn:10};assert.equal(tickRun(airborne,.016).hearts,3);assert.equal(jump(jump(newRun())).vy,-650);});
test('collectibles score once and impact grace prevents stacked damage',()=>{const s={...newRun(),nextSpawn:10,objects:[{id:1,kind:'postcard' as const,x:164,y:GROUND-31,hit:false}]};const collected=tickRun(s,.016);assert.equal(collected.cards,1);assert.equal(tickRun(collected,.016).cards,1);const rock={id:1,kind:'rock' as const,x:164,y:GROUND-12,hit:false};assert.equal(tickRun({...newRun(),objects:[rock,{...rock,id:2}],nextSpawn:10},.016).hearts,2);});
test('pause freezes the world and resume does not reset progress',()=>{const before=tickRun(newRun(),.04),paused=pauseRun(before);assert.equal(tickRun(paused,5),paused);assert.equal(resumeRun(paused).elapsed,before.elapsed);assert.equal(newRun().cards,0);assert.equal(newRun().hearts,3);});
test('a whole run is winnable by jumping at visible obstacles',()=>{let s=newRun();for(let i=0;i<5000&&s.mode==='playing';i++){if(s.objects.some(o=>o.kind==='rock'&&!o.hit&&o.x>164&&o.x<250))s=jump(s);s=tickRun(s,1/60);}assert.equal(s.mode,'won');assert.equal(s.elapsed,RUN_SECONDS);assert.equal(s.hearts,3);assert.ok(s.cards>0);assert.equal(tickRun(s,1),s);});
test('three hits end the run and large/nonfinite deltas cannot skip time',()=>{let s=newRun();for(let i=0;i<3;i++)s=tickRun({...s,invincible:0,objects:[{id:i,kind:'rock',x:164,y:GROUND-12,hit:false}],nextSpawn:10},.016);assert.equal(s.mode,'over');assert.equal(tickRun(newRun(),100).elapsed,.05);assert.equal(tickRun(newRun(),NaN).elapsed,0);});

import {cardCount,pointsFor,type Route} from '../src/quick-engine.ts';
for(const route of ['valley','ridge'] as Route[])for(const hz of [20,60,120]){
 test(route+' every postcard is collectible at '+hz+' Hz',()=>{
  let s=newRun('playing',route);
  while(s.mode==='playing'){
   if(s.objects.some(o=>!o.hit&&o.x>164&&o.x<255&&(o.kind==='rock'||o.y<GROUND-60)))s=jump(s);
   s=tickRun(s,1/hz);
  }
  assert.equal(s.mode,'won');assert.equal(s.hearts,3);
  assert.equal(s.cards,cardCount(route));assert.ok(s.highCards>0);
  assert.equal(pointsFor(s),240+cardCount(route)*50);
  assert.equal(s.objects.some(o=>o.x>164),false);
 });
}
test('input just before landing is buffered once and pause clears it',()=>{
 const s=jump({...newRun(),y:GROUND-8,vy:500});
 assert.equal(tickRun(s,.02).vy,-650);
 assert.equal(tickRun(resumeRun(pauseRun(s)),.02).vy,0);
});
