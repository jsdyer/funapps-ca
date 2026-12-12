(() => {
  'use strict';
  const grid = document.querySelector('#arcade-grid');
  const controls = document.querySelector('.catalogue-controls');
  const search = document.querySelector('#arcade-search');
  const category = document.querySelector('#arcade-category');
  const count = document.querySelector('#arcade-count');
  const empty = document.querySelector('#arcade-empty');
  const reset = document.querySelector('#arcade-reset');
  const expand = document.querySelector('#arcade-expand');
  const picks = document.querySelector('.picks');
  if (!grid || !controls || !search || !category || !count || !empty || !picks || !expand) return;
  const buttons = [...picks.querySelectorAll('[data-pick]')];
  const cards = [...grid.querySelectorAll('.arcade-card')];
  const initialSize = 9;
  let selected = 'all';
  let expanded = false;
  [...new Set(cards.map(card => card.dataset.category))].sort().forEach(value => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    category.append(option);
  });
  const normalize = value => value.normalize('NFKD').replace(/[\u0300-\u036f’']/g, '').toLowerCase();
  function update() {
    const terms = normalize(search.value).trim().split(/\s+/).filter(Boolean);
    const filtered = Boolean(terms.length || category.value !== 'all' || selected !== 'all');
    for (const button of buttons) {
      const active = button.dataset.pick === selected && (selected !== 'all' || expanded || filtered);
      button.setAttribute('aria-pressed', active);
    }
    let visible = 0;
    for (const card of cards) {
      const text = normalize(card.dataset.search || '');
      const matches = (category.value === 'all' || card.dataset.category === category.value)
        && (selected === 'all' || card.dataset.picks.split(' ').includes(selected))
        && terms.every(term => text.includes(term));
      card.hidden = !matches || (!filtered && !expanded && visible >= initialSize);
      if (!card.hidden) visible++;
    }
    expand.hidden = filtered || visible === cards.length;
    expand.textContent = `Show all ${cards.length} games`;
    count.textContent = `${visible} ${visible === 1 ? 'game' : 'games'}${visible === cards.length ? ' to explore' : ` of ${cards.length}`}`;
    empty.hidden = visible !== 0;
    if (reset) reset.disabled = !search.value && !filtered && !expanded;
  }
  buttons.forEach(button => button.addEventListener('click', () => {
    selected = button.dataset.pick;
    search.value = '';
    category.value = 'all';
    expanded = selected === 'all';
    update();
  }));
  expand.addEventListener('click', () => {
    expanded = true;
    update();
    cards[initialSize]?.querySelector('h3 a')?.focus();
  });
  search.addEventListener('input', update);
  category.addEventListener('change', update);
  reset?.addEventListener('click', () => {
    search.value = '';
    category.value = 'all';
    selected = 'all';
    expanded = false;
    update();
    search.focus();
  });
  controls.hidden = false;
  picks.hidden = false;
  // Restore the list on a back navigation without storing searches in the URL.
  if (history.state?.arcade) {
    const prior = history.state.arcade;
    search.value = prior.search;
    category.value = prior.category;
    if (!category.value) category.value = 'all';
    if (buttons.some(button => button.dataset.pick === prior.selected)) selected = prior.selected;
    expanded = prior.expanded;
  }
  grid.addEventListener('click', event => {
    if (event.target.closest('a')) {
      history.replaceState({...history.state, arcade: {
        selected, expanded, search: search.value, category: category.value
      }}, '');
    }
  });
  update();
})();
