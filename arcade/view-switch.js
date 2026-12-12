// This script lives inside the game. Only the surrounding, same-origin player
// owns the buttons and the public URL. A view never navigates the game frame.
(() => {
  'use strict';
  if (parent === window) return;
  let group;
  try {
    if (parent.document.querySelector('#fa-frame')?.contentWindow !== window) return;
    group = parent.document.querySelector('[data-view-group]');
  } catch { return; }
  if (!group) return;
  const buttons = [...group.querySelectorAll('[data-view-switch]')];
  const status = group.querySelector('[role="status"]');
  // The button order defines both the keyboard cycle and the allowed URL values.
  const views = buttons.map(button => button.dataset.viewSwitch);
  const original = 'original';
  let active = original;
  let switching = false;
  let failed = false;
  let render, dismiss;

  function mark(view) {
    active = view;
    group.dataset.current = view;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.viewSwitch === view));
    }
    const url = new URL(parent.location.href);
    if (view !== original) url.searchParams.set('view', view);
    else url.searchParams.delete('view');
    // Keep daily challenge parameters and the back button intact.
    if (url.href !== parent.location.href) {
      try { parent.history.replaceState(parent.history.state, '', url.href); } catch {}
    }
  }

  function unavailable() {
    if (active === original && !switching) return;
    failed = true;
    if (!switching) switchTo(original, 'fallback');
  }

  async function switchTo(view, source) {
    if (!render || switching || (view === active && !failed)) return;
    switching = true;
    failed = false;
    group.setAttribute('aria-busy', 'true');
    clearTimeout(dismiss);
    status.textContent = '';
    try {
      // Older games only need the first argument.
      await render(view !== original, view);
    } catch {
      failed = true;
    }
    if (failed || source === 'fallback') {
      if (failed) {
        try { await render(false, original); } catch {}
      }
      source = 'fallback';
      view = original;
      status.textContent = 'Couldn’t load this view. You can keep playing the original.';
      dismiss = setTimeout(() => { status.textContent = ''; }, 5500);
    }
    mark(view);
    switching = false;
    group.removeAttribute('aria-busy');
    parent.document.dispatchEvent(new parent.CustomEvent('funapps-view', {
      detail: {view, source}
    }));
  }

  function shortcut(event) {
    if (event.code !== 'KeyV' || event.repeat || event.ctrlKey || event.metaKey ||
        event.altKey || event.isComposing || event.defaultPrevented ||
        event.target.closest('input,textarea,select,[contenteditable],dialog') ||
        parent.document.querySelector('dialog[open]')) return;
    event.preventDefault();
    switchTo(views[(views.indexOf(active) + 1) % views.length], 'keyboard');
  }

  window.funappsViews = Object.freeze({
    get current() { return active; },
    get alternate() { return active !== original; },
    fallback: unavailable,
    register(renderer) {
      if (render) return;
      render = renderer;
      for (const button of buttons) {
        // A pointer click must not blur a running game and trigger auto-pause.
        button.onpointerdown = event => event.preventDefault();
        button.onmousedown = event => event.preventDefault();
        button.onclick = () => switchTo(button.dataset.viewSwitch, 'button');
      }
      group.hidden = false;
      window.addEventListener('keydown', shortcut);
      // Assign the parent handler to the frame node's sibling. This avoids
      // retaining listeners from an old frame when the child document reloads.
      group.onkeydown = shortcut;
      const initial = new URL(parent.location.href).searchParams.get('view');
      if (initial !== original && views.includes(initial)) switchTo(initial, 'link');
      else mark(original);
    }
  });
})();
