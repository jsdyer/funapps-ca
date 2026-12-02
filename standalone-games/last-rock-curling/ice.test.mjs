import test from 'node:test';
import assert from 'node:assert/strict';
import { ice, layout, dailyDate, deliver, advance, measure, compareDistances } from './web/ice.mjs';

function run(board, aim, weight, sweeping = false) {
  deliver(board, aim, weight);
  for (let frames = 0; frames < 2400; frames++) if (!advance(board, sweeping)) return board;
  assert.fail('The shot never came to rest');
}
test('daily layouts reproduce, change with the date and reject impossible dates', () => {
  assert.deepEqual(layout('daily:2026-12-01'), layout('daily:2026-12-01'));
  assert.notDeepEqual(layout('daily:2026-12-01'), layout('daily:2026-12-02'));
  const now = new Date('2026-12-01T00:00:00Z');
  assert.equal(dailyDate('2026-11-12', now), '2026-11-12');
  assert.equal(dailyDate('2026-02-31', now), '2026-12-01');
  assert.equal(dailyDate(null, now), '2026-12-01');
});
test('sweeping carries a free draw farther with less curl', () => {
  function openLane(sweep) {
    const board = layout('free ice');
    board.rocks.slice(0, 2).forEach(r => { r.active = false; });
    return run(board, 0, 50, sweep).rocks[2];
  }
  const plain = openLane(false), swept = openLane(true);
  assert.ok(swept.y < plain.y - 20);
  assert.ok(Math.abs(swept.x - ice.centre) < Math.abs(plain.x - ice.centre));
});
test('a hit can remove a counter, and either blue rock can count', () => {
  const board = layout('takeout');
  board.rocks[0].y = 24;
  board.rocks[0].x = ice.centre;
  board.rocks[1].x = ice.centre + 50;
  board.rocks[2].y = 48;
  board.rocks[2].x = ice.centre;
  run(board, 0, 80);
  assert.equal(board.rocks[0].active, false);
  board.rocks[1].x = ice.centre; board.rocks[1].y = ice.tee;
  assert.equal(measure(board).opponent, 0);
});
test('only rocks touching the house can score, and matched draws can tie', () => {
  const board = layout('measure');
  board.rocks[0].active = board.rocks[1].active = false;
  board.rocks[2].x = ice.centre; board.rocks[2].y = ice.tee + ice.house + ice.radius;
  assert.equal(measure(board).won, true);
  board.rocks[2].y++;
  assert.equal(measure(board).won, false);
  assert.equal(compareDistances(Infinity, Infinity), 0);
  assert.equal(compareDistances(22, Infinity), 1);
  assert.equal(compareDistances(30, 20), -1);
});
test('daily sheets allow a winner on both sides and across ice speeds', () => {
  for (let i = 0; i < 90; i++) {
    const board = layout('regression:' + i);
    const drawAim = Math.round(-board.turn * 21 * board.bend / .064);
    const drawWeight = Math.round(50 + (Math.sqrt(board.drag / 32) - 1) / .004);
    const solvable = [0, 16, -16, 31, -31].some(offset =>
      measure(run(structuredClone(board), drawAim + offset, drawWeight)).won);
    assert.ok(solvable, 'No winning line for regression sheet ' + i);
  }
});
