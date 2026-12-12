import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lights} from './web/signals.mjs';
import {chooseWatch, sampleCycle, scoreSignal} from './web/rhythm.mjs';

const phases = [1, 2, 1, 2, 1, 5];
const perfect = [{start:7,end:8}, {start:10,end:11}, {start:13,end:14}];

test('the published cycle includes the trailing eclipse; the score stops at the last release', () => {
  assert.deepEqual(sampleCycle(phases,-0.1), {lit:false,step:-1});
  assert.deepEqual(sampleCycle(phases,0), {lit:true,step:0});
  assert.deepEqual(sampleCycle(phases,1), {lit:false,step:1});
  assert.deepEqual(sampleCycle(phases,6), {lit:true,step:4});
  assert.deepEqual(sampleCycle(phases,11.99), {lit:false,step:5});
  assert.equal(sampleCycle(phases,12).step,6);
  assert.equal(scoreSignal(phases,perfect).score,100);
  assert.deepEqual(scoreSignal(phases,perfect).actual,phases.slice(0,-1));
});

test('light durations and gaps both affect the score, including missed and extra signals', () => {
  const fast = [0, .1, .2].map(start => ({start,end:start+.04}));
  assert.ok(scoreSignal(phases,fast).score < 5);
  const longGap = [{start:0,end:1}, {start:5,end:6}, {start:8,end:9}];
  assert.equal(scoreSignal(phases,longGap).score,80);
  assert.equal(scoreSignal(phases,perfect.slice(0,1)).score,20);
  assert.ok(scoreSignal(phases,[...perfect,{start:17,end:18}]).score < 100);
  assert.equal(scoreSignal(phases,[]).score,0);
  assert.throws(() => scoreSignal(phases,[{start:0,end:1},{start:.5,end:1.2}]), RangeError);
});

test('every deck has three different source lights, progressing from one to three flashes', () => {
  for (const draw of [0,.25,.55,.99]) {
    const deck = chooseWatch(lights, () => draw);
    assert.equal(new Set(deck.map(light=>light.id)).size,3);
    assert.deepEqual(deck.map(l=>l.durations.length/2),[1,2,3]);
    for (const light of deck) assert.equal(light.durations.reduce((sum,v)=>sum+v,0),light.period);
  }
});

test('daily lookouts use reproducible ordered choices and cover the full station collection', async () => {
  const {dailyWatch, lookoutChoices, characteristic, fieldNotes} = await import('./web/keeper.mjs');
  const seen = new Set();
  for (let day = 1; day <= 60; day++) {
    const date = new Date(Date.UTC(2026, 0, day)).toISOString().slice(0, 10);
    const deck = dailyWatch(lights, date);
    assert.deepEqual(deck, dailyWatch(lights, date));
    for (const station of deck) {
      seen.add(station.id);
      const picks = lookoutChoices(lights, station, date);
      assert.deepEqual(picks, lookoutChoices(lights, station, date));
      assert.equal(new Set(picks).size, 3);
      assert.ok(picks.includes(station));
      assert.ok(characteristic(station).includes(station.colour));
      assert.ok(fieldNotes[station.id]);
    }
  }
  assert.equal(seen.size, lights.length);
});

test('a watch challenge round trips through the URL and rejects bad station lists', async () => {
  const {sharedDeck} = await import('./web/rhythm.mjs');
  const deck = chooseWatch(lights);
  const code = deck.map(station => station.id).join(',');
  assert.deepEqual(sharedDeck([...lights].reverse(), code), deck);
  for (const bad of [null, '', 'atl-487', code + ',extra', 'atl-487,atl-487,atl-487', 'atl-487,unknown,atl-336']) {
    assert.equal(sharedDeck(lights, bad), null);
  }
});
