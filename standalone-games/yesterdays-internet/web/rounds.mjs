// A challenge always deals from the same edition of the archive deck.
function randomFor(seed) {
  let state = 2166136261;
  for (const char of String(seed)) {
    state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  }
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let n = Math.imul(state ^ (state >>> 15), 1 | state);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  for (let end = items.length - 1; end > 0; end--) {
    const pick = Math.floor(random() * (end + 1));
    [items[end], items[pick]] = [items[pick], items[end]];
  }
  return items;
}

export function yearOf(record) {
  return Number(record.date.slice(0, 4));
}

export function makeRounds(records, seed) {
  const random = randomFor(seed);
  const groups = new Map();
  for (const card of shuffle([...records], random)) {
    const year = yearOf(card);
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year).push(card);
  }
  const pairs = [];
  while (pairs.length < 5 && groups.size >= 2) {
    // Draw from the fullest years first so later rounds cannot run out of distinct years.
    // Randomize ties, then randomize which side gets the earlier record.
    const years = shuffle([...groups.keys()], random)
      .sort((a, b) => groups.get(b).length - groups.get(a).length);
    const pair = years.slice(0, 2).map(year => {
      const cards = groups.get(year);
      const record = cards.pop();
      if (!cards.length) groups.delete(year);
      return record;
    });
    pairs.push(shuffle(pair, random));
  }
  const span = ([a, b]) => Math.abs(yearOf(a) - yearOf(b));
  return pairs.sort((a, b) => span(b) - span(a));
}
