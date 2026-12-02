import { ice, stepTime, dailyDate, layout, deliver, advance, measure, compareDistances } from './ice.mjs';
import { paintSheet, sideways } from './rink.mjs';

const el = id => document.getElementById(id);
const day = dailyDate(new URLSearchParams(location.search).get('day'));
const aim = el('aim'), weight = el('weight'), canvas = el('sheet');
const controls = document.querySelectorAll('input[name=mode]');
let mode, board, phase, sweeping, end, shooter, scores, firstDistance, lastResult, shareMessage;
let matchKey, practiceKey, trail, frame, lastTime, remainder;
const randomKey = () => Math.random().toString(36).slice(2);

function direction(value) {
  if (sideways()) return value < 0 ? 'down' : 'up';
  return value < 0 ? 'left' : 'right';
}
function curlNote() {
  const arrow = sideways() ? (board.turn < 0 ? '↓' : '↑') : (board.turn < 0 ? '←' : '→');
  const surface = board.drag < 31.3 ? 'Fast' : board.drag > 32.7 ? 'Slow' : 'Normal';
  return surface + ' ice · Curl ' + direction(board.turn) + ' ' + arrow;
}
function rocksDescription() {
  const position = rock => {
    const lateral = Math.round(rock.x - ice.centre);
    const depth = Math.round(ice.tee - rock.y);
    return (Math.abs(lateral) < 5 ? 'on centre' : (sideways() ? (lateral < 0 ? 'below centre' : 'above centre') : direction(lateral) + ' of centre')) +
      (Math.abs(depth) < 5 ? ' on the tee line' : depth < 0 ? ' in front of the tee' : ' behind the tee');
  };
  return 'Blue sits ' + position(board.rocks[0]) + '. Its guard is ' + position(board.rocks[1]) + '.';
}
function displayDistance(value) {
  return Number.isFinite(value) ? value + ' cm' : 'outside the house';
}
function draw() {
  paintSheet(canvas, board, Number(aim.value), phase, sweeping, trail);
}
function setSweep(on) {
  sweeping = on;
  el('sweep').setAttribute('aria-pressed', String(on));
  el('sweep').textContent = on ? 'Stop sweeping' : 'Sweep';
}
function readBest() {
  try {
    const value = JSON.parse(localStorage.getItem('funapps.curling.daily'));
    return value?.day === day && Number.isFinite(value.distance) && value.distance >= 0 ? value.distance : null;
  } catch { return null; }
}
function refreshBest() {
  const best = mode === 'daily' ? readBest() : null;
  el('best').hidden = best === null;
  el('best').textContent = best === null ? '' : 'Daily best: ' + displayDistance(best) + ' from the button.';
}
function selectedValues() {
  const value = Number(aim.value), magnitude = Number(weight.value);
  el('aim-value').textContent = value === 0 ? 'Centre' : Math.abs(value) + ' ' + direction(value);
  aim.setAttribute('aria-valuetext', el('aim-value').textContent);
  el('weight-value').textContent = magnitude + ' · ' + (magnitude < 46 ? 'Light' : magnitude > 55 ? 'Firm' : 'Draw');
  weight.setAttribute('aria-valuetext', el('weight-value').textContent);
}
function prepare(focus = false) {
  cancelAnimationFrame(frame);
  const key = mode === 'daily' ? 'daily:' + day : mode === 'duo' ? matchKey + ':' + end : practiceKey;
  board = layout(key);
  phase = 'ready';
  trail = [];
  setSweep(false);
  aim.value = 0;
  weight.value = 50;
  selectedValues();
  el('turn').textContent = mode === 'duo' ? 'Player ' + (shooter + 1) + ' to throw' : 'Your last stone';
  el('sheet-name').textContent = mode === 'daily' ? day + ' · UTC' : mode === 'duo' ? 'End ' + end + ' of 2' : 'Practice sheet';
  el('curl-note').textContent = curlNote();
  el('status').textContent = mode === 'duo' ? 'Closest to the centre wins this end.' : 'Set your line and weight, then deliver.';
  el('placement').textContent = rocksDescription();
  canvas.setAttribute('aria-label', el('placement').textContent + ' ' + el('curl-note').textContent);
  el('deliver').hidden = el('settings').hidden = false;
  el('sweep').hidden = el('next').hidden = el('share').hidden = el('copy-text').hidden = true;
  el('share-status').textContent = '';
  refreshBest();
  draw();
  if (focus) el('deliver').focus({preventScroll: true});
}
function startMode(value) {
  mode = value;
  end = 1;
  shooter = 0;
  scores = [0, 0];
  firstDistance = undefined;
  matchKey = randomKey();
  practiceKey = randomKey();
  prepare();
}
function finish() {
  phase = 'finished';
  setSweep(false);
  lastResult = measure(board);
  const {distance, won, tied} = lastResult;
  const shotText = Number.isFinite(distance) ? 'Your stone finished ' + distance + ' cm from the button.' : 'Your stone finished outside the house.';
  el('sweep').hidden = true;
  el('next').hidden = false;
  if (mode === 'duo') {
    if (firstDistance === undefined) {
      firstDistance = distance;
      el('turn').textContent = 'First throw measured';
      el('status').textContent = shotText;
      el('next').textContent = 'Pass to player ' + (2 - shooter);
    } else {
      const comparison = compareDistances(firstDistance, distance);
      const firstShooter = 1 - shooter;
      if (comparison === 0) { scores[0] += .5; scores[1] += .5; }
      else scores[comparison > 0 ? firstShooter : shooter]++;
      const outcome = comparison === 0 ? 'This end was tied.' : 'Player ' + ((comparison > 0 ? firstShooter : shooter) + 1) + ' wins this end.';
      el('turn').textContent = end === 1 ? 'End one complete' : scores[0] === scores[1] ? 'Match drawn' : 'Player ' + (scores[0] > scores[1] ? 1 : 2) + ' wins!';
      el('status').textContent = shotText + ' ' + outcome;
      el('placement').textContent = 'Match score: Player 1 · ' + scores[0] + ' / Player 2 · ' + scores[1] + '.';
      el('next').textContent = end === 1 ? 'Start second end' : 'New match';
      if (end === 2) {
        shareMessage = 'Last Rock Curling · two-player match · Player 1 ' + scores[0] + ', Player 2 ' + scores[1] + '.';
        el('share').hidden = false;
      }
    }
  } else {
    el('turn').textContent = won ? 'You took the end!' : tied ? 'A tied measure' : 'Blue holds the end';
    el('status').textContent = shotText;
    el('placement').textContent = Number.isFinite(lastResult.opponent) ? 'Closest blue stone: ' + lastResult.opponent + ' cm.' : 'Neither blue stone is in the house.';
    el('next').textContent = mode === 'daily' ? 'Replay daily draw' : 'New practice sheet';
    el('share').hidden = false;
    shareMessage = 'Last Rock Curling · ' + (mode === 'daily' ? 'Daily draw ' + day : 'Practice draw') + ' · ' + displayDistance(distance) + ' · ' + (won ? 'Won the end' : tied ? 'Tied measure' : 'Blue held');
    if (mode === 'daily' && Number.isFinite(distance) && (readBest() === null || distance < readBest())) {
      try { localStorage.setItem('funapps.curling.daily', JSON.stringify({day, distance})); } catch {}
    }
    refreshBest();
  }
  canvas.setAttribute('aria-label', shotText);
  el('next').focus({preventScroll: true});
  draw();
}
function tick(now) {
  remainder += Math.min(Math.max((now - lastTime) / 1000, 0), .12);
  lastTime = now;
  while (remainder >= stepTime) {
    remainder -= stepTime;
    if (!advance(board, sweeping)) { finish(); return; }
  }
  const player = board.rocks[2];
  const last = trail.at(-1);
  if (player.active && (!last || Math.hypot(player.x - last[0], player.y - last[1]) > 1.7)) trail.push([player.x, player.y]);
  draw();
  frame = requestAnimationFrame(tick);
}
function throwStone() {
  if (phase !== 'ready') return;
  phase = 'moving';
  deliver(board, Number(aim.value), Number(weight.value));
  el('deliver').hidden = el('settings').hidden = true;
  el('sweep').hidden = false;
  el('sweep').focus({preventScroll: true});
  el('status').textContent = 'Tap Sweep or press S for a longer, straighter run.';
  el('placement').textContent = '';
  lastTime = performance.now();
  remainder = 0;
  frame = requestAnimationFrame(tick);
}
function nextShot() {
  if (mode === 'practice') practiceKey = randomKey();
  if (mode === 'duo') {
    const startingShooter = end === 1 ? 0 : 1;
    if (shooter === startingShooter) shooter = 1 - shooter;
    else if (end === 1) { end = 2; shooter = 1; firstDistance = undefined; }
    else { startMode('duo'); el('deliver').focus(); return; }
  }
  prepare(true);
}
async function shareResult() {
  const url = new URL('https://funapps.ca/play/last-rock-curling/');
  if (mode === 'daily') url.searchParams.set('day', day);
  const message = shareMessage + '\n' + url.href;
  try {
    if (navigator.share) { await navigator.share({text: shareMessage, url: url.href}); return; }
    await navigator.clipboard.writeText(message);
    el('share-status').textContent = 'Result and game link copied.';
  } catch (error) {
    if (error.name === 'AbortError') return;
    const box = el('copy-text');
    box.hidden = false; box.value = message; box.focus(); box.select();
    el('share-status').textContent = 'Select and copy your result and game link.';
  }
}
aim.addEventListener('input', () => { selectedValues(); draw(); });
weight.addEventListener('input', selectedValues);
controls.forEach(radio => radio.addEventListener('change', () => startMode(radio.value)));
el('deliver').addEventListener('click', throwStone);
el('sweep').addEventListener('click', () => setSweep(!sweeping));
el('next').addEventListener('click', nextShot);
el('share').addEventListener('click', shareResult);
document.addEventListener('keydown', event => {
  if (phase === 'moving' && event.key.toLowerCase() === 's' && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault(); setSweep(!sweeping);
  }
});
window.addEventListener('resize', () => {
  if (!board) return;
  selectedValues();
  el('curl-note').textContent = curlNote();
  if (phase === 'ready') {
    el('placement').textContent = rocksDescription();
    canvas.setAttribute('aria-label', el('placement').textContent + ' ' + curlNote());
  }
  draw();
});
startMode('daily');
