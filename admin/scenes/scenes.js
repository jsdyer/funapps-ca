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
  let scenes, original, draft, changes;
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
    const {id, title, alt, src} = scene;
    const card = $('scene').content.firstElementChild.cloneNode(true);
    const rule = original[id];
    card.querySelector('h2').textContent = title;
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
      link.textContent = 'View artwork on GitHub ↗';
      picture.append('Held back from the site',link);
    }
    for (const input of card.querySelectorAll('input')) {
      input.name = id;
      input.checked = rule.mode === input.value;
    }
    const range = card.querySelector('.range');
    const [first,last] = suggested[id] || ['01-01','12-31'];
    const start = picker(range, title, 'Start', rule.start || first);
    const end = picker(range, title, 'End', rule.end || last);
    function read() {
      const mode = card.querySelector('input:checked').value;
      card.querySelector('.season').hidden = mode !== 'season';
      if (mode !== 'season') return {mode};
      const rule = {mode,start:start(),end:end()};
      card.querySelector('.season-note').textContent = rule.start > rule.end
        ? 'Continues into the following year.'
        : rule.start === rule.end ? 'One day each year.' : 'Repeats every year.';
      return rule;
    }
    card.addEventListener('change', () => {
      draft[id] = read();
      refresh();
    });
    $('scenes').append(card);
    cards.set(id,card);
    return [id,read()];
  }

  function refresh(message) {
    const md = $('date').value.slice(-5);
    const valid = validDate(md) && $('date').validity.valid;
    const eligible = [];
    for (const {id,title} of scenes) {
      const card = cards.get(id);
      const visible = valid && active(draft[id],md);
      card.classList.toggle('in-mix', visible);
      card.querySelector('.badge').textContent = visible ? 'In mix' :
        draft[id].mode === 'off' ? 'Off' : valid ? 'Out of season' : 'Pick a date';
      if (visible) eligible.push(title);
    }
    $('count').textContent = valid ? label(md) + ' · ' + eligible.length + ' of ' + scenes.length + ' in the mix' : 'Choose a valid preview date.';
    $('eligible').textContent = valid ? eligible.join(' · ') : '';
    changes = scenes.filter(({id}) => !equal(original[id],draft[id]));
    const safe = scenes.some(({id}) => draft[id].mode === 'always');
    $('feedback').classList.toggle('warning',!safe);
    $('feedback').textContent = !safe ? 'Choose All year for at least one scene.' :
      message || (changes.length ? changes.length + (changes.length===1?' unsaved change':' unsaved changes') : 'Showing published settings.');
    $('reset').disabled = !changes.length;
    $('review').disabled = !safe || !changes.length;
  }

  function render(message) {
    cards.clear();
    $('scenes').replaceChildren();
    draft = Object.fromEntries(scenes.map(makeCard));
    $('date').value = today();
    refresh(message);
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
    const list = scenes.filter(({id})=>active(draft[id],now)).map(s=>s.title);
    $('summary').textContent = 'Today in Halifax · ' + list.join(' · ');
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
      original = data.settings;
      if (!scenes.length || new Set(scenes.map(s=>s.id)).size!==scenes.length || !sameSettings(original)) throw Error('invalid');
      render();
      $('state').textContent='Anyone can preview changes. Only the site owner can publish them.';
      $('editor').hidden=false;
    }).catch(()=>{$('state').textContent='The schedule could not be loaded. Reload to try again.';});
})();
