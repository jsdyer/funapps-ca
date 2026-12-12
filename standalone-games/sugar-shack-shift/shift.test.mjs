import test from 'node:test';
import assert from 'node:assert/strict';
import {opening, advance, grade, bestPossible, actions} from './web/shift.mjs';

test('Classic strategy gives 29 points and a fresh pan', () => {
  const start = opening();
  const first = advance(start, 'stoke');
  const second = advance(first, 'stoke');
  const third = advance(second, 'draw');
  assert.deepEqual([start.syrup,first.syrup,second.syrup,third.syrup], [30,48,76,26]);
  assert.deepEqual([third.heat,third.turn,third.logs,third.bottles,third.points],[7,3,4,1,29]);
  assert.equal(bestPossible(start),114);
});

test('The amber band is inclusive and only values above 95 scorch', () => {
  assert.deepEqual([64,65,75,85,86].map(grade),[0,20,30,20,0]);
  const state = {...opening(), heat:1, syrup:91, logs:0};
  assert.equal(advance(state,'stoke'),null);
  const limit = advance(state, 'simmer');
  assert.equal(limit.syrup,95);
  assert.equal(limit.scorched,false);
  const fresh = advance(limit, 'simmer');
  assert.deepEqual([fresh.syrup,fresh.heat,fresh.scorched],[26,2,true]);
});

test('Daily openings repeat, differ by date and have attainable maxima', () => {
  const start = opening('2026-12-12');
  assert.deepEqual(start,opening('2026-12-12'));
  assert.notDeepEqual(start.winds,opening('2026-12-13').winds);
  const target = bestPossible(start);
  let position = start;
  for (let i=0;i<12;i++) {
    position = actions.map(a => advance(position, a)).find(n => n && bestPossible(n) === target);
    assert.ok(position);
  }
  assert.equal(position.points,target);
  for (const action of actions) assert.equal(advance(position,action),null);
});
