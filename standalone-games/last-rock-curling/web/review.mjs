import { ice, stepTime } from './ice.mjs';

const cmPerUnit = 182.88 / ice.house;

export function beginReview(board, aim, weight) {
  return {
    aim, weight,
    path: [{x: ice.centre, y: ice.start, swept: false}],
    blueStarts: board.rocks.slice(0, 2).map(({x, y}) => ({x, y})),
    movingTime: 0,
    sweepTime: 0
  };
}

// Each point records how the stone reached it. Keep the exact transition point
// when the brush changes and sample the line in rink units, independent of FPS.
export function sampleShot(shot, rock, fromX, fromY, sweeping) {
  if (rock.x === fromX && rock.y === fromY) return;
  shot.movingTime += stepTime;
  if (sweeping) shot.sweepTime += stepTime;
  const last = shot.path.at(-1);
  if (last.swept !== sweeping) {
    shot.path.push({x: fromX, y: fromY, swept: last.swept});
    shot.path.push({x: rock.x, y: rock.y, swept: sweeping});
  } else if (Math.hypot(rock.x - last.x, rock.y - last.y) >= 1.7) {
    shot.path.push({x: rock.x, y: rock.y, swept: sweeping});
  }
}

export function finishReview(shot, board, distance) {
  const rock = board.rocks[2];
  const last = shot.path.at(-1);
  if (last.x !== rock.x || last.y !== rock.y) {
    shot.path.push({x: rock.x, y: rock.y, swept: last.swept});
  }
  shot.lateral = Math.round((rock.x - ice.centre) * cmPerUnit);
  shot.depth = Math.round((ice.tee - rock.y) * cmPerUnit);
  shot.inPlay = rock.active;
  shot.distance = distance;
  shot.shifted = shot.blueStarts.map((start, i) =>
    Math.hypot(start.x - board.rocks[i].x, start.y - board.rocks[i].y) > .25
  );
}

export function coachingTip(shot) {
  if (shot.distance <= 12) return 'That draw is within 12 cm of the button. Try repeating the delivery.';
  if (shot.shifted[1]) return 'The guard moved. Change your aim to give it more room on the next draw.';
  if (shot.shifted[0]) return 'You moved the blue counter. Try the same weight with a different line to change the contact.';
  if (Math.abs(shot.depth) > Math.abs(shot.lateral)) {
    if (shot.depth < 0) return 'The draw came up short. Try a little more weight, or start sweeping earlier.';
    return 'The draw ran long. Try a little less weight or a shorter sweep.';
  }
  return 'The line finished wide. Adjust your aim towards the centre and keep the same weight.';
}

export function compareShots(current, previous) {
  if (!previous) return '';
  if (!Number.isFinite(previous.distance)) return Number.isFinite(current.distance) ? 'This time you reached the house.' : 'Both shots finished outside the house.';
  if (!Number.isFinite(current.distance)) return 'Your previous stone was in the house.';
  const gain = previous.distance - current.distance;
  if (!gain) return 'You matched your previous distance.';
  return Math.abs(gain) + ' cm ' + (gain > 0 ? 'closer to' : 'farther from') + ' the button than your previous shot.';
}
