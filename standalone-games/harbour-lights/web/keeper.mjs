import {chooseWatch} from './rhythm.mjs';

export const keeperPrefix = 'funapps-harbour-lights-station-v1:';
const descriptions = {Fl: 'single flash', LFl: 'long flash', 'Fl(2)': 'two flashes',
  'Fl(3)': 'three flashes', 'Mo(D)': 'Morse D (long, short, short)'};

export function characteristic(station) {
  return station.colour + ' · ' + descriptions[station.rhythm] + ' · ' + station.period + ' s';
}

// Paired listening notes draw only on the published timings in the station deck.
export const fieldNotes = {
  'atl-487': 'Peggy’s Point and the wharf nearby each flash once. The point shows red for 1.5 seconds. The wharf shows green for one second.',
  'atl-486': 'Watch the colour before the clock. The wharf flashes green in a three-second cycle. Nearby Peggy’s Point flashes red in five.',
  'nl-118': 'St. Jacques Island holds its white light for two seconds, followed by four seconds of darkness. The listing calls this LFl, a long flash.',
  'pac-294': 'Count two white flashes. At Alarm Rock each lasts half a second. Point Atkinson’s pair is twice as quick, with quarter-second flashes.',
  'pac-386': 'These two quarter-second flashes are the shortest in this collection. Look for the 3.75-second dark interval after the second flash.',
  'atl-1018': 'The white flashes at Seacow Head last two seconds apiece. You could fit four of Alarm Rock’s half-second flashes into just one of them.',
  'atl-892': 'Cape George gives three equal one-second flashes. Baccaro Point also flashes three times, but it leads with a five-second light.',
  'atl-336': 'Five seconds of light followed by two short flashes spells the Morse letter D: long, short, short. Cape George’s three flashes are equal.'
};

function dailyRandom(seed) {
  let state = 2166136261;
  for (const letter of seed) state = Math.imul(state ^ letter.charCodeAt(0), 16777619);
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function dailyWatch(stations, day) {
  return chooseWatch(stations, dailyRandom(day));
}

export function lookoutChoices(stations, station, day) {
  const random = dailyRandom(day + '/' + station.id);
  const others = shuffle(stations.filter(other => other.id !== station.id), random);
  // Similar flash counts make colour, rhythm and length useful clues.
  others.sort((a, b) => Math.abs(a.durations.length - station.durations.length)
    - Math.abs(b.durations.length - station.durations.length));
  return shuffle([station, ...others.slice(0, 2)], random);
}

// Keep independent records per station. A blocked storage area still allows
// play and progress for the lifetime of this page.
export function keeperBook() {
  const entries = new Map();
  const read = id => {
    const current = entries.get(id) ?? {best: null, identified: false};
    try {
      const saved = JSON.parse(localStorage.getItem(keeperPrefix + id));
      if (Number.isInteger(saved?.best) && saved.best >= 0 && saved.best <= 100)
        current.best = Math.max(current.best ?? 0, saved.best);
      current.identified ||= saved?.identified === true;
    } catch {}
    entries.set(id, current);
    return current;
  };
  const save = (id, {score, identified}) => {
    const current = read(id);
    if (score !== undefined) current.best = Math.max(current.best ?? 0, score);
    current.identified ||= identified === true;
    try { localStorage.setItem(keeperPrefix + id, JSON.stringify(current)); } catch {}
  };
  return {read, save};
}
