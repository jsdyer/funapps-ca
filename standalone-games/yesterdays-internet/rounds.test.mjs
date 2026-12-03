import assert from 'node:assert/strict';
import {test} from 'node:test';
import {records} from './web/records.mjs';
import {makeRounds, yearOf} from './web/rounds.mjs';

const ids = rounds => rounds.map(pair => pair.map(record => record.id));

test('each playable record has a unique ID, a dated reveal and two distinct evidence links', () => {
  assert.ok(records.length >= 10);
  assert.equal(new Set(records.map(record => record.id)).size, records.length);
  for (const record of records) {
    const {date, dateLabel, title, clue, detail, recordUrl, sourceUrl} = record;
    assert.match(date, /^\d{4}(?:-\d\d(?:-\d\d)?)?$/);
    const year = Number(date.slice(0, 4));
    assert.equal(yearOf(record), year);
    assert.ok(dateLabel.includes(String(year)), record.id);
    assert.ok(title && clue && detail, record.id);
    const coolcode = new URL(recordUrl);
    const original = new URL(sourceUrl);
    assert.equal(coolcode.origin, 'https://coolcode.ca');
    assert.notEqual(coolcode.pathname, '/');
    assert.equal(original.protocol, 'https:');
    assert.notEqual(original.origin, coolcode.origin);
  }
});

test('a shared seed deals the same cards in the same positions without changing the archive', () => {
  const initialOrder = records.map(record => record.id);
  const signature = seed => JSON.stringify(ids(makeRounds(records, seed)));
  const seeds = [1, 11, 127, 1024, 20261130];
  for (const seed of seeds) assert.equal(signature(seed), signature(seed));
  assert.ok(new Set(seeds.map(signature)).size > 1);
  assert.deepEqual(records.map(record => record.id), initialOrder);
});

test('all five decisions have a unique earlier year without recycling a card', () => {
  const answerPositions = new Set();
  for (let seed = 1; seed <= 160; seed++) {
    const rounds = makeRounds(records, seed);
    assert.equal(rounds.length, 5, `seed ${seed}`);
    assert.equal(new Set(ids(rounds).flat()).size, 10, `seed ${seed}`);
    for (const pair of rounds) {
      assert.equal(pair.length, 2);
      const [left, right] = pair.map(yearOf);
      assert.notEqual(left, right);
      answerPositions.add(left < right ? 0 : 1);
    }
  }
  assert.equal(answerPositions.size, 2);
});
