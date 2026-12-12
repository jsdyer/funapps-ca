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

import {chart} from './web/overhead.js';

test('the map projects every path inside the right lane and taps invert the bends',()=>{
  for(const [w,h] of [[308,430],[556,230],[768,840],[1280,640],[1770,420]]){
    for(let z=0;z<11000;z+=67){
      const view=chart(w,h,z);
      assert.ok(Math.abs(view.y(1)-view.carY)<1e-6);
      for(const progress of [0,.25,.5,.75,1]){
        const y=view.y(progress);
        const centre=view.centre(y);
        for(const track of [-TRACK,0,TRACK]){
          const x=view.x(track,y);
          assert.ok(x>centre && x<centre+view.width && x>0 && x<w);
          assert.ok(Math.abs(view.track(x/w,y/h)-track)<1e-6);
        }
      }
    }
  }
});

test('following the map with brakes keeps postcards fixed to the same road coordinates',()=>{
  const s=startDrive();
  for(let i=0;i<400;i++){
    const before=chart(390,690,s.z);
    const marks=s.objects.map(o=>[o,before.mile(before.y(o.y))]);
    driveStep(s,{brake:i%60<30},.1);
    const after=chart(390,690,s.z);
    for(const [o,mile] of marks)if(s.objects.includes(o))assert.ok(Math.abs(mile-after.mile(after.y(o.y)))<1e-6);
  }
});

import {newSteering} from './web/arcade-engine.js';
function controller(hz,start=0){
  const s=startDrive(),c=newSteering();
  s.x=start;c.reset(start);
  const frame=()=>{c.update(s);driveStep(s,c.input,1/hz);};
  const timeTo=x=>{
    const before=s.elapsed;
    for(let i=0;i<hz && Math.abs(s.x-x)>1e-8;i++)frame();
    assert.ok(Math.abs(s.x-x)<1e-8);
    return s.elapsed-before;
  };
  return {s,c,frame,timeTo};
}

test('one tap shifts once, holding crosses both tracks and a direct tap closes the gap faster',()=>{
  for(const hz of [15,30,60,120,144]){
    const {s,c,frame,timeTo}=controller(hz,-TRACK);
    c.press('d','right',s);
    frame();
    assert.ok(s.x>-TRACK);
    c.release('d',s);
    timeTo(0);
    assert.ok(s.elapsed<=.12+1/hz);
    for(let i=0;i<hz/2;i++)frame();
    assert.equal(s.x,0);
    c.aim(-TRACK);timeTo(-TRACK);
    c.press('d','right',s);
    assert.ok(timeTo(TRACK)<=.28+2/hz);
    c.release('d',s);
    c.aim(-10);
    assert.ok(timeTo(-TRACK)<=.15+1/hz);
  }
});

test('newest direction wins immediately through overlapping touches and braking',()=>{
  const {s,c,frame}=controller(60);
  c.press(1,'right',s);
  c.press(2,'brake',s);
  frame();
  const first=s.x;
  c.press(3,'left',s);
  frame();
  assert.ok(s.x<first);
  c.release(1,s);
  assert.equal(c.input.brake,true);
  assert.equal(c.active('left'),true);
  assert.equal(c.active('right'),false);
  c.reset(s.x);
  assert.equal(c.input.brake,false);
  assert.equal(c.active('left'),false);
  for(let i=0;i<20;i++)frame();
  assert.equal(Math.abs(s.x),0);
});

test('double taps queue a crossing but reversing before the centre turns back immediately',()=>{
  const {s,c,frame,timeTo}=controller(60,-TRACK);
  for(let i=0;i<2;i++){c.press('d','right',s);c.release('d',s);}
  assert.equal(c.input.target,TRACK);
  frame();frame();
  const before=s.x;
  c.press('a','left',s);frame();
  assert.ok(s.x<before);
  timeTo(-TRACK);
  c.aim(TRACK); // A direct postcard tap takes over from a held key.
  assert.ok(timeTo(TRACK)<.17);
  for(let i=0;i<15;i++)frame();
  assert.equal(s.x,TRACK);
});
