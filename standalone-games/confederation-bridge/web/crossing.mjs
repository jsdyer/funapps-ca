// One distance unit is one second on cruise control. All inputs use SI seconds.
export const span = 12.9;
export const stamps = ['Light', 'Sail', 'Gull', 'Waves', 'Maple'];
export const peak = km => km >= 6.1 && km < 6.8;
const clamp = (n, a, b) => Math.max(a, Math.min(n, b));
export const kmAt = distance => span * distance / 80;
const weatherAt = km => km < 2.4 ? 'Clear' : km < 4.8 ? 'Wind' :
  km < 6.1 ? 'Fog' : km < 7.4 ? 'Clear' : km < 10.3 ? 'Snow' : km < 12 ? 'Ice' : 'Clear';

export function dailyRoute(date = new Date()) {
  const day = date.toISOString().slice(0,10);
  return {day, seed: Number(day.replaceAll('-', ''))};
}

// Stop assisting once the wagon is settled. Gusts still need manual correction.
export function laneSteer(s, lane) {
  const error = lane * .5 - s.x;
  if (Math.abs(error) < .02 && Math.abs(s.vx) < .12) return null;
  return clamp(error * 5 - s.vx * (s.ice ? 1.2 : .14), -1, 1);
}

export function hazardAhead(s) {
  const next = s.entities.find(e => e.active && e.at > s.distance);
  if (!next || next.kind === 'stamp' || next.at - s.distance > 1.75) return null;
  return next;
}

