export const TARGET = 12, ROUND_SECONDS = 60;
export const watches = [
  { name: "Morning", seconds: ROUND_SECONDS, laneTime: 7, hint: "Follow the lit lane." },
  { name: "Sunset", seconds: 36, laneTime: 4.5, hint: "Read the symbols without the glow." },
  { name: "Midnight", seconds: 24, laneTime: 3, hint: "Signs rotate after cars 4 and 8." },
] as const;
export type Watch = 0 | 1 | 2;
export type Phase =
  | "ready"
  | "playing"
  | "paused"
  | "sailing"
  | "arrived"
  | "ended";
export type Car = {
  id: number;
  lane: number;
  remaining: number;
  duration: number;
};
export type Run = {
  phase: Phase;
  resumePhase: "playing" | "sailing";
  watch: Watch;
  untimed: boolean;
  order: readonly number[];
  elapsed: number;
  sailing: number;
  serial: number;
  current: Car | null;
  loaded: Car[];
  delay: number;
  score: number;
  combo: number;
  longest: number;
  errors: number;
  missed: number;
  feedback: string;
  flash: number;
  wrong: number | null;
};
const sequence = [0, 1, 2, 1, 0, 2, 2, 0, 1, 0, 2, 1];
// The first car on the guided sailing is always a triangle. Thereafter
// shuffle without replacement so every symbol occurs exactly four times.
export function deal(watch: Watch, random = Math.random) {
  const order = sequence.slice();
  const lock = watch === 0 ? 1 : 0;
  for (let i = order.length - 1; i > lock; i--) {
    const j = lock + Math.floor(random() * (i - lock + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
export function createRush(watch: Watch = 0, untimed = false): Run {
  return {
    phase: "ready", resumePhase: "playing", watch, untimed, order: sequence,
    elapsed: 0, sailing: 0, serial: 0, current: null, loaded: [],
    delay: 0, score: 0, combo: 0, longest: 0, errors: 0, missed: 0,
    feedback: "", flash: 0, wrong: null,
  };
}
// Controls point to the painted bay, not to a particular colour. On the
// night sailing the crew reassigns those controls twice during boarding.
export function laneOrder(s: Run) {
  const offset = s.watch === 2 ? Math.min(2, Math.floor(s.loaded.length / 4)) : 0;
  return [0, 1, 2].map(index => (index + offset) % 3);
}
export function nextCar(s: Run): Run {
  const duration = watches[s.watch].laneTime - s.loaded.length * (s.watch === 0 ? .12 : .05);
  const preferred = s.order[s.serial % s.order.length];
  const lane =
    [preferred, (preferred + 1) % 3, (preferred + 2) % 3].find(
      l => s.loaded.filter(c => c.lane === l).length < 4,
    ) ?? preferred;
  return {
    ...s, serial: s.serial + 1,
    current: { id: s.serial, lane, remaining: duration, duration },
  };
}
export function startRush(watch: Watch = 0, untimed = false, order = sequence): Run {
  return nextCar({ ...createRush(watch, untimed), phase: "playing", order });
}
export function pauseRush(s: Run): Run {
  return s.phase === "playing" || s.phase === "sailing"
    ? { ...s, resumePhase: s.phase, phase: "paused" }
    : s;
}
export function resumeRush(s: Run): Run {
  return s.phase === "paused" ? { ...s, phase: s.resumePhase } : s;
}
export function loadLane(s: Run, lane: number): Run {
  if (s.phase !== "playing" || !s.current || ![0, 1, 2].includes(lane))
    return s;
  if (lane !== s.current.lane)
    return {
      ...s, combo: 0, wrong: lane, errors: s.errors + 1,
      feedback: "Wrong lane. Try the same car again.", flash: 1.2,
    };
  const loaded = [...s.loaded, s.current];
  const points = 100 + Math.min(s.combo, 5) * 20;
  const rotate = s.watch === 2 && [4, 8].includes(loaded.length);
  return {
    ...s, loaded, score: s.score + points, combo: s.combo + 1,
    longest: Math.max(s.longest, s.combo + 1),
    current: null, delay: rotate ? .72 : .36, wrong: null, flash: 1.2,
    feedback: "+" + points + (rotate ? " · Signs rotated!" : " · " + (s.combo + 1) + " in a row"),
    phase: loaded.length >= TARGET ? "sailing" : "playing",
  };
}
export function tickRush(s: Run, seconds: number): Run {
  if (!["playing", "sailing"].includes(s.phase) || !Number.isFinite(seconds) || seconds <= 0)
    return s;
  const dt = Math.min(seconds, .1);
  if (s.phase === "sailing") {
    const sailing = Math.min(3, s.sailing + dt);
    return { ...s, sailing, phase: sailing >= 3 ? "arrived" : "sailing" };
  }
  const limit = watches[s.watch].seconds;
  const n = {
    ...s,
    elapsed: s.untimed ? 0 : Math.min(limit, s.elapsed + dt),
    flash: Math.max(0, s.flash - dt), delay: Math.max(0, s.delay - dt),
  };
  if (n.elapsed >= limit) return { ...n, phase: "ended", current: null };
  if (s.current && !s.untimed) {
    const remaining = s.current.remaining - dt;
    if (remaining <= 0)
      return {
        ...n, current: null, missed: n.missed + 1, combo: 0, delay: .4, wrong: null,
        feedback: "Missed one. Another car is coming.", flash: 1.3,
      };
    return { ...n, current: { ...s.current, remaining } };
  }
  return !s.current && n.delay <= 0 ? nextCar(n) : n;
}
