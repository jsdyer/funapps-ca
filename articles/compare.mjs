// The game and the field notes share the same versioned Coast Guard records.
import { lights } from '/play/harbour-lights/signals.mjs';
import { sampleCycle } from '/play/harbour-lights/rhythm.mjs';

const pairs = [
  { ids: ['atl-486', 'atl-487'], seconds: 15, question: 'Which light restarts first?' },
  { ids: ['atl-1018', 'atl-892'], seconds: 12, question: 'Pause at 1.5 seconds. Which light is still on?' },
  { ids: ['atl-336', 'atl-892'], seconds: 12, question: 'Which light holds the first flash for five seconds?' }
];
const get = id => document.getElementById(id);
const choices = [...document.querySelectorAll('.presets button')];
const tracks = get('tracks'), clock = get('clock'), slider = get('seconds'), run = get('run');
let length, time = 0, frame = null, rows;

function makeRow(light) {
  const row = document.createElement('div');
  row.className = 'station';
  row.dataset.colour = light.colour;
  row.innerHTML = '<div class="label"><strong></strong><span></span></div><div class="bar"><i></i></div>';
  row.querySelector('strong').textContent = light.name;
  const bar = row.querySelector('.bar');
  const description = light.durations.map((s, i) => s + ' s ' + (i % 2 ? 'dark' : 'lit')).join(', ');
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', light.colour + ' light, repeating every ' + light.period + ' seconds. ' + description + '.');
  for (let start = 0; start < length; start += light.period) {
    let left = start;
    light.durations.forEach((duration, index) => {
      if (index % 2 === 0 && left < length) {
        const pulse = document.createElement('b');
        pulse.style.left = (100 * left / length) + '%';
        pulse.style.width = (100 * Math.min(duration, length - left) / length) + '%';
        bar.append(pulse);
      }
      left += duration;
    });
  }
  tracks.append(row);
  return {light, label: row.querySelector('span')};
}

function show(t) {
  time = Math.min(length, t);
  slider.value = time;
  clock.textContent = time.toFixed(2) + ' s';
  tracks.style.setProperty('--time', (100 * time / length) + '%');
  const spoken = rows.map(({ light, label }) => {
    const lit = time < length && sampleCycle(light.durations, time % light.period).lit;
    label.textContent = time >= length ? 'End' : lit ? light.colour + ' on' : 'Dark';
    return light.name + ' ' + label.textContent;
  });
  slider.setAttribute('aria-valuetext', time.toFixed(2) + ' seconds. ' + spoken.join('. '));
}

function pause() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = null;
  run.textContent = time >= length ? 'Replay' : time ? 'Resume' : 'Play';
}

function select(n) {
  const pair = pairs[n];
  length = pair.seconds;
  slider.max = length;
  choices.forEach((button, i) => button.setAttribute('aria-pressed', i === n));
  tracks.replaceChildren();
  rows = pair.ids.map(id => makeRow(lights.find(light => light.id === id)));
  get('observation').textContent = pair.question;
  show(0);
  pause();
}

run.addEventListener('click', () => {
  if (frame !== null) return pause();
  if (time >= length) show(0);
  const start = performance.now() - time * 1000;
  run.textContent = 'Pause';
  function tick(now) {
    show(Math.max(0, (now - start) / 1000));
    if (time >= length) pause();
    else frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
});
slider.addEventListener('input', () => { show(Number(slider.value)); pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
choices.forEach((button, index) => button.addEventListener('click', () => select(index)));
select(0);
document.querySelector('.lab').hidden = get('interaction').hidden = false;
