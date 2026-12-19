import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// Exercise the arcade release. The older standalone engine has its own rules.
const html=readFileSync(new URL('../web/index.html',import.meta.url),'utf8');
function setup(){
  const elements=new Map();
  const noop=()=>{};
  const $=id=>{
    if(!elements.has(id)) elements.set(id,{
      getContext:()=>({drawImage:noop}), classList:{add:noop,remove:noop}, focus:noop,
      toggleAttribute:noop, removeAttribute:noop,
    });
    return elements.get(id);
  };
  const context=vm.createContext({document:{getElementById:$}, performance:{now:()=>0},requestAnimationFrame:noop});
  const src=html.slice(html.indexOf("'use strict';"), html.indexOf('/* ---------- Input'));
  vm.runInContext(src+`
    W=380; H=520; tray.w=.255*W; start();
    globalThis.game={
      get lives(){return lives}, get misses(){return misses}, get mode(){return mode},
      get streak(){return streak}, get wrong(){return wrong}, get progress(){return portion()},
      get signals(){
        const target=items.find(it=>it.key===ticket[step]);
        return items.map(it=>signalFor(it,target));
      },
      get race(){return sprintTime()}, get trayLane(){return Math.round((tray.target/W-.12)/.19)},
      shiftTray, challengeText, readMode,
      get ticket(){return [...ticket]}, get stack(){return [...stack]},
      get serving(){return [...serving.stack]}, get score(){return score},
      get time(){return timeLeft}, get state(){return state},
      get drops(){return items.map(it=>it.key)},
      get landing(){return items.map(it=>[it.key,it.lane,it.progress])},
      get best(){return best}, get served(){return served},
      restart(day,training=false,variant){ pinnedDay=day; start(training,variant); },
      move(lane){ tray.target=laneX(lane); },
      tick(dt=1/60){ if(state==='play') update(dt) },
      pixelFrame(){
        let frame;
        pixelShop={paint(ctx,data){frame=data}};
        render();
        pixelShop=undefined;
        return frame;
      },
      catch(key){catchItem({key,x:190})}, pause,resume,spawn,newTicket,halifaxDay,readChallenge
    };
  `,context);
  return context.game;
}

