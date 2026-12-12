import {test} from 'node:test';
import assert from 'node:assert/strict';
import {advance, newRun, score, span, stamps} from './web/crossing.mjs';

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
