(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const dialog = document.querySelector('dialog');
  const api = 'https://api.github.com';
  const repo = '/repos/jsdyer/funapps-ca/contents/featured.json';
  let original, lineup, games, bySlug;
  const element = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  const same = (left,right) => JSON.stringify(left) === JSON.stringify(right);
  const content = () => JSON.stringify(lineup,null,2) + '\n';
  const normalize = s => s.normalize('NFKD').replace(/[\u0300-\u036f’']/g,'').toLowerCase();

  function action(text,label,onClick,disabled=false) {
    const b = element('button',text);
    b.type = 'button';
    b.setAttribute('aria-label',label);
    b.title = label;
    b.disabled = disabled;
    b.addEventListener('click',onClick);
    return b;
  }
  function entry(game,number) {
    const row = element('li','');
    const art = document.createElement('img');
    art.src = '/art/' + game.slug + '.webp';
    art.loading = 'lazy';
    art.alt = '';
    const title = element('strong',(number ? number+'. ' : '') + game.name);
    row.append(art,title);
    return row;
  }
  function available() {
    const terms = normalize($('filter').value.trim()).split(/\s+/);
    const list = $('available');
    list.replaceChildren();
    for (const g of games) {
      const text = normalize([g.name,g.category,g.slug,g.description].join(' '));
      if (!terms.every(t => text.includes(t))) continue;
      const row = entry(g);
      const picked = lineup.includes(g.slug);
      row.append(action(picked?'Added':'Add','Add '+g.name,() => {
        lineup.push(g.slug);
        draw(g.name+' added.');
        $('filter').focus({preventScroll:true});
      },picked || lineup.length===9));
      list.append(row);
    }
    if(!list.children.length) list.append(element('li','No games found.'));
  }
  function draw(message) {
    $('lineup').replaceChildren();
    lineup.forEach((slug,i) => {
      const g = bySlug.get(slug);
      const row = entry(g,i+1);
      const move = delta => {
        const j = i + delta;
        if (j<0 || j>=lineup.length) return;
        [lineup[i],lineup[j]] = [lineup[j],lineup[i]];
        draw(g.name+' moved to position '+(j+1)+'.');
        const controls = $('lineup').children[j].querySelectorAll('button');
        const b = controls[delta<0?0:1];
        (b.disabled ? controls[delta<0?1:0] : b).focus();
      };
      const tools = element('span','');
      tools.append(action('↑','Move '+g.name+' up',()=>move(-1),!i),
        action('↓','Move '+g.name+' down',()=>move(1),i===lineup.length-1),
        action('×','Remove '+g.name,()=>{
          lineup.splice(i,1);
          draw(g.name+' removed.');
          const next = $('lineup').children[Math.min(i,lineup.length-1)];
          (next?.querySelector('button:last-child') || $('filter')).focus();
        }));
      row.append(tools);
      $('lineup').append(row);
    });
    available();
    $('feedback').textContent = message;
    $('size').textContent = lineup.length+' of 9 slots · '+games.length+' games';
    $('reset').disabled = same(original,lineup);
    $('review').disabled = !lineup.length || same(original,lineup);
  }

  $('filter').addEventListener('input',available);
  $('reset').onclick = () => {lineup=original.slice();draw('Published order restored.');};
  $('review').onclick = () => {
    $('result').textContent = '';
    $('review-order').replaceChildren(...lineup.map(slug=>element('li',bySlug.get(slug).name)));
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
      $('result').textContent = 'Copied. Replace the list on GitHub and commit your changes.';
    } catch {
      const area = dialog.querySelector('textarea');
      area.value = content();
      area.hidden = false;
      area.select();
      $('result').textContent = 'Copy this list into the GitHub editor.';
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
    $('result').textContent='Checking the published order…';
    try {
      const owner = await request('/user');
      if(owner.login!=='jsdyer' || owner.id!==911357) throw Error('denied');
      const current = await request(repo+'?ref=main');
      if (!current.sha || !same(JSON.parse(atob(current.content)),original)) throw Error('conflict');
      const author = {name:'Jeffrey Dyer',email:'911357+jsdyer@users.noreply.github.com'};
      $('result').textContent = 'Publishing the new order…';
      await request(repo,{message:'Update featured games in the Harbour Arcade',branch:'main',
        content:btoa(content()),sha:current.sha,author,committer:author});
      original = lineup.slice();
      dialog.close();
      draw('Saved to GitHub. The new order will appear when the site finishes rebuilding.');
    } catch(e) {
      $('result').textContent = e.message==='conflict'
        ? 'The list on GitHub has changed. Reload after the latest site build before editing again.'
        : 'Could not confirm publication. Check the owner, access and current list on GitHub.';
    } finally {
      $('publish').disabled = $('close').disabled = false;
      dialog.oncancel = null;
    }
  };
  fetch('/arcade/games.json',{cache:'no-store'}).then(res=>res.json()).then(data=>{
    games=data.games;
    bySlug=new Map(games.map(g=>[g.slug,g]));
    original=data.featured;
    lineup=original.slice();
    $('editor').hidden=false;
    draw('Preview changes here. Only publishing changes the live site.');
  }).catch(()=>{$('feedback').textContent='The catalogue did not load. Reload to try again.';});
})();
