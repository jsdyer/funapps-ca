// Loaded only for a configured production site. The parent counts a game once,
// including games with an isolated viewport. Never load a second tracker there.
(() => {
  'use strict';
  const setup = document.currentScript;
  if (!setup || top !== self || !setup.dataset.domains.split(',').includes(location.hostname)) return;
  const excluded = () => {
    if (navigator.globalPrivacyControl || [navigator.doNotTrack,window.doNotTrack].some(v => /^(1|yes)$/.test(v))) return true;
    try { return !!localStorage.getItem('umami.disabled'); } catch { return true; }
  };
  if (excluded()) return;

  // Keep campaign parameters, postal searches, game state and other fragments
  // out of the URL submitted to the analytics service.
  window.funappsMeasurement = (type, payload) => {
    if (type !== 'event' || excluded()) return null;
    const clean = {...payload, url: location.origin + location.pathname};
    if (clean.referrer) {
      try {
        const from = new URL(clean.referrer, location.origin);
        clean.referrer = from.origin === location.origin ? from.pathname : from.origin;
      } catch { delete clean.referrer; }
    }
    return clean;
  };
  const tracker = document.createElement('script');
  tracker.src = setup.dataset.src;
  tracker.referrerPolicy = 'no-referrer';
  for (const field of ['websiteId', 'domains', 'doNotTrack', 'excludeSearch', 'excludeHash']) {
    tracker.dataset[field] = setup.dataset[field];
  }
  tracker.dataset.beforeSend = 'funappsMeasurement';
  tracker.async = true;
  const game = document.querySelector('meta[name="funapps-game-id"]')?.content;
  const pending = [];
  function record(name, properties = {}) {
    if (excluded()) return;
    if (!window.umami?.track) { pending.push([name, properties]); return; }
    try { window.umami.track(name, {game, ...properties})?.catch?.(() => {}); } catch {}
  }
  tracker.addEventListener('load', () => {
    if (window.umami?.track) pending.splice(0).forEach(args => record(...args));
  });
  document.head.append(tracker);
  if (!game || location.pathname !== (game === 'packet-trace' ? '/packet-trace/' : '/play/' + game + '/')) return;

  const group = document.querySelector('[data-view-group]');
  function currentView() {
    if(!group)return {};
    const view=group.dataset.current;
    const style=document.querySelector('[data-recipe="style"] [data-pick][aria-pressed=true]')?.dataset.pick;
    return style ? {view,style} : {view};
  }
  if (group) {
    for (const type of ['view','style']) {
      document.addEventListener('funapps-' + type, event => {
        if (!['keyboard', 'button', 'link', 'fallback'].includes(event.detail?.source)) return;
        const props = currentView();
        if (type === 'style' && !props.style) props.style = 'original';
        record('game-' + type, {...props, source: event.detail.source});
      });
    }
  }
  if (game === 'donair-dash') {
    document.addEventListener('donair-shift', event => {
      const {action, mode} = event.detail || {};
      if (!['start', 'finish'].includes(action) || !['practice', 'daily', 'sprint', 'last-call'].includes(mode)) return;
      record('donair-' + action, {mode, ...currentView()});
    });
  }
  let elapsed = 0, since = null, engaged = false;
  // No timer or background heartbeat. A later real input is required.
  document.addEventListener('visibilitychange', () => {
    if (since === null || engaged) return;
    const now = performance.now();
    if (document.hidden) elapsed += now - since;
    else since = now;
  });
  function interact(event) {
    if (!event.isTrusted || engaged || document.hidden || event.ctrlKey || event.metaKey || event.altKey) return;
    const target = event.target;
    if (!target?.closest || target.closest('.fa-bar,.fa-modal,.fa-restore,a,textarea,[contenteditable],input:not([type=range]):not([type=radio]):not([type=checkbox]),[id*="share"],[data-share-trigger]')) return;
    if (event.type === 'keydown') {
      if (event.repeat || (group && event.code === 'KeyV') || !/^(Arrow(Left|Right|Up|Down)|Enter| |[a-zA-Z0-9])$/.test(event.key)) return;
    } else if (!target.closest('button,canvas,svg,input,select,[role="button"],[role="slider"],[role="application"],[tabindex="0"]')) return;
    if (since === null) {
      since = performance.now();
      record('game-interaction', currentView());
    } else if (performance.now() - since + elapsed >= 30000) {
      engaged = true;
      record('game-engaged', currentView());
    }
  }
  const documents = new WeakSet();
  function listen(doc) {
    if (!doc || documents.has(doc)) return;
    documents.add(doc);
    for (const type of ['pointerdown', 'click', 'keydown']) {
      doc.addEventListener(type, interact, {capture:true, passive:true});
    }
  }
  const frame = document.getElementById('fa-frame');
  if (!frame) listen(document);
  else {
    const attach = () => listen(frame.contentDocument);
    frame.addEventListener('load', attach);
    window.addEventListener('message', event => {
      if (event.origin === location.origin && event.source === frame.contentWindow &&
          event.data?.action === 'game-ready') attach();
    });
    attach();
  }
})();
