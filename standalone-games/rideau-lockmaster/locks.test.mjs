import test from 'node:test';
import assert from 'node:assert/strict';
import {passages, valves, par, dailyPassage, initialState, advance, allowed} from './web/locks.mjs';

function solve(p) {
  const actions=[...valves(p,p.initial,p.entry),'gate','move','gate',...valves(p,p.entry,p.exit),'gate','move'];
  let state=initialState(p);
  for(const action of actions){
    assert.ok(allowed(p,state,action));
    state=advance(p,state,action);
    assert.ok(state.water>=0 && state.water<=4);
  }
  assert.equal(state.boat,2);
  assert.equal(state.water,p.exit);
  for(const action of ['fill','drain','gate','move'])assert.equal(advance(p,state,action),state);
  return state.steps;
}
test('the published walkthroughs still complete all three locks in 28 moves',()=>{
  assert.deepEqual(passages.map(solve),[7,9,12]);
});
test('interlocks block invalid input without charging a move',()=>{
  const p=passages[1],s=initialState(p);
  for(const id of ['move','gate'])assert.equal(advance(p,s,id),s);
  const open=advance(p,advance(p,s,'fill'),'gate');
  for(const id of ['fill','drain'])assert.equal(advance(p,open,id),open);
  const inside=advance(p,open,'move');
  assert.equal(advance(p,inside,'move'),inside);
  assert.equal(s.steps,0, 'previous states remain intact for Undo');
});
test('valve puzzles can require overshooting and coming back',()=>{
  assert.deepEqual(valves({fill:2,drain:1},0,1),['fill','drain']);
  assert.deepEqual(valves({fill:1,drain:3},4,3),['drain','fill','fill']);
});
test('a full year of daily locks is repeatable and solvable in the stated par',()=>{
  const layouts=new Set();
  for(let i=0;i<366;i++){
    const t=Date.UTC(2026,11,12+i);
    const p=dailyPassage(new Date(t));
    assert.deepEqual(p,dailyPassage(new Date(t+86399999)));
    layouts.add([p.initial,p.entry,p.exit,p.fill,p.drain].join());
    assert.notEqual(p.fill,p.drain);
    assert.equal(solve(p),par(p));assert.ok(par(p)>=10);
  }
  assert.ok(layouts.size>25);
});
