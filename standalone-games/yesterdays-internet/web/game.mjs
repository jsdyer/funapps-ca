import {records} from './records.mjs';
import {makeRounds, yearOf} from './rounds.mjs';

const el = name => document.getElementById('yi-' + name);
const game = el('game');
const slots = [0, 1];
let seed, rounds, index, picks;

function freshSeed() {
  const words = crypto.getRandomValues(new Uint32Array(2));
  return Array.from(words, n => n.toString(36)).join('-');
}

function fillLink(link, label, url) {
  link.textContent = label;
  link.href = url;
}

function deal(challenge) {
  seed = challenge;
  const address = new URL(location.href);
  address.searchParams.set('challenge', seed);
  history.replaceState(null, '', address);
  rounds = makeRounds(records, seed);
  picks = [];
  index = 0;
  el('share-status').replaceChildren();
  displayPair();
}

function earlier(pair) {
  return yearOf(pair[0]) < yearOf(pair[1]) ? 0 : 1;
}

function score() {
  return picks.filter((choice, i) => choice === earlier(rounds[i])).length;
}

function tally() {
  el('score').textContent = score() + ' correct';
}

function displayPair() {
  game.dataset.state = 'choose';
  el('pair').hidden = false;
  el('summary').hidden = true;
  el('next').hidden = true;
  el('replay').hidden = true;
  el('new').hidden = true;
  el('feedback').textContent = '';
  el('question').textContent = 'Which came first?';
  el('round').textContent = 'Round ' + (index + 1) + ' of ' + rounds.length;
  tally();
  for (const slot of slots) {
    const card = rounds[index][slot];
    const pick = el('pick-' + slot);
    delete pick.closest('.record').dataset.outcome;
    pick.removeAttribute('aria-pressed');
    pick.disabled = false;
    el('kind-' + slot).textContent = card.kind;
    el('title-' + slot).textContent = card.title;
    el('clue-' + slot).textContent = card.clue;
    el('proof-' + slot).hidden = true;
  }
}

function answer(choice, fromKeyboard) {
  if (game.dataset.state !== 'choose') return;
  const pair = rounds[index];
  const correct = earlier(pair);
  picks.push(choice);
  game.dataset.state = 'answer';
  for (const slot of slots) {
    const card = pair[slot];
    const first = slot === correct;
    const pick = el('pick-' + slot);
    pick.disabled = true;
    pick.setAttribute('aria-pressed', String(slot === choice));
    pick.closest('.record').dataset.outcome = first ? 'earlier' : 'later';
    el('verdict-' + slot).textContent = (first ? 'Earlier' : 'Later') + (slot === choice ? ' · your pick' : '');
    const date = el('date-' + slot);
    date.dateTime = card.date;
    date.textContent = card.dateLabel;
    el('note-' + slot).textContent = card.detail;
    fillLink(el('record-' + slot), card.recordLabel, card.recordUrl);
    fillLink(el('source-' + slot), card.sourceLabel, card.sourceUrl);
    el('proof-' + slot).hidden = false;
  }
  const before = yearOf(pair[correct]);
  const after = yearOf(pair[1 - correct]);
  el('feedback').textContent = (correct === choice ? 'Correct. You picked the earlier record' : 'The other record came first') +
    ' (' + before + ' vs. ' + after + ').';
  tally();
  const next = el('next');
  next.textContent = index === rounds.length - 1 ? 'See my results' : 'Next pair';
  next.hidden = false;
  if (fromKeyboard) next.focus();
}

function viewResults() {
  game.dataset.state = 'complete';
  el('pair').hidden = true;
  el('next').hidden = true;
  el('feedback').textContent = '';
  el('round').textContent = 'Set complete';
  el('question').textContent = 'You got ' + score() + ' of ' + rounds.length + ' right.';
  const rows = rounds.map((pair, i) => {
    const first = earlier(pair);
    const row = document.createElement('li');
    const outcome = document.createElement('strong');
    outcome.textContent = picks[i] === first ? 'Correct' : 'Missed';
    row.append(outcome, ' · ');
    [pair[first], pair[1 - first]].forEach((card, pos) => {
      if (pos) row.append(' before ');
      const link = document.createElement('a');
      fillLink(link, card.title + ' (' + yearOf(card) + ')', card.recordUrl);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      row.append(link);
    });
    return row;
  });
  el('log').replaceChildren(...rows);
  el('summary').hidden = false;
  el('new').hidden = false;
  el('replay').hidden = false;
  el('question').focus();
}

function nextPair() {
  if (game.dataset.state !== 'answer') return;
  if (index + 1 === rounds.length) {
    viewResults();
  } else {
    index++;
    displayPair();
    el('question').focus();
  }
}

async function shareSet() {
  const address = new URL(location.href);
  const link = address.searchParams.get('embed') === 'coolcode'
    ? new URL('https://coolcode.ca/freenet-echo/play/')
    : new URL(address.pathname, address.origin);
  link.searchParams.set('challenge', seed);
  const status = el('share-status');
  try {
    await navigator.clipboard.writeText(link.href);
    status.textContent = 'Link copied. Anyone with it can play these five pairs.';
  } catch {
    const input = document.createElement('input');
    input.type = 'url';
    input.readOnly = true;
    input.setAttribute('aria-label', 'Share this set');
    input.value = link.href;
    status.replaceChildren('Copy this link to share your set. ', input);
    input.focus();
    input.select();
  }
}

for (const slot of slots) {
  el('pick-' + slot).addEventListener('click', e => answer(slot, e.detail === 0));
}
document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey ||
      e.target.closest('input,textarea,select,[contenteditable]')) return;
  if (game.dataset.state === 'choose' && (e.key === '1' || e.key === '2')) {
    e.preventDefault();
    answer(Number(e.key) - 1, true);
  }
});
el('next').addEventListener('click', nextPair);
el('replay').addEventListener('click', () => { deal(seed); el('question').focus(); });
el('new').addEventListener('click', () => { deal(freshSeed()); el('question').focus(); });
el('share').addEventListener('click', shareSet);
const initial = new URL(location.href).searchParams.get('challenge') || '';
deal(/^[a-zA-Z0-9_-]{1,32}$/.test(initial) ? initial : freshSeed());
