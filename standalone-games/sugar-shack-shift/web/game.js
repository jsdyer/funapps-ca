import {actions, advance, amber, bestPossible, grade, opening, turns} from './shift.mjs';
import {grove} from './grove.mjs';

const el = id => document.getElementById(id);
const weather = ['Calm', 'Breeze', 'Gust'];
const render = grove(el('board'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let moving = !reduced.matches;
let tick = 0;
let clock;
let daily = false;
let active;
const sessions = new Map();

function readRecords() {
  try {
    return JSON.parse(localStorage.getItem('funapps-shack-best-v1')) || {};
  } catch {
    return {};
  }
}

function record() {
  const {points, day} = active.history.at(-1);
  active.best = Math.max(points, active.best);
  const records = readRecords();
  const key = day ? 'daily' : 'classic';
  const current = records[key];
  if (current?.day === day && current.points >= active.best) return;
  records[key] = {day, points: active.best};
  try {
    localStorage.setItem('funapps-shack-best-v1', JSON.stringify(records));
  } catch { /* the session still remembers the score */ }
}

function select(isDaily, fresh = false) {
  daily = isDaily;
  const day = daily ? new Date().toISOString().slice(0,10) : '';
  if (!sessions.has(day)) {
    const saved = readRecords()[daily ? 'daily' : 'classic'];
    const start = opening(day);
    const max = bestPossible(start);
    sessions.set(day, {
      history: [start], best: saved?.day === day && Number.isInteger(saved.points) ? saved.points : 0,
      max, goal: daily ? Math.floor(max * .16) * 5 : 60
    });
  }
  active = sessions.get(day);
  if (fresh) active.history = [opening(day)];
  el('classic').setAttribute('aria-pressed', !daily);
  el('daily').setAttribute('aria-pressed', daily);
  update();
}

function motion() {
  clearInterval(clock);
  el('motion').setAttribute('aria-pressed', moving);
  el('motion').textContent = moving ? 'Motion on' : 'Motion off';
  if (moving && !document.hidden) {
    clock = setInterval(() => render(active.history.at(-1), tick += .1), 100);
  }
}

function preview(state, action, next) {
  if (!next) return state.turn === turns ? 'Closed' : 'No logs';
  if (action === 'draw') return grade(state.syrup) ? '+' + grade(state.syrup) + ' pts' : 'Refill';
  return next.scorched ? 'Scorch' : 'To ' + next.syrup;
}

function tip(state, last) {
  if (last === 'undo') return 'Turn undone. Try another move on the same forecast.';
  if (last === 'draw') {
    const previous = active.history.at(-2);
    const earned = state.points - previous.points;
    if (!earned) return 'Outside the amber band. Fresh sap is back in the pan.';
    return (earned === 30 ? 'Perfect bottle!' : 'Bottled at ' + previous.syrup + '.') +
      ' You earned ' + earned + ' points. Fresh sap starts at 26.';
  }
  if (state.scorched) return 'That pan scorched. Fresh sap is on with two heat.';
  if (amber(state.syrup)) return 'Amber! Draw now for ' + grade(state.syrup) + ' points.';
  if (state.turn === turns - 1) return 'One turn left. Undo to line up an amber draw.';
  if (state.syrup > 85) return 'Too dark to bottle. Draw to refill the pan or undo the last turn.';
  if (!state.turn) return 'Start by adding a log. The numbers on the buttons show the next reading.';
  if (!state.logs) return 'Out of logs. Simmer on the heat left in the fire.';
  return 'Next wind takes ' + (1 + state.winds[state.turn]) + ' heat after the boil. Aim for the amber band.';
}

function update(last) {
  const state = active.history.at(-1);
  const done = state.turn === turns;
  el('day').textContent = done ? 'Shift complete' : 'Turn ' + (state.turn + 1) + ' of ' + turns;
  el('tally').textContent = state.points + ' points';
  el('reading').textContent = state.syrup;
  el('heat').textContent = state.heat + ' / 12';
  el('logs').textContent = state.logs;
  el('forecast').textContent = done ? 'Closed' : weather[state.winds[state.turn]];
  el('bottles').textContent = state.bottles;
  el('density').setAttribute('aria-valuenow', state.syrup);
  el('needle').style.left = el('fill').style.width = state.syrup + '%';
  el('undo').disabled = !state.turn;
  el('reset').classList.toggle('feature', done);
  el('reset').textContent = done ? 'Play again' : 'New shift';
  if (done) record();
  el('goal').textContent = (daily ? state.day + ' UTC · ' : '') +
    'Goal ' + active.goal + ' pts · Best ' + active.best;
  for (const action of actions) {
    const button = el(action);
    const next = advance(state, action);
    button.disabled = !next;
    button.querySelector('span').textContent = preview(state, action, next);
  }
  el('draw').classList.toggle('ready', !done && amber(state.syrup));
  const message = el('message');
  const won = state.points >= active.goal;
  const kind = amber(state.syrup) ? 'good' : state.scorched || state.syrup > 85 ? 'warn' : '';
  message.dataset.kind = done ? (won ? 'good' : '') : kind;
  const result = state.points === active.max ? 'Perfect shift!' : won ? 'Goal reached!' : 'Shift over.';
  message.textContent = done ?
    result + ' ' + state.points + ' of ' + active.max + ' possible points. ' +
      state.bottles + (state.bottles === 1 ? ' bottle.' : ' bottles.') :
    tip(state, last);
  render(state, tick);
  if (done && last) el('reset').focus({preventScroll:true});
}

function play(action) {
  const next = advance(active.history.at(-1), action);
  if (!next) return;
  active.history.push(next);
  update(action);
}

for (const action of actions) el(action).onclick = () => play(action);
el('undo').onclick = () => {
  if (active.history.length > 1) active.history.pop();
  update('undo');
};
el('classic').onclick = () => select(false);
el('daily').onclick = () => select(true);
el('reset').onclick = () => {
  select(daily, true);
  el('stoke').focus({preventScroll:true});
};
el('motion').onclick = () => { moving = !moving; motion(); };
document.addEventListener('visibilitychange', motion);
reduced.addEventListener('change', () => { moving = !reduced.matches; motion(); });
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
      event.target.closest('input,textarea,select,[contenteditable],[role="dialog"],dialog')) return;
  const key = {l:'stoke',s:'simmer',d:'draw'}[event.key.toLowerCase()];
  if (key) {
    event.preventDefault();
    play(key);
  }
});
select(false);
motion();
// The shift update already sets each action and Undo from game state.
for (const id of ['classic','daily','reset','motion']) el(id).disabled = false;
