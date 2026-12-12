export const turns = 12;
export const actions = ['stoke', 'simmer', 'draw'];
export const amber = syrup => syrup >= 65 && syrup <= 85;
export const grade = syrup => amber(syrup) ? 30 - Math.abs(75 - syrup) : 0;

export function opening(day = '') {
  const state = {
    day, turn: 0, heat: 3, syrup: 30, logs: 6, bottles: 0, points: 0,
    winds: [0,2,1,0,1,2,2,0,1,0,2,1]
  };
  if (day) {
    let seed = 2166136261;
    for (const letter of day) seed = Math.imul(seed ^ letter.charCodeAt(0), 16777619);
    const pick = n => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return Math.floor(seed / 4294967296 * n);
    };
    state.heat = 2 + pick(3);
    state.syrup = 25 + pick(13);
    state.winds = state.winds.map(() => pick(3));
  }
  return state;
}

// Previews, play, and score targets all use the same rules.
export function advance(state, action) {
  if (state.turn >= turns || (action === 'stoke' && !state.logs) || !actions.includes(action)) return null;
  const next = {...state, turn: state.turn + 1, scorched: false};
  if (action === 'draw') {
    const earned = grade(state.syrup);
    if (earned) {
      next.bottles++;
      next.points += earned;
    }
    next.heat = Math.max(1, state.heat - 2);
    next.syrup = 26;
  } else {
    if (action === 'stoke') {
      next.logs--;
      next.heat = Math.min(12, next.heat + 5);
    }
    next.syrup += Math.max(4, Math.round(next.heat * 2.3));
    next.heat = Math.max(1, next.heat - 1 - state.winds[state.turn]);
    if (next.syrup > 95) {
      next.syrup = 26;
      next.heat = 2;
      next.scorched = true;
    }
  }
  return next;
}

// For a given forecast the same pan, fire, logs and turn have identical futures.
// Keep the strongest score at each position, independent of the route taken.
export function bestPossible(start) {
  let positions = [start];
  for (let t = start.turn; t < turns; t++) {
    const best = new Map();
    for (const state of positions) {
      for (const action of actions) {
        const next = advance(state, action);
        if (!next) continue;
        const key = (next.logs * 13 + next.heat) * 101 + next.syrup;
        if (!best.has(key) || next.points > best.get(key).points) best.set(key, next);
      }
    }
    positions = best.values();
  }
  return Math.max(...Array.from(positions, s => s.points));
}
