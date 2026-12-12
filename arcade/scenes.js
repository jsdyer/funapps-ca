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
  const buttonBack = deck.querySelector('.scene-back');
  const buttonNext = deck.querySelector('.scene-next');
  const all = JSON.parse(document.getElementById('scene-data').textContent);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const key = 'funapps.postcard';
  const pad = n => String(n).padStart(2,'0');
  let scenes, index, date, pending;
  function show(i) {
    index = (i + scenes.length) % scenes.length;
    const scene = scenes[index];
    const img = new Image(1536,1024);
    pending = img;
    img.className = 'harbour-print';
    img.alt = scene.alt;
    img.fetchPriority = 'high';
    // Keep the old picture and caption together until the next card arrives.
    img.onload = () => {
      if (pending !== img) return;
      stage.replaceChildren(img);
      count.textContent = pad(index + 1) + ' / ' + pad(scenes.length);
      title.textContent = scene.title;
      controls.hidden = scenes.length < 2;
      try { sessionStorage.setItem(key,scene.id); } catch { /* Storage is optional. */ }
    };
    img.onerror = () => {
      if (pending !== img) return;
      scenes.splice(index,1);
      if (scenes.length) show(index);
      else deck.hidden = true;
    };
    if (scene.srcset) {
      img.sizes = stage.dataset.sizes;
      img.srcset = scene.srcset;
    }
    img.src = scene.src + (!scene.srcset && reduced.matches ? '#still' : '');
  }
  function start() {
    date = today();
    scenes = all.filter(s => active(s,date.slice(5)));
    let last;
    try { last = sessionStorage.getItem(key); } catch { /* Still pick a random scene. */ }
    const previous = scenes.findIndex(s => s.id === last);
    show(previous < 0 ? Math.floor(Math.random() * scenes.length) : previous + 1);
  }
  buttonBack.onclick = () => show(index - 1);
  buttonNext.onclick = () => show(index + 1);
  controls.onkeydown = e => {
    if (e.altKey || e.ctrlKey || e.metaKey || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();
    show(index + (e.key === 'ArrowLeft' ? -1 : 1));
  };
  window.addEventListener('pageshow', e => {
    if (e.persisted && date !== today()) start();
  });
  reduced.addEventListener?.('change', () => {
    if (scenes[index] && !scenes[index].srcset) show(index);
  });
  start();
})();
