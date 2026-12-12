import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// Exercise the single-file arcade release. The older standalone engine has its own rules.
const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8');
function setup(random=()=>.1){
  const elements=new Map();
  const noop=()=>{};
  const $=id=>{
    if(!elements.has(id)) elements.set(id,{
      getContext:noop, classList:{add:noop,remove:noop}, focus:noop,
    });
    return elements.get(id);
  };
  const context=vm.createContext({document:{getElementById:$}, performance:{now:()=>0},
    random, setTimeout:noop});
  const src=html.slice(html.indexOf("'use strict';"), html.indexOf('/* ---------- Input'));
  vm.runInContext(src+`
    Math.random=random;
    W=380; H=520; start();
    globalThis.game={
      get ticket(){return [...ticket]}, get stack(){return [...stack]},
      get serving(){return [...serving.stack]}, get score(){return score},
      get time(){return timeLeft}, get state(){return state},
      get drops(){return items.map(it=>it.key)},
      catch(key){catchItem({key,x:190})}, pause,resume,spawn,newTicket
    };
  `,context);
  return context.game;
}

const order=['pita','beef','onion','tomato','sauce'];
test('first ticket is the Halifax classic and later tickets only swap the diced toppings',()=>{
  for(const roll of [0,.95]){
    const game=setup(()=>roll);
    assert.deepEqual([...game.ticket],order);
    const expected=roll===0 ? ['pita','beef','tomato','onion','sauce'] : order;
    for(let i=0;i<100;i++) assert.deepEqual([...game.newTicket()],expected);
  }
});
test('every extra costs two seconds and stays off the donair',()=>{
  const game=setup();
  game.catch('pita'); game.catch('beef');
  for(const key of ['lettuce','mozz','banana','tzatziki','pineapple']) game.catch(key);
  assert.deepEqual([...game.stack],['pita','beef']);
  assert.equal(game.time,50);
  for(const key of order.slice(2)) game.catch(key);
  assert.deepEqual([...game.serving],order);
  assert.deepEqual([...game.stack],[]);
  assert.equal(game.score,11+12+11+12+13+75);
});
test('the first drops introduce the tray and pausing retains the current catch',()=>{
  const game=setup();
  game.spawn(); game.spawn();
  assert.deepEqual([...game.drops],['pita','beef']);
  game.catch('pita'); game.pause();
  assert.equal(game.state,'paused');
  game.resume();
  assert.equal(game.state,'play');
  assert.deepEqual([...game.stack],['pita']);
  assert.equal(game.time,60);
});
