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
  const variant = group.dataset.viewGroup;
  let active = false;
  let switching = false;
  let failed = false;
  let render;

  function mark(enabled) {
    active = enabled;
    const view = enabled ? variant : 'original';
    group.dataset.current = view;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.viewSwitch === view));
    }
    const url = new URL(parent.location.href);
    if (enabled) url.searchParams.set('view', variant);
    else url.searchParams.delete('view');
    // Keep daily challenge parameters and the back button intact.
    if (url.href !== parent.location.href) {
      try { parent.history.replaceState(parent.history.state, '', url.href); } catch {}
    }
  }

  function unavailable() {
    if (!active && !switching) return;
    failed = true;
    if (!switching) switchTo(false, 'fallback');
  }

  async function switchTo(enabled, source) {
    if (!render || switching || (enabled === active && !failed)) return;
    switching = true;
    failed = false;
    group.setAttribute('aria-busy', 'true');
    status.textContent = '';
    let result = enabled;
    try {
      await render(enabled);
      if (failed || source === 'fallback') result = false;
    } catch {
      failed = true;
      result = false;
    }
    if (failed || source === 'fallback') {
      if (failed) {
        try { await render(false); } catch {}
      }
      status.textContent = 'Couldn’t load this view. You can keep playing the original.';
      setTimeout(() => { status.textContent = ''; }, 5500);
    }
    mark(result);
    switching = false;
    group.removeAttribute('aria-busy');
    parent.document.dispatchEvent(new parent.CustomEvent('funapps-view', {
      detail: {view: group.dataset.current, source: failed ? 'fallback' : source}
    }));
  }

  function shortcut(event) {
    if (event.code !== 'KeyV' || event.repeat || event.ctrlKey || event.metaKey ||
        event.altKey || event.isComposing || event.defaultPrevented ||
        event.target.closest('input,textarea,select,[contenteditable],dialog') ||
        parent.document.querySelector('dialog[open]')) return;
    event.preventDefault();
    switchTo(!active, 'keyboard');
  }

  window.funappsViews = Object.freeze({
    get alternate() { return active; },
    fallback: unavailable,
    register(renderer) {
      if (render) return;
      render = renderer;
      for (const button of buttons) {
        // A pointer click must not blur a running game and trigger auto-pause.
        button.onpointerdown = event => event.preventDefault();
        button.onmousedown = event => event.preventDefault();
        button.onclick = () => switchTo(button.dataset.viewSwitch === variant, 'button');
      }
      group.hidden = false;
      window.addEventListener('keydown', shortcut);
      // Assign the parent handler to the frame node's sibling. This avoids
      // retaining listeners from an old frame when the child document reloads.
      group.onkeydown = shortcut;
      if (new URL(parent.location.href).searchParams.get('view') === variant) {
        switchTo(true, 'link');
      } else mark(false);
    }
  });
})();
