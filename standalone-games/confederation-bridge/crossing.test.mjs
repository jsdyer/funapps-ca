import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advance, dailyRoute, hazardAhead, hint, laneSteer, newRun, score, span, stamps} from './web/crossing.mjs';

const step = 1/60;
test('Retry route restores traffic, collectibles and gusts',()=>{
  const first = newRun(1234);
  const retry = newRun(1234);
  for(let i=0;i<1320;i++){
    advance(first,{steer:0},step);
    advance(retry,{steer:0},step);
  }
  assert.deepEqual(first.entities,retry.entities);
  assert.equal(first.x,retry.x);
  assert.equal(first.gust,retry.gust);
  assert.equal(first.nerves,retry.nerves);
});

test('The clear central hump pays double, and a trailer still costs the view',()=>{
  const viewAt = (km,truck=false)=>{
    const s=newRun(17);
    s.km=km;s.distance=80*km/span;s.peek=1;
    s.entities=truck?[{active:true,kind:'truck',at:s.distance+.8,x:s.x}]:[];
    advance(s,{steer:0,peek:true},step);
    return s.view/step;
  };
  assert.equal(viewAt(1),1);
  assert.equal(viewAt(5),.3);
  assert.equal(viewAt(6.5),2);
  assert.equal(viewAt(6.5,true),.3);
});
test('A short game cannot score multiple copies of the same pickup',()=>{
  const s=newRun(7);
  s.entities=[{active:true,kind:'stamp',x:s.x,at:.1,badge:3}];
  for(let i=0;i<40;i++) advance(s,{steer:0},step);
  assert.equal(s.glimpses,1);
  assert.equal(s.album.size,1);
  assert.equal(score(s),125+Math.floor(22*s.km));
});
test('A glancing scrape rebounds. Holding against concrete eventually ends a run.',()=>{
  const s=newRun(29);
  s.entities=[];
  for(let i=0;i<600;i++)advance(s,{steer:1},step);
  assert.equal(s.result,'pulled over');
  assert.equal(s.scrapes,7);
  assert.equal(s.nerves,100);
});
test('Full album and clean crossings remain attainable across traffic seeds',()=>{
  for(let seed=0;seed<40;seed++){
    const s=newRun(seed);
    while(!s.result && s.elapsed < 90){
      const next=s.entities.find(e=>e.active);
      const x=next ? (next.kind==='stamp' ? next.x : -next.x) : 0;
      advance(s,{steer:(x-s.x)*4},step);
    }
    assert.equal(s.result,'arrived');
    assert.equal(s.album.size,stamps.length);
    assert.equal(s.scrapes+s.bumps,0);
    assert.equal(score(s),500+250+s.glimpses*125+s.passes*45+Math.floor(s.km*22));
  }
});

test('Daily traffic agrees across time zones and rotates at UTC midnight',()=>{
  const today=dailyRoute(new Date('2026-12-12T23:59:59Z'));
  const same=dailyRoute(new Date('2026-12-13T04:59:59+05:00'));
  const tomorrow=dailyRoute(new Date('2026-12-13T00:00:00Z'));
  assert.equal(today.day,'2026-12-12');
  assert.deepEqual(today,same);
  assert.notDeepEqual(newRun(today.seed).entities,newRun(tomorrow.seed).entities);
});

test('Truck and ice warnings never steer into danger when a gust overlaps',()=>{
  for (const kind of ['truck','ice']) for(const x of [-.42,.42]){
    const s=newRun(2);
    s.entities=[{active:true,kind,at:1.6,x}];
    s.dir=-Math.sign(x);
    s.gust=1.2;
    assert.equal(hazardAhead(s),s.entities[0]);
    assert.match(hint(s),x>0 ? /keep left/ : /keep right/);
    s.entities[0].active=false;
    assert.equal(hazardAhead(s),null);
    assert.match(hint(s),/Gust coming/);
  }
});

test('One tap reaches either lane, settles and then releases control even on ice',()=>{
  for(const lane of [-1,1]) for(const ice of [0,1.5]){
    const s=newRun(23);
    s.x=-lane*.77;
    s.ice=ice;
    while(s.elapsed<2.2){
      const steer=laneSteer(s,lane);
      if(steer===null) break;
      advance(s,{steer},step);
    }
    assert.ok(s.elapsed<2.2);
    for(let i=0;i<30;i++) advance(s,{steer:0},step);
    assert.ok(Math.abs(s.x-lane*.5)<.05);
    assert.equal(s.scrapes,0);
  }
});

test('Lane taps can finish a full month of daily routes with a human reaction delay',()=>{
  for(let day=1;day<=31;day++){
    const date=new Date(Date.UTC(2026,11,day));
    const s=newRun(dailyRoute(date).seed);
    let action, lane;
    while(!s.result && s.elapsed<90){
      const next=s.entities.find(e=>e.active);
      // React half a second after the chevrons are visible at cruise speed.
      if(next && next!==action && next.at-s.distance<1.25){
        action=next;
        lane=(next.kind==='stamp'?1:-1)*Math.sign(next.x);
      }
      const steer=lane ? laneSteer(s,lane) : 0;
      if(steer===null) lane=null;
      advance(s,{steer:steer || 0},step);
    }
    assert.equal(s.result,'arrived');
    assert.equal(s.album.size,5);
    assert.equal(s.bumps+s.scrapes,0);
  }
});
