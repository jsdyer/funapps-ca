// All durations and pulse boundaries use seconds. A cycle starts with light.
export function sampleCycle(durations, elapsed) {
  if (elapsed < 0) return {lit: false, step: -1};
  let boundary = 0;
  for (const [step, duration] of durations.entries()) {
    boundary += duration;
    if (elapsed < boundary) return {lit: step % 2 === 0, step};
  }
  return {lit: false, step: durations.length};
}

export function chooseWatch(lights, random = Math.random) {
  const selected = [];
  // Introduce a single flash first, then test a pair and a longer group.
  for (const count of [1, 2, 3]) {
    const pool = lights.filter(light => !selected.includes(light));
    if (!pool.length) break;
    const matching = pool.filter(light => light.durations.length === count * 2);
    const choices = matching.length ? matching : pool;
    selected.push(choices[Math.floor(random() * choices.length)]);
  }
  return selected;
}

export function scoreSignal(durations, pulses) {
  // No reaction-time penalty: the first press sets time zero. The final
  // eclipse terminates at the next cycle and cannot be measured from a release.
  const expected = durations.slice(0, -1);
  const actual = [];
  let previousEnd;
  for (const {start, end} of pulses) {
    if (!Number.isFinite(start) || !Number.isFinite(end) || end < start ||
        (previousEnd !== undefined && start < previousEnd)) {
      throw new RangeError('Pulse boundaries must be finite, ordered seconds');
    }
    if (previousEnd !== undefined) actual.push(start - previousEnd);
    actual.push(end - start);
    previousEnd = end;
  }
  let credit = 0;
  const segments = expected.map((target, index) => {
    const measured = actual[index];
    if (measured === undefined) return {target, measured, accuracy: 0};
    const timeError = Math.abs(target - measured);
    // Allow normal input jitter, including the quarter-second coastal flashes.
    const tolerance = Math.max(0.045, Math.min(0.11, target * 0.09));
    const accuracy = Math.max(0, 1 - Math.max(0, timeError - tolerance) / Math.max(0.2, target * 0.8));
    credit += accuracy;
    return {target, measured, accuracy};
  });
  const score = Math.round(100 * credit / Math.max(expected.length, actual.length, 1));
  return {score, segments, actual};
}

// A shared watch can only refer to one known station in each difficulty group.
// Keep IDs independent of the order of the source catalogue.
export function sharedDeck(lights, code) {
  const ids = code?.split(',');
  if (ids?.length !== 3) return null;
  const deck = ids.map(id => lights.find(station => station.id === id));
  return deck.every((station, i) => station?.durations.length === 2 * (i + 1)) ? deck : null;
}
