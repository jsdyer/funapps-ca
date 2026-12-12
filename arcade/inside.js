(() => {
  if (window.parent === window) return;
  const root = location.pathname.split('/').slice(0, 3).join('/') + '/';
  parent.postMessage({action: "game-ready"}, location.origin);
  window.addEventListener('keydown', event => {
    if (event.target.matches('input, textarea, select, [contenteditable]')) return;
    if (event.key === '/' || event.key === 'Escape') {
      if (event.key === 'Escape') {
        try {
          if (!parent.document.querySelector('.fa-bar')?.hidden) return;
        } catch { return; }
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      parent.postMessage({action: event.key === '/' ? 'find-game' : 'restore-bar'}, location.origin);
    }
  }, true);
  // Top-level navigation must never open another arcade player inside this one.
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href]');
    if (!link || link.hasAttribute('download') || link.target === '_blank') return;
    if (link.getAttribute('href') === '?') link.href = root;
    const to = new URL(link.href);
    if (!['http:', 'https:'].includes(to.protocol)) return;
    if (to.origin !== location.origin || !to.pathname.startsWith(root)
        || [root, root+'index.html'].includes(to.pathname)) link.target = '_top';
  }, true);
  window.addEventListener('DOMContentLoaded', () => {
    const slug = root.split('/')[2];
    const duplicates = {
      'sugar-shack-shift': '.arcade-link',
      'newfoundland-ferry': '.rush-footer .home, .topbar .brand',
      'rideau-lockmaster': 'main > header',
      'crokinole-night': 'header a[href$="#arcade"]',
      'bluenose': '#home',
    };
    if (duplicates[slug]) {
      const style = document.createElement('style');
      style.textContent = duplicates[slug] + '{display:none!important}';
      document.head.append(style);
    }
  });
})();