const order=['pita','beef','onion','tomato','sauce'];
test('first ticket is the Halifax classic and later tickets only swap the diced toppings',()=>{
  const game=setup(), firstToppings=new Set();
  assert.deepEqual([...game.ticket],order);
  for(let i=0;i<100;i++){
    const ticket=[...game.newTicket()];
    firstToppings.add(ticket[2]);
    assert.deepEqual(ticket, ticket[2]==='onion' ? order : ['pita','beef','tomato','onion','sauce']);
  }
  assert.equal(firstToppings.size,2);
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
  game.tick();
  game.resume();
  assert.equal(game.state,'play');
  assert.deepEqual([...game.stack],['pita']);
  assert.equal(game.time,60);
});
test('Halifax day rolls over at local midnight, including daylight saving',()=>{
  const game=setup();
  for(const [iso,day] of [['2025-01-01T03:59:59Z','2024-12-31'],['2025-01-01T04:00Z','2025-01-01'],
                          ['2025-07-02T02:59Z','2025-07-01'],['2025-07-02T03:00Z','2025-07-02']]){
    assert.equal(game.halifaxDay(new Date(iso)),day);
  }
  assert.equal(game.readChallenge('2024-02-29'),'2024-02-29');
  for (const invalid of ['2025-02-29','2024-20-20','9999-01-01','x','']) assert.equal(game.readChallenge(invalid),'');
});
test('replays preserve the lanes and tickets while the following day changes them',()=>{
  const game=setup();
  const sample=day=>{
    game.restart(day);
    for(let i=0;i<30;i++) game.spawn();
    return [game.landing,game.newTicket(),game.newTicket()];
  };
  const original=sample('2025-01-01');
  assert.deepEqual(sample('2025-01-01'),original);
  assert.notDeepEqual(sample('2025-01-02'),original);
});
test('a missed first pita is replaced by the very next drop',()=>{
  const game=setup();
  game.move(0);
  for(let i=0;i<220;i++) game.tick();
  assert.equal(game.score,0);
  assert.ok(game.drops.includes('pita'));
});
test('practice teaches one slower untimed order and saves no scores',()=>{
  const game=setup(); game.restart('2025-01-01',true);
  for(let i=0;i<60;i++) game.catch('lettuce');
  assert.equal(game.time,60);
  for(const key of order) game.catch(key);
  assert.equal(game.state,'over');
  assert.equal(game.served,1);
  assert.equal(game.best,0);
});
test('a final penalty ends the round immediately and a replay clears progress',()=>{
  const game=setup();
  game.catch('pita');
  for(let i=0;i<30;i++) game.catch('mozz');
  assert.equal(game.time,0);
  assert.equal(game.state,'over');
  assert.equal(game.best,11);
  game.restart('2025-01-01');
  assert.equal(game.score,0); assert.equal(game.time,60); assert.equal(game.state,'play');
  assert.equal(game.best,11);
});
test('full timed rounds give each drop its own beat and enough time to reach it',()=>{
  const game=setup();
  for(const fps of [30,60,120]){
    game.restart('2025-01-01');
    for(let i=0;i<fps*60;i++){
      const drops=game.landing;
      for(let j=1;j<drops.length;j++){
        assert.ok(drops[j-1][2]-drops[j][2]>.23);
        assert.notEqual(drops[j][1],drops[j-1][1]);
      }
      if(drops.length){
        const [key,lane]=drops[0];
        game.move(key===game.ticket[game.stack.length] ? lane : (lane+2)%5);
      }
      game.tick(1/fps);
    }
    game.tick(1/fps);
    assert.equal(game.state,'over');
    assert.ok(game.served>=9,game.served+' served at '+fps+' Hz');
    assert.ok(game.score>=1800);
  }
});

test('the alternate view reads the live tray and ticket without changing the daily shift',()=>{
  const a=setup(), b=setup();
  for(const g of [a,b]) g.restart('2026-12-12');
  for(let i=0;i<600;i++){
    const frame=b.pixelFrame();
    const {target,ticket,step,stack,overTray,fallingY,size,ty,items}=frame;
    assert.deepEqual([...stack],[...a.stack]);
    assert.equal(target,items.find(it=>it.key===ticket[step]));
    if(target){
      const y=fallingY(target,size,ty);
      assert.ok(y>0 && y<ty);
      if(!overTray(target.lane)) {
        a.move(target.lane);
        b.move(target.lane);
      }
    }
    a.tick();
    b.tick();
  }
  assert.ok(a.served>0);
  assert.equal(a.score,b.score);
  assert.equal(a.time,b.time);
  assert.deepEqual([...a.landing].map(x=>[...x]),[...b.landing].map(x=>[...x]));
});

test('the catch, wait and skip signals follow the ticket and never treat a real topping as an extra',()=>{
  const g=setup();
  g.spawn();g.spawn();g.spawn();
  assert.deepEqual([...g.signals],['catch','later','skip']);
  g.catch('pita');
  assert.deepEqual([...g.signals],['later','catch','skip']);
  g.catch('sauce');
  assert.deepEqual([...g.stack],['pita']);
  assert.equal(g.time,60);
  assert.equal(g.streak,1);
  assert.equal(g.wrong,0);
  g.catch('mozz');
  assert.equal(g.streak,0);
  assert.equal(g.wrong,1);
  assert.equal(g.time,58);
});

test('a single direction tap advances the tray by one lane and stays on the counter',()=>{
  const g=setup();
  for(const expected of [3,4,4]){g.shiftTray(1);assert.equal(g.trayLane,expected);}
  for(const expected of [3,2,1,0,0]){g.shiftTray(-1);assert.equal(g.trayLane,expected);}
});

