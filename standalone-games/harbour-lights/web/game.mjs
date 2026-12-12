import {lights} from './signals.mjs';
import {chooseWatch, sampleCycle, scoreSignal, sharedDeck} from './rhythm.mjs';
import {characteristic, dailyWatch, fieldNotes, keeperBook, keeperPrefix, lookoutChoices} from './keeper.mjs';

const el = id => document.getElementById('hl-' + id);
const game = el('game'), key = el('key'), watch = el('watch'), next = el('next');
const steady = el('steady'), sound = el('sound'), guide = el('guide');
const dial = el('dial'), needle = el('needle');
const instrument = game.querySelector('.instrument');
const colour = {Red: '#ff8e83', Green: '#9fe8ae', White: '#ffefc2', Yellow: '#ffcc72'};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const seconds = value => Number(value.toFixed(2)) + ' s';

let deck, round, scores, light;
let state = 'idle', frame, started, pulses = [], pressedAt, inputOwner;
let audio, volume, lastLit;
let roundResult, day, mode = 'echo';
const keeper = keeperBook();
const stationStatus = new Map();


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
  key.hidden = mode === 'lookout' || state === 'result' || state === 'complete';
  el('guide-label').hidden = mode === 'lookout';
  el('retry').hidden = state !== 'complete' || mode === 'lookout';
  el('share').hidden = state !== 'complete';
  el('manual').hidden = true;
  setText('copied', '');
  showGuide();
  el('choices').hidden = state !== 'identify';
  watch.hidden = state === 'complete' || (mode === 'lookout' && state === 'result');
  next.hidden = state !== 'result' && state !== 'complete';
}

// On your turn, the cursor follows the same full cycle as the demonstration.
// The station colour and pulse count remain hidden in the daily guessing mode.
function showGuide() {
  dial.hidden = !guide.checked || mode !== 'echo' || !['watch', 'ready', 'record'].includes(state);
  if (!dial.hidden && state !== 'record') trackTime(0);
}
function trackTime(elapsed) {
  if (!dial.hidden && !steady.checked)
    needle.style.left = Math.max(0, Math.min(100, 100 * elapsed / light.period)) + '%';
}
function flashCount() {
  const count = light.durations.length / 2;
  return count === 1 ? 'one flash' : count + ' flashes';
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
  setText('flash', lit ? (mode === 'lookout' ? light.colour + ' light' : 'Light on') : 'Dark');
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
  const prefix = mode === 'lookout' ? day + ' UTC · ' : '';
  setText('round', deck.length === 1 ? 'Station practice' : prefix + 'Round ' + (round + 1) + ' of ' + deck.length);
  setText('time', seconds(light.period) + ' cycle');
  setText('watch', 'Watch signal');
  el('pattern').replaceChildren();
  if (mode === 'echo') strip(el('pattern'), light.durations, light.period);
  if (mode === 'lookout') {
    buildChoices();
    phase('idle', 'Which station?', message || 'Watch the colour and flash spacing, then choose the matching station.');
  } else {
    phase('idle', deck.length === 1 ? light.name : 'On watch', message ||
      'Watch ' + flashCount() + '. Then hold the key for each flash and let go for each gap.');
  }
}

function newWatch(selectedMode = 'echo', station = null, challenge = null) {
  mode = selectedMode;
  day = new Date().toISOString().slice(0, 10);
  el('echo').setAttribute('aria-pressed', String(mode === 'echo'));
  el('lookout').setAttribute('aria-pressed', String(mode === 'lookout'));
  if (challenge) deck = challenge;
  else if (station) deck = [station];
  else deck = mode === 'lookout' ? dailyWatch(lights, day) : chooseWatch(lights);
  scores = [];
  round = 0;
  setRound(challenge ? 'Challenge watch · Echo the same three lights. Hold the key for each flash.' : undefined);
}