function randomSequence(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Space pickups and obstacles by road distance so easing off buys reaction
// time without bunching the traffic. Each stretch of five stamps has one of each.
export function newRun(seed) {
  const rng = randomSequence(seed);
  const entities = [];
  let stamp = 0;
  let side = 1;
  let order = [];
  let at = 3.4;
  for (let i = 0; at < 78.9; i++) {
    if (rng() < 0.58) side = -side;
    const first = i === 0;
    const weather = weatherAt(kmAt(at));
    const kind = i % 2 === 0 ? 'stamp' : (weather === 'Ice' || weather === 'Snow') && (i % 4 === 1) ? 'ice' : 'truck';
    const entity = {at, kind, x: first ? 0.36 : side * (kind === 'stamp' ? 0.58 : 0.42), active: true};
    if (kind === 'stamp') {
      if (stamp % stamps.length === 0) {
        order = stamps.map((_, n) => n);
        for (let j = order.length - 1; j > 0; j--) {
          const k = Math.floor(rng() * (j + 1));
          [order[j], order[k]] = [order[k], order[j]];
        }
      }
      entity.badge = order[stamp++ % stamps.length];
    }
    if (kind === 'truck') entity.paint = Math.floor(rng() * 3);
    entities.push(entity);
    at += (i < 4 ? 2.45 : at > 42 ? 1.72 : 2.04) + rng() * 0.36;
  }
  return {
    seed, rng, entities, distance: 0, km: 0, elapsed: 0, speed: 1, x: 0.36,
    vx: 0, wind: 0, dir: 0, gust: 0, nextGust: 15.2, peek: 0, ice: 0,
    glimpses: 0, album: new Set(), bumps: 0, scrapes: 0, passes: 0,
    view: 0, look: 0, rate: 0, nerves: 0, safe: 0, shake: 0, weather: 'Clear',
    message: 'Drive through the gold stamps', until: 3, result: null
  };
}

export function score(s) {
  return Math.max(0, Math.floor(22 * s.km) + s.glimpses * 125 + s.passes * 45 +
    Math.floor(s.view * 60) + (s.album.size === stamps.length ? 250 : 0) +
    (s.result === 'arrived' ? 500 : 0) - s.scrapes * 30 - s.bumps * 20);
}

function note(s, text, seconds = 1.55) {
  s.message = text;
  s.until = s.elapsed + seconds;
}

function impact(s, cost, impulse) {
  s.nerves += cost;
  s.shake = 0.28;
  s.safe = 0;
  s.vx = impulse;
  s.speed = 0.63;
}

export function advance(s, input, dt) {
  if (s.result) return;
  s.elapsed += dt;
  s.safe += dt;
  s.shake = Math.max(0, s.shake - dt);
  s.ice = Math.max(0, s.ice - dt);
  s.speed += ((input.brake ? 0.54 : input.boost ? 1.22 : 1) - s.speed) * (1 - Math.exp(-4 * dt));
  s.distance = Math.min(80, s.distance + s.speed * dt);
  s.km = kmAt(s.distance);
  const priorWeather = s.weather;
  s.weather = weatherAt(s.km);
  if (s.weather !== priorWeather) {
    const report = {
      Wind: 'Watch the wind arrow. Steer against it.',
      Fog: 'Sea fog. The view pays less until it clears.',
      Snow: 'Snow squall! Steer around the blue ice.',
      Ice: 'Black ice. Ease off before the next truck.',
      Clear: 'Red cliffs ahead. Almost on the Island!'
    };
    if (!peak(s.km)) note(s, report[s.weather], 2.4);
  }

  const gusty = ['Wind','Ice','Snow'].includes(s.weather);
  if (gusty && s.distance >= s.nextGust) {
    s.dir = s.rng() < 0.5 ? -1 : 1;
    s.gust = 2.1;
    s.nextGust = s.distance + 4.5 + s.rng() * 2;
  }
  s.gust = gusty ? Math.max(0, s.gust - dt) : 0;
  s.wind = s.gust <= 1 ? s.dir * Math.sin(Math.PI * s.gust) : 0;

  s.peek += ((input.peek ? 1 : 0) - s.peek) * (1 - Math.exp(-9 * dt));
  const blocked = s.entities.some(e => e.active && e.kind === 'truck' && e.at - s.distance < 0.85 &&
    e.at > s.distance && Math.abs(e.x - s.x) < 0.46);
  const murky = s.weather === 'Fog' || s.weather === 'Snow';
  s.rate = (peak(s.km) ? 2 : 1) * (blocked ? 0.15 : murky ? 0.3 : 1);
  if (s.peek > 0.6) {
    s.view += dt * s.rate;
    s.look += dt;
    s.nerves += 5.5 * dt;
  } else if (s.safe > 1.3) {
    s.nerves -= dt * 1.5;
  }

  const steer = clamp(input.steer, -1, 1) * (1 - 0.55 * s.peek);
  const target = 1.36 * steer + s.wind * 0.46 * (1 + 0.65 * s.peek);
  s.vx += (target - s.vx) * (1 - Math.exp(-(s.ice ? 2.7 : 10.4) * dt));
  s.x += s.vx * dt;
  if (Math.abs(s.x) > 0.83) {
    s.scrapes++;
    s.x = Math.sign(s.x) * 0.79;
    impact(s, 16, -Math.sign(s.x) * 1.55);
    note(s, 'Scrape! Move back from the wall.');
  }

  for (const e of s.entities) {
    if (!e.active) continue;
    const dz = e.at - s.distance;
    if (dz > 0.12) break;
    const dx = Math.abs(e.x - s.x);
    if (e.kind === 'stamp' && dx < 0.31) {
      e.active = false;
      const fresh = !s.album.has(e.badge);
      s.album.add(e.badge);
      s.glimpses++;
      s.nerves -= 10;
      if (fresh && s.album.size === stamps.length) note(s, 'Album complete! +125 and a 250 bonus', 2);
      else note(s, stamps[e.badge] + ' stamp +125' + (fresh ? ' · ' + s.album.size + '/5 found' : ' · Nerves eased'));
    } else if (e.kind === 'truck' && dx < 0.415) {
      e.active = false;
      s.bumps++;
      impact(s, 32, Math.sign(s.x - e.x || -e.x) * 1.1);
      note(s, 'Truck bump! Give the next one more room.');
    } else if (e.kind === 'ice' && dx < 0.42) {
      e.active = false;
      s.ice = 1.5;
      s.nerves += 9;
      s.safe = 0;
      note(s, 'Sliding! Ease off to regain control.');
    } else if (dz < -0.09) {
      e.active = false;
      if (e.kind === 'truck') {
        s.passes++;
        s.nerves -= 2;
        note(s, 'Clear pass +45', 1.1);
      }
    }
  }
  s.nerves = clamp(s.nerves, 0, 100);
  if (s.nerves >= 100) s.result = 'pulled over';
  else if (s.distance === 80) s.result = 'arrived';
}

export function hint(s) {
  if (s.ice > 0) return 'Sliding! Ease off to regain control.';
  // Don't tell the player to steer against a gust and into a truck.
  const next = hazardAhead(s);
  if (next && (s.gust > 0 || next.at - s.distance < 1.35)) {
    const side = next.x < 0 ? ' left · keep right →' : ' right · keep left ←';
    return (next.kind === 'truck' ? 'Truck' : 'Ice') + side;
  }
  if (s.gust > 1) return s.dir < 0 ? 'Gust coming · steer right' : 'Gust coming · steer left';
  if (s.gust > 0) return 'Crosswind';
  if (peak(s.km)) return s.peek > .6 ? 'On the hump · ' + Math.round(s.rate * 60) + ' pts/s' : 'The hump! Sit up for double points.';
  if (s.elapsed < s.until) return s.message;
  if (s.peek > .6) return 'Strait view · +' + Math.round(s.rate * 60) + ' pts/s';
  if (s.km < 1.7) return 'Hold Sit up to score the view.';
  if (s.nerves > 70) return 'Find a stamp to calm your nerves.';
  if (s.km > 11.9) return 'Borden-Carleton ahead!';
  if (s.km > 5.5 && s.km < 6.1) return 'The hump is coming · get ready to sit up';
  return ['A gull counts as local traffic.', 'Ferry fans miss the sea breeze.', 'The potatoes travel first class.',
    'Hold Ease off for more steering time.', 'A full stamp album earns 250 points.'][Math.floor(s.elapsed / 6) % 5];
}
