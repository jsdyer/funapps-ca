/* Use Halifax's calendar on the homepage and in the owner's date preview. */
(() => {
  'use strict';
  function today() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone:'America/Halifax', year:'numeric', month:'2-digit', day:'2-digit'
    }).formatToParts();
    const value = Object.fromEntries(parts.map(p => [p.type,p.value]));
    return [value.year,value.month,value.day].join('-');
  }
  function active(rule, md) {
    return rule.mode === 'always' || (rule.mode === 'season' && (rule.start <= rule.end
      ? md >= rule.start && md <= rule.end : md >= rule.start || md <= rule.end));
  }
  const deck = document.getElementById('harbour-scenes');
  if (!deck) {
    window.harbourCalendar = {today, active};
    return;
  }

  const stage = deck.querySelector('.scene-stage');
  const controls = deck.querySelector('figcaption');
  const title = deck.querySelector('.scene-title');
  const count = deck.querySelector('.scene-count');
  const kind = deck.querySelector('.scene-kind');
  const play = deck.querySelector('.scene-play');
  const picker = deck.querySelector('select');
  const all = JSON.parse(document.getElementById('scene-data').textContent);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'funapps.postcard';
  const pad = n => String(n).padStart(2,'0');
  const group = scene => !scene.game ? 0 : scene.featured ? 1 : 2;
  const labels = ['Arcade postcards','Featured game posters','More game posters'];
  let scenes, index, date, pending;

  function menu() {
    picker.replaceChildren();
    labels.forEach((label,i)=>{
      const set = document.createElement('optgroup');
      set.label = label;
      const items = scenes.filter(scene=>group(scene)===i);
      items.sort((a,b)=>a.title.localeCompare(b.title,'en-CA'));
      for (const {title,id} of items) set.append(new Option(title,id));
      if (items.length) picker.append(set);
    });
  }

  function show(i) {
    index = (i + scenes.length) % scenes.length;
    const scene = scenes[index];
    const img = new Image(768,512);
    pending = img;
    img.className = 'harbour-print';
    img.alt = scene.alt;
    img.fetchPriority = 'high';
    // Swap the art, label and destination together, even during rapid browsing.
    img.onload = () => {
      if (pending !== img) return;
      stage.replaceChildren(img);
      count.textContent = pad(index + 1) + ' / ' + pad(scenes.length);
      title.textContent = scene.title;
      kind.textContent = scene.game ? 'Game poster' : 'Postcard';
      picker.value = scene.id;
      play.hidden = !scene.game;
      if (scene.game) {
        play.href = '/play/' + scene.game + '/';
        play.dataset.umamiEventGame = scene.game;
        play.setAttribute('aria-label','Play ' + scene.title);
      } else {
        play.removeAttribute('href');
        play.removeAttribute('aria-label');
        delete play.dataset.umamiEventGame;
      }
      controls.hidden = scenes.length < 2 && !scene.game;
      try { sessionStorage.setItem(key,scene.id); } catch { /* Storage is optional. */ }
    };
    img.onerror = () => {
      if (pending !== img) return;
      scenes.splice(index,1);
      menu();
      if (scenes.length) show(index);
      else deck.hidden = true;
    };
    if (scene.srcset) {
      img.sizes = stage.dataset.sizes;
      img.srcset = scene.srcset;
    }
    img.src = scene.src + (scene.src.endsWith('.svg') && reduced.matches ? '#still' : '');
  }
  function start() {
    date = today();
    const live = all.filter(s=>active(s,date.slice(5)));
    // Give the classic postcards, featured games and discovery picks equal
    // opening chances, even when there are many more games than postcards.
    const lanes = labels.map((_,i)=>live.filter(s=>group(s)===i)).filter(items=>items.length);
    scenes = [];
    for (let n=0; scenes.length<live.length; n++) {
      for (const items of lanes) if (items[n]) scenes.push(items[n]);
    }
    menu();
    const requested = new URLSearchParams(location.search).get('poster');
    const found = requested && scenes.find(s=>s.game===requested);
    if (found) return show(scenes.indexOf(found));
    let last;
    try { last = sessionStorage.getItem(key); } catch { /* Storage is optional. */ }
    const prev = lanes.findIndex(lane=>lane.some(s=>s.id===last));
    const lane = lanes[prev<0 ? Math.floor(Math.random()*lanes.length) : (prev+1)%lanes.length];
    const pool = lane.length>1 ? lane.filter(s=>s.id!==last) : lane;
    show(scenes.indexOf(pool[Math.floor(Math.random()*pool.length)]));
  }
  function choose(i) {
    // A one-off preview link should not pin future reloads after browsing.
    const here = new URL(location.href);
    if (here.searchParams.has('poster')) {
      here.searchParams.delete('poster');
      history.replaceState(history.state,'',here);
    }
    show(i);
  }
  picker.onchange = () => choose(scenes.findIndex(s=>s.id===picker.value));
  deck.querySelector('.scene-back').onclick = () => choose(index - 1);
  deck.querySelector('.scene-next').onclick = () => choose(index + 1);
  controls.onkeydown = e => {
    if (e.target===picker || e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    choose(index + (e.key === 'ArrowLeft' ? -1 : 1));
  };
  window.addEventListener('pageshow', e => {
    if (e.persisted && date !== today()) start();
  });
  reduced.addEventListener?.('change', () => {
    if (scenes[index]?.src.endsWith('.svg')) show(index);
  });
  start();
})();