function ready() {
  clearTiming();
  if (mode === 'lookout') {
    phase('identify', 'Name that light', 'Choose the station matching the colour, flash group and full cycle you saw.');
    setText('time', seconds(light.period) + ' cycle');
    setText('watch', 'Watch again');
    if (document.activeElement === watch) el('choices').querySelector('button').focus({preventScroll:true});
    return;
  }
  phase('ready', 'Your turn', 'Repeat ' + flashCount() + '. Hold for light and release for dark. The last release ends your turn.');
  setText('time', 'Press to start');
  setText('watch', 'Watch again');
  if (document.activeElement === watch) key.focus({preventScroll: true});
}

function playback(now) {
  const elapsed = (now - started) / 1000;
  if (elapsed >= light.period) { ready(); return; }
  if (elapsed >= 0) {
    const sample = sampleCycle(light.durations, elapsed);
    setText('phase', 'Watch the light');
    trackTime(elapsed);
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
  phase('watch', 'Stand by', mode === 'lookout' ?
    'Notice the colour, count the flashes and watch the timer.' :
    'Watch ' + flashCount() + '. Remember how long the light stays on and the gaps in between.');
  // A watch started from the log or a short viewport must include the lamp.
  const bounds = instrument.getBoundingClientRect();
  if (bounds.top < 0 || bounds.bottom > innerHeight)
    instrument.scrollIntoView({block:'start', behavior:'instant'});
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
  const previous = keeper.read(light.id).best;
  clearTiming();
  roundResult = scoreSignal(light.durations, pulses);
  const actualLength = roundResult.actual.reduce((sum,v) => sum + v,0);
  const axis = Math.max(light.period,actualLength);
  strip(el('reference'),light.durations,axis);
  strip(el('attempt'),roundResult.actual,axis);
  el('attempt-row').hidden = false;
  setText('score', roundResult.score + '%');
  setText('detail', timingFeedback(roundResult));
  keeper.save(light.id, {score: roundResult.score});
  updateLog();
  showRecord();
  const rating = roundResult.score === 100 ? 'Perfect echo!' :
    previous !== null && roundResult.score > previous ? 'New best!' : 'Signal returned';
  phase('result', rating, (timedOut ? 'Time expired. ' : '') +
    light.name + ' · ' + roundResult.score + '% match. ' + (roundResult.score === 100 ?
      'Every flash and gap was on time.' : timingFeedback(roundResult)));
  setText('time', seconds(light.period) + ' listed cycle');
  setText('watch', 'Try this signal again');
  if (focusNext) next.focus({preventScroll: true});
}

function showRecord() {
  setText('name', light.name);
  setText('field-note', fieldNotes[light.id] || characteristic(light));
  const timing = light.durations.map((d,i) => (i % 2 ? 'dark ' : 'lit ') + seconds(d)).join(', ');
  setText('data', light.region + ' · LL ' + light.number + ' · ' + light.colour.toLowerCase() + ' ' +
    light.rhythm + ' · ' + seconds(light.period) + ' cycle. Coast Guard timings: ' + timing +
    '. Section corrections ' + light.edition + '.');
  el('record').href = light.recordUrl;
  el('original').href = light.sourceUrl;
  setText('next', deck.length === 1 ? 'Back to echo watch' : round === deck.length - 1 ? 'Finish watch' : 'Next light');
  el('result').hidden = false;
}

function element(tag, text) {
  const item = document.createElement(tag);
  item.textContent = text;
  return item;
}

function buildChoices() {
  el('choices').replaceChildren(...lookoutChoices(lights, light, day).map(station => {
    const button = element('button', '');
    button.type = 'button';
    button.append(element('strong', station.name), element('small', characteristic(station)));
    button.addEventListener('click', () => identify(station));
    return button;
  }));
}

function identify(station) {
  if (state !== 'identify') return;
  const correct = station.id === light.id;
  roundResult = {score: Number(correct)};
  if (correct) keeper.save(light.id, {identified: true});
  updateLog();
  strip(el('reference'), light.durations, light.period);
  el('attempt-row').hidden = true;
  const note = correct ? 'Correct identification' : 'The station was ' + light.name;
  setText('score', correct ? 'Identified' : 'Missed');
  setText('detail', (correct ? 'Your choice matched. ' : 'You chose ' + station.name + '. ') + characteristic(light) + '.');
  showRecord();
  phase('result', correct ? 'Light identified' : 'Check the light', note + '. ' + characteristic(light) + '.');
  next.focus({preventScroll: true});
}

function createLog() {
  for (const station of lights) {
    const card = element('article', '');
    card.className = 'station-card';
    const ink = {White: '#66553a', Green: '#256449', Red: '#983b31'};
    card.style.setProperty('--station-ink', ink[station.colour]);
    const trace = element('div', '');
    trace.className = 'trace';
    strip(trace, station.durations, station.period);
    const status = element('small', '');
    stationStatus.set(station.id, status);
    const actions = element('div', '');
    actions.className = 'station-actions';
    const practice = element('button', 'Practise signal');
    practice.type = 'button';
    practice.setAttribute('aria-label', 'Practise ' + station.name);
    practice.addEventListener('click', () => {
      newWatch('echo', station);
      watch.focus();
      watchSignal();
    });
    const record = element('a', 'Station record');
    record.href = station.recordUrl;
    record.setAttribute('aria-label', station.name + ' record in Lightkeeper');
    actions.append(practice, record);
    card.append(element('h3', station.name), element('small', characteristic(station)), trace, status, actions);
    el('stations').append(card);
  }
  updateLog();
}

function updateLog() {
  let echoed = 0, identified = 0;
  for (const station of lights) {
    const entry = keeper.read(station.id);
    if (entry.best !== null) echoed++;
    if (entry.identified) identified++;
    const echo = entry.best === null ? 'No echo yet' : 'Best echo ' + entry.best + '%';
    stationStatus.get(station.id).textContent = echo + (entry.identified ? ' · Identified' : '');
  }
  setText('progress', echoed + '/' + lights.length + ' echoed · ' + identified + '/' + lights.length + ' identified');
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
  trackTime(elapsed);
  setText('time', 'Flash ' + (pulses.length + 1) + '/' + light.durations.length/2 + ' · ' + elapsed.toFixed(1) + ' s');
  frame = requestAnimationFrame(recordClock);
}

function down(owner) {
  if ((state !== 'ready' && state !== 'record') || inputOwner !== null) return;
  const now = performance.now();
  if (state === 'ready') {
    started = now;
    pulses = [];
    phase('record','Your turn','Repeat ' + flashCount() + '. Hold for light and release for dark. The last release ends your turn.');
    trackTime(0);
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

// A touch release can replace the signal key with Next before the browser
// dispatches its synthetic click. Only activate Next on a fresh gesture.
let holdingPointer = false;
document.addEventListener('pointerdown', () => { holdingPointer = false; }, true);
document.addEventListener('click', event => {
  if (!holdingPointer || !event.detail) return;
  holdingPointer = false;
  event.preventDefault();
  event.stopImmediatePropagation();
}, true);
key.addEventListener('pointerdown',event => {
  if (event.button !== 0 || !event.isPrimary || inputOwner !== null) return;
  event.preventDefault();
  key.focus({preventScroll:true});
  holdingPointer = true;
  key.setPointerCapture(event.pointerId);
  down(event.pointerId);
});
key.addEventListener('pointerup', event => up(event.pointerId));
for (const name of ['lostpointercapture','pointercancel'])
  key.addEventListener(name,event => { if (inputOwner === event.pointerId) interrupt(); });

function keyName(event) {
  if (event.code === 'Space' || event.key === ' ') return 'space';
  if (event.key === 'Enter' && (event.target === key || inputOwner === 'enter')) return 'enter';
  return '';
}
document.addEventListener('keydown',event => {
  const name = keyName(event);
  if (!name || event.altKey || event.ctrlKey || event.metaKey ||
      (state !== 'ready' && state !== 'record') || (event.target !== key &&
      event.target.closest('button,a,input,select,textarea,summary,[contenteditable]'))) return;
  event.preventDefault();
  if (!event.repeat) down(name);
});
document.addEventListener('keyup',event => {
  const name = keyName(event);
  if (name && name === inputOwner) { event.preventDefault(); up(name); }
});
// Voice/switch input can activate this button twice to begin and end a hold.
key.addEventListener('click',event => {
  if (event.detail !== 0 || inputOwner && inputOwner !== 'assist') return;
  if (inputOwner === 'assist') up('assist'); else down('assist');
});
watch.addEventListener('click',watchSignal);
next.addEventListener('click',() => {
  if (state === 'complete' || (state === 'result' && deck.length === 1)) { newWatch(mode); watch.focus({preventScroll:true}); return; }
  if (state !== 'result') return;
  scores.push(roundResult.score);
  if (round < deck.length - 1) {
    round++;
    setRound();
    watch.focus({preventScroll:true});
  } else {
    const sum = scores.reduce((total, value) => total + value, 0);
    if (mode === 'lookout') {
      phase('complete', 'Lookout complete', sum + ' of ' + deck.length + ' identified for ' + day + ' UTC. A new watch arrives tomorrow.');
      setText('time', sum + '/' + deck.length + ' identified');
      setText('next', 'Replay daily lookout');
      setText('share', 'Copy daily result');
    } else {
      const average = Math.round(sum / scores.length);
      phase('complete','Watch complete','Three-light average: ' + average + '%. Your rounds: ' + scores.map(s => s+'%').join(' · ') + '.');
      setText('time',deck.length + ' lights returned');
      setText('next','New lights');
      setText('share', 'Copy challenge');
    }
  }
});
el('retry').addEventListener('click', () => {
  newWatch('echo', null, deck);
  watch.focus({preventScroll:true});
});
el('share').addEventListener('click', async () => {
  if (state !== 'complete') return;
  const current = scores;
  const total = scores.reduce((a,b) => a+b,0);
  const link = 'https://funapps.ca/play/harbour-lights/';
  const text = mode === 'lookout'
    ? 'Harbour Lights · Daily lookout · ' + day + ' UTC · ' + total + '/3 stations identified. ' + link + '#lookout'
    : 'Harbour Lights · I matched ' + Math.round(total / scores.length) + '% of the timing. Try my three Canadian lights! ' +
      link + '#watch=' + deck.map(l => l.id).join(',');
  try {
    await navigator.clipboard.writeText(text);
    if (scores === current) setText('copied', mode === 'lookout' ? 'Daily result copied.' : 'Challenge copied.');
  } catch {
    if (scores !== current) return;
    const manual = el('manual');
    manual.value = text;
    manual.hidden = false;
    manual.focus();
    manual.select();
  }
});
guide.addEventListener('change', showGuide);
steady.checked = reducedMotion.matches;
function updateSteady() { game.dataset.steady = String(steady.checked); }
steady.addEventListener('change',updateSteady);
reducedMotion.addEventListener('change',event => { steady.checked = event.matches; updateSteady(); });
if (sound) {
  if (typeof AudioContext !== 'function') { sound.disabled = true; sound.title = 'Cue tone is unavailable in this browser.'; }
  sound.addEventListener('change',enableAudio);
}
window.addEventListener('blur',interrupt);
// A search/tips dialog can steal the key-up event while the lamp is on.
document.addEventListener('focusin', event => {
  if (event.target.closest('dialog[open]')) interrupt();
});
window.addEventListener('pagehide',interrupt);
document.addEventListener('visibilitychange',() => { if (document.hidden) interrupt(); });

el('echo').addEventListener('click', () => { if (mode !== 'echo' || deck.length === 1) newWatch('echo'); });
el('lookout').addEventListener('click', () => { if (mode !== 'lookout') newWatch('lookout'); });
el('log-link').addEventListener('click', () => { el('log').open = true; });
window.addEventListener('storage', event => {
  if (event.key?.startsWith(keeperPrefix)) updateLog();
});

updateSteady();
createLog();
const challenge = sharedDeck(lights, new URLSearchParams(location.hash.slice(1)).get('watch'));
newWatch(location.hash === '#lookout' ? 'lookout' : 'echo', null, challenge);
