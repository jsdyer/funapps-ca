import test from'node:test';import assert from'node:assert/strict';import{newDrive,startDrive,pauseDrive,resumeDrive,driveStep,TOUR_SECONDS}from'./web/arcade-engine.js';
test('ready screen does not consume cruise time',()=>{const s=newDrive();driveStep(s,{},.2);assert.equal(s.elapsed,0);});
test('cruise begins without holding accelerator and brakes slow it',()=>{const s=startDrive();for(let i=0;i<20;i++)driveStep(s,{},.1);assert.ok(s.z>0);assert.equal(s.speed,55);for(let i=0;i<10;i++)driveStep(s,{brake:true},.1);assert.equal(s.speed,25);});
test('postcard collection is automatic, requires steering, and awards once',()=>{const s=startDrive();s.objects=[{id:1,kind:'photo',x:.7,y:.99,taken:false}];driveStep(s,{},.1);assert.equal(s.photos,0);s.objects=[{id:2,kind:'photo',x:0,y:.99,taken:false}];driveStep(s,{},.1);assert.equal(s.photos,1);driveStep(s,{},.1);assert.equal(s.photos,1);});
test('rocks cost bumps without ending the casual cruise',()=>{const s=startDrive();s.objects=[{id:1,kind:'rock',x:0,y:.99,taken:false}];driveStep(s,{},.1);assert.equal(s.bumps,1);assert.equal(s.photos,0);assert.equal(s.status,'driving');});
test('pause freezes time and resumes safely',()=>{const s=startDrive();pauseDrive(s);const copy=JSON.stringify(s);driveStep(s,{right:true},.2);assert.equal(JSON.stringify(s),copy);resumeDrive(s);driveStep(s,{right:true},.1);assert.ok(s.x>0);});
test('frame-independent steering, finite delta, one finish award, clean restart',()=>{const a=startDrive(),b=startDrive();for(let i=0;i<10;i++)driveStep(a,{right:true},.02);for(let i=0;i<20;i++)driveStep(b,{right:true},.01);assert.ok(Math.abs(a.x-b.x)<1e-8);driveStep(a,{},NaN);for(let i=0;i<600;i++)driveStep(a,{},.1);assert.equal(a.status,'finished');assert.equal(a.elapsed,TOUR_SECONDS);const score=a.score;driveStep(a,{},.1);assert.equal(a.score,score);assert.equal(startDrive().photos,0);});

import {legAt,lane,TRACK,cleanBonus} from './web/arcade-engine.js';
import {project,trackAt} from './web/landscape.js';
test('touch coordinates line up with the car on every bend and stay right of centre',()=>{
  for(const bend of [-.18,0,.18]){
    for(const x of [-TRACK,0,TRACK]){
      assert.equal(lane(trackAt(project(x,1,bend))),x);
      for(const p of [.08,.45,.82,1]){
        assert.ok(project(x,p,bend)>project(-1,p,bend));
        assert.ok(project(x,p,bend)<project(1,p,bend));
      }
    }
  }
});
test('all 27 cards and the clean finish are reachable at different frame rates',()=>{
  for(const fps of [15,30,60,120]){
    const s=startDrive();
    while(s.status==='driving'){
      const item=s.objects.find(o=>!o.taken);
      const target=item?.kind==='photo'?item.x:item?.x===0?TRACK:0;
      driveStep(s,{target},1/fps);
    }
    assert.deepEqual(s.album,[6,7,7,7]);
    assert.equal(s.bestStreak,27);assert.equal(s.bumps,0);assert.equal(s.score,3100);
  }
});
test('parked steering cannot fill the album, and a new drive clears every badge',()=>{
  const s=startDrive();
  while(s.status==='driving')driveStep(s,{},.1);
  assert.equal(s.album[3],0);
  assert.ok(s.bumps>0);
  assert.equal(s.score,s.photos*100+cleanBonus(s.bumps));
  assert.equal(cleanBonus(10),0);
  assert.deepEqual(startDrive().album,[0,0,0,0]);
  assert.equal(legAt(TOUR_SECONDS),3);
});
