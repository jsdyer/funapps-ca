export const ice = { width: 244, height: 350, centre: 122, tee: 92, house: 61, radius: 7, start: 313, back: 22 };
export const stepTime = 1 / 120;

export function dailyDate(query, now = new Date()) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(query || '')) {
    const candidate = new Date(query + 'T12:00:00Z');
    if (!Number.isNaN(candidate.getTime()) && candidate.toISOString().slice(0, 10) === query) return query;
  }
  return now.toISOString().slice(0, 10);
}

function randomFor(key) {
  let state = 2166136261;
  for (const letter of key) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function stone(kind, x, y) {
  return { kind, x, y, vx: 0, vy: 0, active: true };
}

export function layout(key) {
  const random = randomFor(key);
  const turn = random() < 0.5 ? -1 : 1;
  const drag = 30 + random() * 4;
  const bend = 0.048 + random() * 0.032;
  const angle = random() * Math.PI * 2;
  const distance = 13 + random() * 22;
  const board = {
    turn, drag, bend,
    rocks: [
      stone('opponent', ice.centre + Math.cos(angle) * distance, ice.tee + Math.sin(angle) * distance),
      stone('guard', ice.centre + (random() - 0.5) * 82, ice.tee + 80 + random() * 20),
      stone('player', ice.centre, ice.start)
    ]
  };
  // Each generated puzzle must admit a winning shot. Test a few draws on copies
  // of the sheet. If those lines are blocked, set the counters wide of a draw.
  const drawWeight = Math.round(50 + (Math.sqrt(drag / 32) - 1) / .004);
  const drawAim = Math.round(-turn * 21 * bend / .064);
  for (const offset of [0, 16, -16, 31, -31]) {
    const trial = { ...board, rocks: board.rocks.map(rock => ({ ...rock })) };
    deliver(trial, drawAim + offset, drawWeight);
    while (advance(trial, false)) { /* fixed simulation step */ }
    if (measure(trial).won) return board;
  }
  board.rocks[0].x = ice.centre + turn * 27;
  board.rocks[1].x = ice.centre - turn * 39;
  return board;
}

export function deliver(board, aim, weight) {
  const rock = board.rocks[2];
  // The base draw weight stops on the tee line on an unswept sheet.
  const speed = Math.sqrt(2 * 32 * (ice.start - ice.tee)) * (1 + (weight - 50) * 0.004);
  const angle = Math.atan2(aim, ice.start - ice.tee);
  rock.vx = Math.sin(angle) * speed;
  rock.vy = -Math.cos(angle) * speed;
}

function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const distance = Math.hypot(dx, dy);
  if (!distance || distance >= ice.radius * 2) return;
  const nx = dx / distance, ny = dy / distance;
  const overlap = (ice.radius * 2 - distance) / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const approach = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (approach <= 0) return;
  const impulse = 0.94 * approach;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
}

export function advance(board, sweeping) {
  for (const rock of board.rocks) {
    const speed = Math.hypot(rock.vx, rock.vy);
    if (!rock.active || !speed) continue;
    const player = rock.kind === 'player';
    const swept = player && sweeping;
    const nextSpeed = Math.max(0, speed - board.drag * (swept ? .844 : 1) * stepTime);
    // Curl turns the velocity without adding energy and is strongest late in the draw.
    const angle = player ? board.turn * board.bend * (swept ? .266 : 1) * (1 + Math.max(0, 1 - speed / 110)) * stepTime : 0;
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const vx = rock.vx, vy = rock.vy;
    rock.vx = (vx * cos - vy * sin) / speed * nextSpeed;
    rock.vy = (vx * sin + vy * cos) / speed * nextSpeed;
    rock.x += rock.vx * stepTime;
    rock.y += rock.vy * stepTime;
    if (rock.x < ice.radius || rock.x > ice.width - ice.radius || rock.y + ice.radius < ice.back || rock.y > ice.height) {
      rock.active = false;
      rock.vx = rock.vy = 0;
    }
  }
  for (let i = 0; i < board.rocks.length; i++) {
    for (let j = i + 1; j < board.rocks.length; j++) {
      if (board.rocks[i].active && board.rocks[j].active) collide(board.rocks[i], board.rocks[j]);
    }
  }
  return board.rocks.some(r => r.active && (r.vx !== 0 || r.vy !== 0));
}

export function distanceToButton(rock) {
  if (!rock.active) return Infinity;
  const distance = Math.hypot(rock.x - ice.centre, rock.y - ice.tee);
  // A stone touching the outside ring still counts. The 12-foot house sets the scale.
  return distance <= ice.house + ice.radius ? Math.round(distance * 182.88 / ice.house) : Infinity;
}

export function measure(board) {
  const distance = distanceToButton(board.rocks[2]);
  const opponent = Math.min(...board.rocks.slice(0, 2).map(distanceToButton));
  const won = Number.isFinite(distance) && distance < opponent;
  return { distance, opponent, won, tied: Number.isFinite(distance) && distance === opponent };
}

export function compareDistances(first, second) {
  if (first === second) return 0;
  return first < second ? 1 : -1;
}
