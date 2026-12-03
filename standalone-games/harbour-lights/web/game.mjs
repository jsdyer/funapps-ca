import {lights} from './signals.mjs';
import {chooseWatch, sampleCycle, scoreSignal} from './rhythm.mjs';

const el = id => document.getElementById('hl-' + id);
const game = el('game'), key = el('key'), watch = el('watch'), next = el('next');
const steady = el('steady'), sound = el('sound');
const colour = {Red: '#ff8e83', Green: '#9fe8ae', White: '#ffefc2', Yellow: '#ffcc72'};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const seconds = value => Number(value.toFixed(2)) + ' s';

let deck, round, scores, light;
let state = 'idle', frame, started, pulses = [], pressedAt, inputOwner;
let audio, volume, lastLit;
let roundResult;

function setText(id, value) {
  const target = el(id);
  if (target.textContent !== value) target.textContent = value;
}

function phase(to, title, prompt) {
  state = to;
  game.dataset.state = state;
  setText('phase', title);
  setText('prompt', prompt);
  key.disabled = state !== 'ready' && state !== 'record';
  watch.hidden = state === 'complete';
  next.hidden = state !== 'result' && state !== 'complete';
}

function cue(lit) {
  if (!volume || !audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  volume.gain.cancelScheduledValues(now);
  volume.gain.setTargetAtTime(lit && sound.checked ? 0.065 : 0, now, .008);
}

// Create and resume the tone only in a user gesture. Volume starts at zero.
async function enableAudio() {
  if (!sound.checked) { cue(false); return; }
  try {
    if (!audio) {
      audio = new AudioContext();
      const oscillator = audio.createOscillator();
      volume = audio.createGain();
      volume.gain.value = 0;
      oscillator.type = 'sine';
      oscillator.frequency.value = 350;
      oscillator.connect(volume).connect(audio.destination);
      oscillator.start();
    }
    if (audio.state === 'suspended') await audio.resume();
    cue(Boolean(lastLit));
  } catch {
    sound.checked = false;
    sound.disabled = true;
    sound.title = 'Cue tone is unavailable in this browser.';
  }
}

function showLamp(lit) {
  if (lastLit === lit) return;
  lastLit = lit;
  game.dataset.lit = lit ? 'on' : 'off';
  setText('flash', lit ? 'Light on' : 'Dark');
  cue(lit);
}

function clearTiming() {
  cancelAnimationFrame(frame);
  inputOwner = null;
  pressedAt = null;
  key.setAttribute('aria-pressed', 'false');
  showLamp(false);
}

function setRound(message) {
  clearTiming();
  light = deck[round];
  roundResult = null;
  pulses = [];
  game.style.setProperty('--signal-colour', colour[light.colour] || colour.White);
  el('result').hidden = true;
  setText('round', 'Round ' + (round + 1) + ' of ' + deck.length);
  setText('time', seconds(light.period) + ' cycle');
  setText('watch', 'Watch signal');
  phase('idle', 'On watch', message || 'Watch one cycle, then hold the signal key to repeat each flash.');
}

function newWatch() {
  deck = chooseWatch(lights);
  scores = [];
  round = 0;
  setRound();
}

function ready() {
  clearTiming();
  phase('ready', 'Your turn', 'Hold for each flash and release for the dark gaps. Finish on the last release.');
  setText('time', 'First press starts your clock');
  setText('watch', 'Watch again');
  if (document.activeElement === watch) key.focus({preventScroll: true});
}

function playback(now) {
  const elapsed = (now - started) / 1000;
  if (elapsed >= light.period) { ready(); return; }
  if (elapsed >= 0) {
    const sample = sampleCycle(light.durations, elapsed);
    setText('phase', 'Watch the light');
    setText('time', elapsed.toFixed(1) + ' / ' + seconds(light.period));
    showLamp(sample.lit);
  }
  frame = requestAnimationFrame(playback);
}

function watchSignal() {
  clearTiming();
  pulses = [];
  roundResult = null;
  el('result').hidden = true;
  if (sound.checked) enableAudio();
  // A short lead-in lets the player get their eyes off the button.
  started = performance.now() + 650;
  phase('watch', 'Stand by', 'Watch how long the light stays on and the dark gaps between flashes.');
  setText('time', 'Starting…');
  setText('watch', 'Replay signal');
  frame = requestAnimationFrame(playback);
}

function strip(container, durations, axis) {
  const segments = durations.map((duration,index) => {
    const part = document.createElement('span');
    part.dataset.lit = index % 2 === 0 ? 'on' : 'off';
    part.style.flexGrow = duration;
    part.title = (index % 2 === 0 ? 'Light ' : 'Dark ') + seconds(duration);
    return part;
  });
  const remaining = axis - durations.reduce((sum,v) => sum + v,0);
  if (remaining > .001) {
    const tail = document.createElement('span');
    tail.dataset.lit = 'empty';
    tail.style.flexGrow = remaining;
    segments.push(tail);
  }
  container.replaceChildren(...segments);
  const description = durations.map((v,i) => (i % 2 === 0 ? 'lit ' : 'dark ') + seconds(v)).join(', ');
  container.setAttribute('role','img');
  container.setAttribute('aria-label', description || 'No completed flashes');
}

function timingFeedback(result) {
  const expectedCount = (light.durations.length / 2);
  if (pulses.length < expectedCount)
    return pulses.length + ' of ' + expectedCount + ' flashes returned before time ran out.';
  const worst = result.segments.reduce((a,b) => a.accuracy <= b.accuracy ? a : b);
  const index = result.segments.indexOf(worst);
  const label = index % 2 === 0 ? 'Flash ' + (1 + index / 2) : 'Dark gap ' + ((index + 1) / 2);
  return label + ' lasted ' + seconds(worst.measured) + ' on your key and ' + seconds(worst.target) + ' in the list.';
}

function finish(timedOut = false) {
  const focusNext = document.activeElement === key;
  clearTiming();
  roundResult = scoreSignal(light.durations, pulses);
  const actualLength = roundResult.actual.reduce((sum,v) => sum + v,0);
  const axis = Math.max(light.period,actualLength);
  strip(el('reference'),light.durations,axis);
  strip(el('attempt'),roundResult.actual,axis);
  setText('score', roundResult.score + '%');
  setText('name', light.name);
  setText('detail', timingFeedback(roundResult));
  const timing = light.durations.map((d,i) => (i % 2 ? 'dark ' : 'lit ') + seconds(d)).join(', ');
  setText('data', light.region + ' · LL ' + light.number + ' · ' + light.colour.toLowerCase() + ' ' +
    light.rhythm + ' · ' + seconds(light.period) + ' cycle. Coast Guard timings: ' + timing +
    '. Section corrections ' + light.edition + '.');
  el('record').href = light.recordUrl;
  el('original').href = light.sourceUrl;
  phase('result', 'Signal identified', (timedOut ? 'Time expired. ' : '') +
    light.name + ' · ' + roundResult.score + '% timing match. The last dark interval is shown in the published cycle. Scoring ends on your final release.');
  setText('time', seconds(light.period) + ' listed cycle');
  setText('watch', 'Try this signal again');
  setText('next', round === deck.length - 1 ? 'Finish watch' : 'Next light');
  el('result').hidden = false;
  if (focusNext) next.focus({preventScroll: true});
}

function recordClock(now) {
  const elapsed = (now - started) / 1000;
  // Stop a stuck key or an abandoned attempt without waiting indefinitely.
  const limit = Math.max(6,light.period * 2 + 2);
  if (elapsed >= limit) {
    if (inputOwner !== null) pulses.push({start:pressedAt, end:Math.max(pressedAt,limit)});
    finish(true);
    return;
  }
  setText('time', elapsed.toFixed(1) + ' s on your clock');
  frame = requestAnimationFrame(recordClock);
}

function down(owner) {
  if ((state !== 'ready' && state !== 'record') || inputOwner !== null) return;
  const now = performance.now();
  if (state === 'ready') {
    started = now;
    pulses = [];
    phase('record','Sending your signal','Hold to light the lamp. Release for the gaps.');
    frame = requestAnimationFrame(recordClock);
  }
  inputOwner = owner;
  pressedAt = (now - started) / 1000;
  key.setAttribute('aria-pressed','true');
  showLamp(true);
}

function up(owner) {
  if (state !== 'record' || inputOwner !== owner) return;
  pulses.push({start:pressedAt,end:(performance.now() - started) / 1000});
  pressedAt = null;
  inputOwner = null;
  key.setAttribute('aria-pressed','false');
  showLamp(false);
  if (pulses.length * 2 >= light.durations.length) finish();
}

function interrupt() {
  if (state === 'watch' || state === 'ready' || state === 'record')
    setRound('Signal paused. Watch it again when you are ready.');
}

key.addEventListener('pointerdown',event => {
  if (event.button !== 0 || !event.isPrimary || inputOwner !== null) return;
  event.preventDefault();
  key.focus({preventScroll:true});
  key.setPointerCapture(event.pointerId);
  down(event.pointerId);
});
key.addEventListener('pointerup', event => up(event.pointerId));
for (const name of ['lostpointercapture','pointercancel'])
  key.addEventListener(name,event => { if (inputOwner === event.pointerId) interrupt(); });

function keyName(event) {
  if (event.code === 'Space' || event.key === ' ') return 'space';
  if (event.key === 'Enter' && event.target === key) return 'enter';
  return '';
}
document.addEventListener('keydown',event => {
  const name = keyName(event);
  if (!name || event.altKey || event.ctrlKey || event.metaKey ||
      (state !== 'ready' && state !== 'record') || (event.target !== key &&
      event.target.closest('button,a,input,select,textarea,[contenteditable]'))) return;
  event.preventDefault();
  if (!event.repeat) down(name);
});
document.addEventListener('keyup',event => {
  const name = keyName(event);
  if (name && name === inputOwner) { event.preventDefault(); up(name); }
});
// Voice/switch input can activate this button twice to begin and end a hold.
key.addEventListener('click',event => {
  if (event.detail !== 0) return;
  if (inputOwner === 'assist') up('assist'); else down('assist');
});
watch.addEventListener('click',watchSignal);
next.addEventListener('click',() => {
  if (state === 'complete') { newWatch(); watch.focus({preventScroll:true}); return; }
  if (state !== 'result') return;
  scores.push(roundResult.score);
  if (round < deck.length - 1) {
    round++;
    setRound();
    watch.focus({preventScroll:true});
  } else {
    const average = Math.round(scores.reduce((sum,v) => sum + v,0) / scores.length);
    phase('complete','Watch complete','Three-light average: ' + average + '%. Your rounds: ' + scores.map(s => s+'%').join(' · ') + '.');
    setText('time',deck.length + ' lights returned');
    setText('next','Play again');
  }
});
steady.checked = reducedMotion.matches;
function updateSteady() { game.dataset.steady = String(steady.checked); }
steady.addEventListener('change',updateSteady);
reducedMotion.addEventListener('change',event => { steady.checked = event.matches; updateSteady(); });
if (sound) {
  if (typeof AudioContext !== 'function') { sound.disabled = true; sound.title = 'Cue tone is unavailable in this browser.'; }
  sound.addEventListener('change',enableAudio);
}
window.addEventListener('blur',interrupt);
window.addEventListener('pagehide',interrupt);
document.addEventListener('visibilitychange',() => { if (document.hidden) interrupt(); });

updateSteady();
newWatch();