function sprint(g,early,fps=60){
  g.restart('2026-12-12',false,'sprint');
  for(let i=0;g.state==='play' && i<fps*48;i++){
    const k=g.signals.indexOf('catch');
    if(k!==-1 && (early || g.landing[k][2]>.85))g.move(g.landing[k][1]);
    g.tick(1/fps);
  }
  assert.equal(g.served,3);
  assert.equal(g.state,'over');
  assert.equal(g.wrong,0);
  return g.race;
}

test('sprint rewards early alignment, ends at three orders and keeps the fastest time apart from the daily score',()=>{
  const g=setup(), slow=sprint(g,false), fast=sprint(g,true);
  assert.ok(fast+30<slow);
  assert.equal(g.best,fast);
  assert.equal(sprint(g,false),slow);
  assert.equal(g.best,fast);
  assert.match(g.challengeText('view=counter'),/3 donairs in .*day=2026-12-12&mode=sprint&view=counter$/s);
  for(const fps of [30,120])assert.ok(Math.abs(sprint(g,true,fps)-fast)<=1);
  g.restart('2026-12-12');
  assert.equal(g.best,0);
  assert.equal(g.time,60);
});

test('sprint penalties add two seconds and pause freezes the clock',()=>{
  const g=setup();g.restart('2026-12-12',false,'sprint');
  g.catch('lettuce');assert.equal(g.race,20);
  g.pause();g.tick(.5);assert.equal(g.race,20);
  g.resume();g.tick(.1);assert.equal(g.race,21);
  assert.equal(g.wrong,1);
});

test('Last Call charges a life for missing gold or catching red, never for a blue clock',()=>{
  const g=setup();g.restart('2026-12-12',false,'last-call');
  g.catch('tomato');
  assert.equal(g.lives,3);
  g.move(0);
  for(let i=0;i<60*5 && g.misses===0;i++)g.tick();
  assert.equal(g.lives,2);
  assert.equal(g.misses,1);
  g.catch('pita');g.catch('tzatziki');
  assert.equal(g.lives,1);
  assert.equal(g.state,'play');
  g.catch('lettuce');
  assert.equal(g.state,'over');
  assert.equal(g.lives,0);
  assert.equal(g.best,11);
  assert.match(g.challengeText('view=pixels'),/mode=last-call&view=pixels$/);
  g.restart('2026-12-12',false,'last-call');
  assert.equal(g.lives,3);
  assert.equal(g.misses,0);
  assert.equal(g.best,11);
});

test('all shifts keep each lane free of hidden extras even when the tray stays in place',()=>{
  const g=setup();
  for(const mode of ['daily','last-call','sprint']){
    for(const day of ['2026-01-01','2026-07-03','2026-12-12']){
      g.restart(day,false,mode);
      for(let i=0;i<42*30 && g.state==='play';i++){
        const lanes=g.landing.map(it=>it[1]);
        assert.equal(new Set(lanes).size,lanes.length);
        assert.ok(g.signals.filter(s=>s==='catch').length<=1);
        g.tick(1/30);
      }
    }
  }
});

test('challenge links combine a validated shift with the player’s camera and mix',()=>{
  const g=setup();
  for(const mode of ['toString','__proto__','unrecognised','',null])assert.equal(g.readMode(mode),'daily');
  g.restart('2026-12-12',false,'other');
  assert.equal(g.mode,'daily');
  for(const view of ['','view=counter&','view=pixels&','view=stand&']){
    const recipe=view+'style=paper&time=night&weather=stars';
    assert.ok(g.challengeText(recipe).endsWith('?day=2026-12-12&'+recipe));
  }
  assert.match(g.challengeText(),/funapps.ca\/play\/donair-dash\/\?day=2026-12-12$/);
});
