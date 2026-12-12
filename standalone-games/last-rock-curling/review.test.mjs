import test from 'node:test';
import assert from 'node:assert/strict';
import { ice, layout, deliver, advance } from './web/ice.mjs';
import { beginReview, sampleShot, finishReview, coachingTip, compareShots } from './web/review.mjs';

test('the recorded line starts at the hack and marks actual swept and unswept ice', () => {
  const board = layout('club practice');
  const player = board.rocks[2];
  const shot = beginReview(board, 5, 40);
  deliver(board, shot.aim, shot.weight);
  for (let tick = 0; tick < 1200; tick++) {
    const {x, y} = player;
    const sweeping = tick >= 60 && tick < 120;
    const moving = advance(board, sweeping);
    sampleShot(shot, player, x, y, sweeping);
    if (!moving) break;
  }
  finishReview(shot, board, Infinity);
  assert.deepEqual(shot.path[0], {x: ice.centre, y: ice.start, swept: false});
  assert.equal(shot.path.at(-1).x, player.x);
  assert.equal(shot.path.at(-1).y, player.y);
  assert.ok(shot.path.some(p => p.swept));
  assert.equal(shot.path.at(-1).swept, false);
  assert.ok(Math.abs(shot.sweepTime - .5) < .0001);
  assert.ok(shot.movingTime > shot.sweepTime);
});

test('the review distinguishes guard contact and a long or short unobstructed draw', () => {
  const board = layout('club practice');
  const shot = beginReview(board, -6, 50);
  const player = board.rocks[2];
  player.x = ice.centre; player.y = ice.tee + 15;
  finishReview(shot, board, 45);
  assert.equal(shot.depth, -45);
  assert.match(coachingTip(shot), /came up short/);
  player.y = ice.tee - 15;
  finishReview(shot, board, 45);
  assert.match(coachingTip(shot), /ran long/);
  board.rocks[1].x += 4;
  finishReview(shot, board, 45);
  assert.match(coachingTip(shot), /guard moved/);
});

test('same-sheet comparison distinguishes ties, improvements and out-of-house throws', () => {
  assert.equal(compareShots({distance: 38}, null), '');
  assert.match(compareShots({distance: 31}, {distance: 38}), /7 cm closer/);
  assert.match(compareShots({distance: 38}, {distance: 31}), /7 cm farther/);
  assert.match(compareShots({distance: 38}, {distance: 38}), /matched/);
  assert.match(compareShots({distance: 34}, {distance: Infinity}), /reached the house/);
  assert.match(compareShots({distance: Infinity}, {distance: 34}), /previous stone was in/);
  assert.match(compareShots({distance: Infinity}, {distance: Infinity}), /both shots/i);
});
