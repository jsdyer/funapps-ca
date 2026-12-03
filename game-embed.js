(() => {
  if (window.parent === window || new URLSearchParams(location.search).get('embed') !== 'coolcode') return;
  document.documentElement.dataset.embed = 'coolcode';
  for (const element of document.querySelectorAll('[data-embed-hide]')) element.hidden = true;

  let lastHeight = 0;
  function reportHeight() {
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    if (height > 0 && height !== lastHeight) {
      window.parent.postMessage({type: 'funapps:game-height', height}, 'https://coolcode.ca');
      lastHeight = height;
    }
  }
  reportHeight();
  window.addEventListener('load', reportHeight, {once: true});
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(reportHeight).observe(document.body);
  }
})();
