(() => {
  'use strict';
  const button = document.querySelector('[data-find-games]');
  if (!button || document.documentElement.dataset.embed === 'coolcode') return;
  const frame = document.getElementById('fa-frame');
  const bar = document.querySelector('.fa-bar');
  const tips = document.getElementById('fa-tips');
  const focus = document.querySelector('[data-focus-game]');
  const dialog = document.createElement('dialog');
  dialog.className = 'fa-modal';
  dialog.id = 'fa-finder';
  dialog.setAttribute('aria-labelledby', 'fa-find-label');
  dialog.innerHTML = '<div class="fa-top"><h2 id="fa-find-label">Find a game</h2><button type="button" class="fa-close" aria-label="Close search">×</button></div><input type="search" placeholder="Try Halifax, ferry or maple…" aria-label="Search by game, place or theme" autocomplete="off" spellcheck="false"><p role="status"></p><div class="fa-hits"></div>';
  document.body.append(dialog);
  const input = dialog.querySelector('input');
  const status = dialog.querySelector('p');
  const list = dialog.querySelector('.fa-hits');
  let games, featured;
  const tidy = text => text.normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').toLowerCase();
  const make = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  function show() {
    if (!games) return;
    const query = tidy(input.value).trim();
    const words = query.split(/\s+/);
    const results = query ? games.filter(game => words.every(w => game.search.includes(w)))
      .sort((a,b) => Number(tidy(b.name).includes(query)) - Number(tidy(a.name).includes(query))) : games;
    list.replaceChildren();
    status.textContent = query ? (results.length ? results.length + (results.length===1 ? ' game' : ' games') : 'No matches. Try another place or a shorter word.') : 'Featured picks, then all games';
    for (const game of results) {
      const link = document.createElement('a');
      link.href = '/play/' + game.slug + '/';
      link.target = '_top';
      link.dataset.umamiEvent = 'game-launch';
      link.dataset.umamiEventGame = game.slug;
      link.dataset.umamiEventSource = 'search';
      const img = new Image(80,45);
      img.src = '/art/' + game.slug + '.webp';
      img.loading = 'lazy';
      img.alt = '';
      const desc = document.createElement('span');
      desc.append(make('strong', game.name), make('small', (featured.includes(game.slug) ? '★ ' : '') + game.category));
      link.append(img, desc, make('b','↗'));
      list.append(link);
    }
    list.scrollTop = 0;
  }
  async function openSearch() {
    if (dialog.open || tips?.open) return;
    input.value = '';
    dialog.showModal();
    input.focus();
    if (!games) {
      status.textContent = 'Loading games…';
      try {
        const response = await fetch('/arcade/games.json');
        if (!response.ok) throw Error();
        const data = await response.json();
        featured = data.featured;
        games = data.games.map(g => ({...g, search:tidy(g.name+' '+g.category+' '+g.description+' '+g.slug.replaceAll('-',' '))}));
      } catch {
        status.textContent = 'Search couldn’t load. ';
        const link = make('a','Browse the arcade');
        link.href = '/#arcade';
        status.append(link);
        return;
      }
    }
    show();
  }
  button.hidden = false;
  button.addEventListener('click', openSearch);
  for (const modal of [dialog,tips].filter(Boolean)) {
    modal.querySelector('.fa-close').addEventListener('click', () => modal.close());
    modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });
    modal.addEventListener('close', () => {
      if (frame) frame.contentWindow.focus();
    });
    modal.addEventListener('keydown', event => event.stopPropagation());
  }
  dialog.addEventListener('keydown', event => {
    if (event.key==='Enter' && event.target===input) {
      event.preventDefault();
      list.querySelector('a')?.click();
    }
    if (['ArrowUp','ArrowDown'].includes(event.key)) {
      event.preventDefault();
      const current = document.activeElement.closest('.fa-hits a');
      if (event.key==='ArrowDown') (current ? current.nextElementSibling : list.firstElementChild)?.focus();
      else (current?.previousElementSibling || input).focus();
    }
  });
  input.addEventListener('input',show);
  if (tips) {
    const openTips = document.querySelector('[data-open-tips]');
    openTips.hidden = focus.hidden = false;
    openTips.addEventListener('click', () => tips.showModal());
    const restore = make('button','⌄');
    restore.className = 'fa-restore';
    restore.title = 'Show game bar';
    restore.setAttribute('aria-label',restore.title);
    restore.hidden = true;
    document.body.append(restore);
    function setCollapsed(yes) {
      bar.hidden = yes;
      restore.hidden = !yes;
      if (frame) frame.contentWindow.focus();
    }
    focus.addEventListener('click', () => setCollapsed(true));
    restore.addEventListener('click', () => setCollapsed(false));
    window.addEventListener('message', e => {
      if (!frame || e.origin !== location.origin || e.source !== frame.contentWindow) return;
      if (e.data?.action === 'find-game') openSearch();
      if (e.data?.action === 'restore-bar' && bar.hidden) setCollapsed(false);
    });
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape' && bar.hidden) setCollapsed(false);
    });
  }
  window.addEventListener('keydown', event => {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented
      || event.target.closest('input,textarea,select,[contenteditable],dialog')) return;
    event.preventDefault();
    openSearch();
  });
})();
