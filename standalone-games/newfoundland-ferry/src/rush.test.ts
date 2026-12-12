import test from "node:test";
import assert from "node:assert/strict";
import {
  createRush,
  startRush,
  pauseRush,
  resumeRush,
  loadLane,
  tickRush,
  TARGET,
} from "./rush-engine.ts";
test("ready and pause freeze all clocks; resume restores sailing too", () => {
  const ready = createRush();
  assert.equal(tickRush(ready, 1), ready);
  const paused = pauseRush(startRush());
  assert.equal(tickRush(paused, 1), paused);
  assert.equal(resumeRush(paused).phase, "playing");
  const crossing = pauseRush({ ...startRush(), phase: "sailing" });
  assert.equal(resumeRush(crossing).phase, "sailing");
});
test("wrong lane retains car; correct lane boards exactly once", () => {
  const s = startRush();
  const wrong = loadLane(s, 2);
  assert.equal(wrong.current, s.current);
  assert.equal(wrong.loaded.length, 0);
  const good = loadLane(wrong, 0);
  assert.equal(good.loaded.length, 1);
  assert.equal(good.current, null);
  assert.equal(good.score, 100);
  assert.equal(loadLane(good, 0), good);
  assert.equal(s.loaded.length, 0);
});
test("all twelve cars can be boarded to complete the crossing", () => {
  let s = startRush();
  for (let i = 0; i < TARGET; i++) {
    assert.ok(s.current);
    s = loadLane(s, s.current.lane);
    for (let j = 0; j < 4 && s.phase === "playing"; j++) s = tickRush(s, 0.1);
  }
  assert.equal(s.phase, "sailing");
  assert.equal(s.loaded.length, TARGET);
  for (let j = 0; j < 31; j++) s = tickRush(s, 0.1);
  assert.equal(s.phase, "arrived");
  assert.ok(s.score > 1200);
});
test("missed cars recover; deadline ends safely and restart clears state", () => {
  let s = startRush();
  for (let i = 0; i < 72; i++) s = tickRush(s, 0.1);
  assert.equal(s.missed, 1);
  for (let i = 0; i < 5; i++) s = tickRush(s, 0.1);
  assert.ok(s.current);
  s = tickRush({ ...s, elapsed: 59.99 }, 0.1);
  assert.equal(s.phase, "ended");
  assert.equal(s.current, null);
  assert.equal(startRush().loaded.length, 0);
});
test("frame jumps are clamped and invalid inputs cannot mutate a run", () => {
  const s = startRush();
  assert.equal(tickRush(s, 100).elapsed, 0.1);
  assert.equal(tickRush(s, NaN), s);
  assert.equal(loadLane(s, -1), s);
  assert.equal(loadLane(s, 3), s);
  assert.equal(loadLane(pauseRush(s), 0).loaded.length, 0);
});
test("misses never send a car to a lane that already has four aboard", () => {
  let s = startRush();
  let skipped = 0;
  for (let i = 0; i < 2000 && s.phase === "playing"; i++) {
    if (s.current && s.current.lane === 1 && skipped < 3) {
      s = { ...s, current: { ...s.current, remaining: 0.01 } };
      s = tickRush(s, 0.1);
      skipped++;
    } else if (s.current) {
      assert.ok(s.loaded.filter((c) => c.lane === s.current?.lane).length < 4);
      s = loadLane(s, s.current.lane);
    } else s = tickRush(s, 0.1);
  }
  assert.equal(s.phase, "sailing");
  for (const lane of [0, 1, 2])
    assert.equal(s.loaded.filter((c) => c.lane === lane).length, 4);
});
import { deal, laneOrder, watches } from "./rush-engine.ts";
test("each deal has twelve vehicles with an equal spread over the three lanes", () => {
  for (const watch of [0,1,2] as const) {
    for (const value of [0, .11, .26, .7, .99]) {
      const order = deal(watch, () => value);
      if (watch === 0) assert.equal(order[0], 0);
      for (const lane of [0,1,2]) assert.equal(order.filter(i => i === lane).length, 4);
    }
  }
});
test("the three shifts all award 2,100 points for a clean 12 and rotate signs only at midnight", () => {
  for (const watch of [0,1,2] as const) {
    let run = startRush(watch,false,deal(watch, () => .47));
    for (let i = 0; i < TARGET; i++) {
      assert.deepEqual(laneOrder(run), watch !== 2 || i < 4 ? [0,1,2] : i < 8 ? [1,2,0] : [2,0,1]);
      assert.ok(run.current);
      run = loadLane(run, run.current.lane);
      for (let n = 0; n < 8 && run.phase === "playing"; n++) run = tickRush(run,.1);
    }
    assert.equal(run.score,2100);
    assert.equal(run.phase,"sailing");
    assert.equal(run.longest,12);
    assert.equal(run.errors,0);
  }
});
test("each shift has a distinct clock and untimed practice holds the vehicle indefinitely", () => {
  for (const watch of [0,1,2] as const) {
    const start = startRush(watch,true);
    let practice = start;
    for (let i=0;i<650;i++) practice=tickRush(practice,.1);
    assert.equal(practice.elapsed,0);
    assert.equal(practice.current,start.current);
    let run = startRush(watch);
    assert.equal(tickRush({...run,elapsed:watches[watch].seconds-.02},.1).phase,"ended");
    run=loadLane(run,(run.current!.lane+1)%3);
    assert.equal(run.errors,1);
    assert.equal(run.combo,0);
    run=loadLane(run,run.current!.lane);
    assert.equal(run.combo,1);
  }
});
