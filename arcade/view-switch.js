// The parent owns the controls and public address. Switching a view or a look
// asks the running game to redraw. It never navigates the game frame.
(() => {
  'use strict';
  if (parent === window) return;
  let doc, group;
  try {
    doc = parent.document;
    if (doc.querySelector('#fa-frame')?.contentWindow !== window) return;
    group = doc.querySelector('[data-view-group]');
  } catch { return; }
  if (!group) return;

  const buttons = [...group.querySelectorAll('[data-view-switch]')];
  const select = group.querySelector('[data-view-select]');
  const status = group.querySelector('[role="status"]');
  const views = buttons.map(button => button.dataset.viewSwitch);
  const original = 'original';
  const scene = group.dataset.scene;
  const studio = doc.querySelector('[data-studio]');
  const panel = doc.querySelector('[data-studio-panel]');
  let active = original, applied = null;
  let render, dismiss, pending, rendering = false, failed = false;
  const mixer = panel && window.funappsMixer?.(panel,
    look => request(pending?.view || active, 'button', look), briefly, () => !rendering);

  function fold(open) {
    if (!open && panel.contains(doc.activeElement)) studio.focus();
    panel.hidden = !open;
    studio.setAttribute('aria-expanded', String(open));
  }

  function briefly(text, ms = 2400) {
    clearTimeout(dismiss);
    status.textContent = text;
    dismiss = setTimeout(() => { status.textContent = ''; }, ms);
  }

  function handle(button, click) {
    // Leave keyboard/game controls focused during pointer use.
    button.onpointerdown = button.onmousedown = e => e.preventDefault();
    button.onclick = click;
  }

  function mark(view, look, source) {
    const changed = view !== active;
    const newStyle = look?.style !== applied?.style;
    active = view;
    applied = look;
    group.dataset.current = view;
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.viewSwitch === view));
    }
    if (select) select.value = view;
    const url = new URL(parent.location.href);
    if (view !== original) url.searchParams.set('view', view);
    else if (url.searchParams.has('view')) url.searchParams.delete('view');
    if (mixer) {
      studio.dataset.active = String(!!look);
      studio.setAttribute('aria-label', look ? 'Creative Studio, custom look applied' : 'Creative Studio');
      mixer.mark(look, url);
    }
    // Preserve challenge parameters and the back button.
    if (url.href !== parent.location.href) {
      try { parent.history.replaceState(parent.history.state, '', url.href); } catch {}
    }
    if (changed || newStyle || source === 'fallback') {
      const type = changed || source === 'fallback' ? 'funapps-view' : 'funapps-style';
      doc.dispatchEvent(new parent.CustomEvent(type, {detail: {view, source}}));
    }
  }

  function unavailable() {
    if (rendering) failed = true;
    else if (active !== original || applied) request(original, 'fallback', applied);
  }

  async function paint(view, look) {
    failed = false;
    try {
      // A postcard angle uses the shared drawing tools even in its native
      // appearance. Its defaults never force a mix onto the next camera.
      await render(view !== original, view, look || (view === scene ? mixer?.defaults : null));
    } catch { return false; }
    return !failed;
  }

  async function request(view, source, look = mixer?.look || null) {
    if (!render || (!rendering && view === active && look === applied && source !== 'fallback')) return;
    // Coalesce rapid taps while a new camera or the art module is loading.
    pending = {view, source, look};
    if (mixer) mixer.mark(look);
    if (rendering) return;
    rendering = true;
    group.setAttribute('aria-busy', 'true');
    clearTimeout(dismiss);
    status.textContent = '';
    while (pending) {
      const target = pending;
      const ok = await paint(target.view, target.look);
      if (pending !== target) continue;
      if (!ok) {
        target.source = 'fallback';
        // If WebGL fails, carry the mix back to the original camera. If the
        // artwork fails to load too, recover with the built-in graphics.
        if (target.view === original || !target.look || !(await paint(original, target.look))) {
          target.look = null;
          await paint(original, null);
        }
        target.view = original;
      }
      if (pending !== target) continue;
      pending = null;
      if (target.source === 'fallback') {
        if (mixer && !target.look) fold(false);
        briefly('Couldn’t load this view. You can keep playing the original.', 5500);
      }
      mark(target.view, target.look, target.source);
    }
    rendering = false;
    group.removeAttribute('aria-busy');
  }

  function shortcut(event) {
    if (event.code !== 'KeyV' || event.repeat || event.ctrlKey || event.metaKey ||
        event.altKey || event.isComposing || event.defaultPrevented ||
        event.target.closest?.('input,textarea,select,[contenteditable],dialog') ||
        doc.querySelector('dialog[open]') || views.length < 2) return;
    event.preventDefault();
    request(views[(views.indexOf(pending?.view || active) + 1) % views.length], 'keyboard');
  }

  window.funappsViews = Object.freeze({
    get current() { return active; },
    get studioQuery() { return new URLSearchParams(applied || {}).toString(); },
    get viewQuery() {
      const query = new URLSearchParams();
      if (active !== original) query.set('view', active);
      for (const [key, value] of Object.entries(applied || {})) query.set(key, value);
      return query.toString();
    },
    get alternate() { return active !== original; },
    fallback: unavailable,
    register(renderer, playState) {
      if (render) return;
      render = renderer;
      for (const button of buttons) handle(button, () => request(button.dataset.viewSwitch, 'button'));
      if (select) {
        // Native phone pickers move focus out of the frame, which pauses
        // timed games. Only resume a round that was running before the tap.
        let playing = false;
        select.onpointerdown = () => { playing = !!playState?.playing(); };
        select.onblur = () => { playing = false; };
        select.onchange = async () => {
          await request(select.value, 'button');
          if (doc.activeElement !== select || !doc.hasFocus() || doc.hidden) return;
          const resume = playing;
          window.focus();
          if (resume) playState.resume();
        };
      }
      group.hidden = false;
      window.addEventListener('keydown', shortcut);
      group.onkeydown = shortcut;
      const initial = new URL(parent.location.href).searchParams.get('view');
      const legacy = initial === 'studio' && mixer;
      const view = legacy && scene ? scene : views.includes(initial) ? initial : original;
      const look = mixer && (legacy || mixer.requested) ? mixer.look : null;
      if (mixer) {
        studio.hidden = false;
        handle(studio, () => fold(panel.hidden));
        panel.onkeydown = studio.onkeydown = shortcut;
        fold(!!look);
      }
      if (view !== original || look) request(view, 'link', look);
      else mark(original, null, 'link');
    }
  });
})();
