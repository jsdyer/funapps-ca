(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const dialog = document.querySelector('dialog');
  const api = 'https://api.github.com';
  const repo = '/repos/jsdyer/funapps-ca/contents/scenes.json';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const days = [31,29,31,30,31,30,31,31,30,31,30,31];
  const suggested = {
    winter:['12-01','03-20'],
    christmas:['12-01','12-26'],
    midnight:['12-31','01-01']
  };
  const pad = n => String(n).padStart(2, '0');
  const {today, active} = window.harbourCalendar;
  const label = md => months[Number(md.slice(0,2))-1] + ' ' + Number(md.slice(3));
  const equal = (a,b) => a.mode === b.mode && a.start === b.start && a.end === b.end;
  const description = rule => rule.mode === 'season'
    ? label(rule.start) + ' – ' + label(rule.end)
    : (rule.mode === 'always' ? 'All year' : 'Off');
  const validDate = md => typeof md === 'string' && /^\d\d-\d\d$/.test(md) &&
    Number(md.slice(3)) >= 1 && Number(md.slice(3)) <= days[Number(md.slice(0,2))-1];
  const validRule = rule => rule && (rule.mode==='season'
    ? Object.keys(rule).length===3 && validDate(rule.start) && validDate(rule.end)
    : ['always','off'].includes(rule.mode) && Object.keys(rule).length===1);
  let scenes, postcards, posters, published, original, draft, changes;
  const batch = 9;
  let limit = batch;
  const cards = new Map();
  const content = () => JSON.stringify(draft,null,2) + '\n';
  // Ignore harmless ordering changes. Never overwrite new fields or missing keys.
  function sameSettings(value) {
    return value && Object.keys(value).length === scenes.length &&
      scenes.every(({id}) => validRule(value[id]) && equal(value[id],original[id]));
  }

  function picker(container, title, field, value) {
    const group = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = field;
    const month = document.createElement('select');
    const day = document.createElement('select');
    month.setAttribute('aria-label',title + ' ' + field + ' month');
    day.setAttribute('aria-label',title + ' ' + field + ' day');
    months.forEach((name,index) => month.add(new Option(name,pad(index+1))));
    function setDays(n) {
      const limit = days[Number(month.value)-1];
      day.replaceChildren();
      for (let i=1; i<=limit; i++) day.add(new Option(String(i),pad(i)));
      day.value = pad(Math.min(n,limit));
    }
    month.value = value.slice(0,2);
    setDays(Number(value.slice(3)));
    month.onchange = () => setDays(Number(day.value));
    group.append(legend,month,day);
    container.append(group);
    return () => month.value + '-' + day.value;
  }

  function makeCard(scene) {
    const {id, title, alt, src, game, featured} = scene;
    const card = $('scene').content.firstElementChild.cloneNode(true);
    const rule = draft[id];
    card.querySelector('h3').textContent = title;
    card.querySelector('legend').textContent = title + ' schedule';
    const picture = card.querySelector('.picture');
    if (src) {
      const img = new Image();
      img.alt = alt;
      img.loading = 'lazy';
      img.src = src.endsWith('.svg') ? src + '#still' : src;
      picture.append(img);
    } else {
      const link = document.createElement('a');
      link.href = 'https://github.com/jsdyer/funapps-ca/blob/main/art/scenes/midnight.svg';
      link.target = '_blank';
      link.rel = 'noreferrer';
      link.textContent = 'View artwork on GitHub';
      picture.append('Held back from the site',link);
    }
    if (game) {
      card.className = 'poster-card';
      if (featured) {
        const star = document.createElement('span');
        star.textContent = '★ ';
        star.title = 'Featured game';
        card.querySelector('h3').prepend(star);
      }
      const links = $('poster-links').content.firstElementChild.cloneNode(true);
      links.querySelector('.poster-view').href = '/games/' + game + '/#poster';
      links.querySelector('.poster-home').href = '/?poster=' + game;
      links.querySelector('.poster-save').href = src;
      links.querySelector('.poster-share').href = '/art/share/' + game + '.jpg';
      for (const link of links.children) {
        link.setAttribute('aria-label', (link.hasAttribute('download') ? 'Download ' : '') +
          link.textContent.replace('↓','').trim() + ' for ' + title + (link.target ? ' (opens in a new tab)' : ''));
      }
      card.querySelector('.info').append(links);
    }
    for (const input of card.querySelectorAll('input')) {
      input.name = id;
      input.checked = rule.mode === input.value;
    }
    const range = card.querySelector('.range');
    const [first,last] = suggested[id] || ['01-01','12-31'];
    let start, end;
    function read() {
      const mode = card.querySelector('input:checked').value;
      card.querySelector('.season').hidden = mode !== 'season';
      if (mode !== 'season') return {mode};
      // Create date options only when a card needs a season.
      if (!start) {
        start = picker(range, title, 'Start', rule.start || first);
        end = picker(range, title, 'End', rule.end || last);
      }
      const next = {mode,start:start(),end:end()};
      card.querySelector('.season-note').textContent = next.start > next.end
        ? 'Continues into the following year.'
        : next.start === next.end ? 'One day each year.' : 'Repeats every year.';
      return next;
    }
    card.addEventListener('change', () => {
      draft[id] = read();
      refresh();
    });
    read();
    cards.set(id,card);
    return card;
  }

  const normalize = value => value.toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g,'').replace(/['’]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
  function showPosters() {
    const words = normalize($('search').value).split(' ');
    const matches = posters.filter(({title,game,featured}) => {
      const name = normalize(title + ' ' + game);
      return (!$('featured').checked || featured) && words.every(word => name.includes(word));
    });
    const shown = matches.slice(0,limit);
    $('posters-grid').replaceChildren(...shown.map(scene => cards.get(scene.id) || makeCard(scene)));
    $('matches').textContent = matches.length
      ? 'Showing ' + shown.length + ' of ' + matches.length + ' matching ' + (matches.length===1?'poster':'posters')
      : 'No matching posters. Try another game or clear the filters.';
    const more = Math.min(batch,matches.length - shown.length);
    $('more').hidden = !more;
    $('more').textContent = 'Show ' + more + ' more ' + (more===1?'poster':'posters');
    refresh();
  }
  function filter() {
    limit = batch;
    showPosters();
  }
  $('search').oninput = $('featured').onchange = filter;
  $('clear').onclick = () => {
    $('search').value = '';
    $('featured').checked = false;
    filter();
    $('search').focus();
  };
  $('more').onclick = () => {
    const first = limit;
    limit += batch;
    showPosters();
    const card = $('posters-grid').children[first];
    card.querySelector('input:checked').focus({preventScroll:true});
    card.scrollIntoView({block:'start'});
  };

  function counts(md) {
    const total = items => items.filter(({id}) => active(draft[id],md)).length;
    return total(postcards) + ' of ' + postcards.length + ' postcards · ' +
      total(posters) + ' of ' + posters.length + ' game posters';
  }

  function refresh(message) {
    const md = $('date').value.slice(-5);
    const valid = validDate(md) && $('date').validity.valid;
    const now = today().slice(-5);
    for (const [id,card] of cards) {
      const visible = valid && active(draft[id],md);
      card.classList.toggle('in-mix', visible);
      card.querySelector('.badge').textContent = visible ? 'In mix' :
        draft[id].mode === 'off' ? 'Off' : valid ? 'Out of season' : 'Pick a date';
      const home = card.querySelector('.poster-home');
      if (home) home.hidden = !active(published[id],now);
    }
    $('count').textContent = valid ? label(md) + ' · ' + counts(md) : 'Choose a valid preview date.';
    $('eligible').textContent = valid ? postcards.filter(({id})=>active(draft[id],md)).map(s=>s.title).join(' · ') : '';
    changes = scenes.filter(({id}) => !equal(original[id],draft[id]));
    const safe = postcards.some(({id}) => draft[id].mode === 'always');
    $('feedback').classList.toggle('warning',!safe);
    $('feedback').textContent = !safe ? 'Choose All year for at least one postcard.' :
      message || (changes.length ? changes.length + (changes.length===1?' unsaved change':' unsaved changes') : 'Showing published settings.');
    $('reset').disabled = !changes.length;
    $('review').disabled = !safe || !changes.length;
  }

  function render(message) {
    cards.clear();
    draft = {...original};
    $('scenes').replaceChildren(...postcards.map(makeCard));
    $('date').value = today();
    showPosters();
    if (message) refresh(message);
  }
  $('date').oninput = () => refresh();
  $('today').onclick = () => { $('date').value = today(); refresh(); };
  $('reset').onclick = () => render('Published settings restored.');
  $('review').onclick = () => {
    $('result').textContent = '';
    $('changes').replaceChildren(...changes.map(({id,title}) => {
      const row = document.createElement('li');
      const name = document.createElement('strong');
      name.textContent = title;
      row.append(name, description(original[id]) + ' → ' + description(draft[id]));
      return row;
    }));
    const now = today().slice(-5);
    $('summary').textContent = 'Today in Halifax · ' + counts(now);
    dialog.showModal();
  };
  $('close').onclick = () => dialog.close();
  function clear() {
    $('key').value = '';
    dialog.querySelector('textarea').hidden = true;
    dialog.querySelector('details').open = false;
  }
  dialog.addEventListener('close',clear);
  window.addEventListener('pagehide',clear);
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(content());
      $('result').textContent = 'Copied. Paste the settings into scenes.json on GitHub.';
    } catch {
      const area = dialog.querySelector('textarea');
      area.value = content();
      area.hidden = false;
      area.select();
      $('result').textContent = 'Copy these settings into the GitHub editor.';
    }
  };
  $('publish').onclick = async () => {
    const token = $('key').value.trim();
    $('key').value = '';
    if(!token){ $('result').textContent='Enter an owner token or use the GitHub editor.';return; }
    const request = async (path, body) => {
      const res = await fetch(api+path,{
        method:body?'PUT':'GET', credentials:'omit', redirect:'error',referrerPolicy:'no-referrer',
        cache:'no-store',headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,
          ...(body ? {'Content-Type':'application/json'} : {})},
        body:body ? JSON.stringify(body) : undefined
      });
      if(!res.ok)throw Error(res.status===409?'conflict':'denied');
      return res.json();
    };
    $('publish').disabled = $('close').disabled = true;
    dialog.oncancel = e => e.preventDefault();
    $('result').textContent='Checking the published schedule…';
    try {
      const owner = await request('/user');
      if(owner.login!=='jsdyer' || owner.id!==911357) throw Error('denied');
      const current = await request(repo+'?ref=main');
      if (!current.sha || !sameSettings(JSON.parse(atob(current.content)))) throw Error('conflict');
      const author = {name:'Jeffrey Dyer',email:'911357+jsdyer@users.noreply.github.com'};
      $('result').textContent = 'Publishing the new schedule…';
      await request(repo,{message:'Update the FunApps homepage scene schedule',branch:'main',
        content:btoa(content()),sha:current.sha,author,committer:author});
      original = JSON.parse(content());
      dialog.close();
      refresh('Saved to GitHub. The schedule goes live after the site rebuilds.');
    } catch(e) {
      $('result').textContent = e.message==='conflict'
        ? 'The schedule on GitHub has changed. Reload after the latest build before editing again.'
        : 'Could not confirm publication. Check the owner, access and current schedule on GitHub.';
    } finally {
      $('publish').disabled = $('close').disabled = false;
      dialog.oncancel = null;
    }
  };
  fetch('/admin/scenes/catalogue.json',{cache:'no-store', credentials:'omit', redirect:'error'})
    .then(res=>res.json()).then(data=>{
      scenes = data.scenes;
      postcards = scenes.filter(s => !s.game);
      posters = scenes.filter(s => s.game);
      published = original = data.settings;
      if (!scenes.length || new Set(scenes.map(s=>s.id)).size!==scenes.length || !sameSettings(original)) throw Error('invalid');
      render();
      $('state').textContent='Anyone can preview changes. Only the site owner can publish them.';
      $('editor').hidden=false;
      if (location.hash === '#posters') $('posters').scrollIntoView();
    }).catch(()=>{$('state').textContent='The schedule could not be loaded. Reload to try again.';});
})();
