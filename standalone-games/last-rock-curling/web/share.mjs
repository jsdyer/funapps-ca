// Only the site's explicitly configured analytics client receives events.
export function trackInteraction(name, details) {
  try { window.umami?.track?.(name, details)?.catch?.(() => {}); } catch {}
}

export async function shareGame({title, url, text, status, field, details}) {
  const content = text ? text + '\n' + url : url;
  status.textContent = '';
  field.hidden = true;
  function record(method) {
    trackInteraction('game-share', {...details, method});
  }

  if (navigator.share) {
    try {
      await navigator.share(text ? {title, text, url} : {title, url});
      status.textContent = 'Share options opened.';
      record('native');
      return;
    } catch (error) {
      if (error.name === 'AbortError') {
        status.textContent = 'Sharing cancelled.';
        return;
      }
    }
  }
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(content);
      status.textContent = text ? 'Result and game link copied.' : 'Game link copied.';
      record('clipboard');
      return;
    } catch { /* Copy can be blocked by the browser or a permissions setting. */ }
  }
  field.value = content;
  field.hidden = false;
  field.focus();
  field.select();
  status.textContent = text ? 'Select and copy your result and game link.' : 'Select and copy the game link.';
  record('manual');
}

const guide = document.querySelector('[data-share-guide]');
if (guide) {
  const button = guide.querySelector('[data-share-trigger]');
  button.hidden = false;
  button.addEventListener('click', () => shareGame({
    title: document.querySelector('h1').textContent,
    url: document.querySelector('link[rel=canonical]').href,
    status: guide.querySelector('[role=status]'),
    field: guide.querySelector('textarea'),
    details: {game: guide.dataset.shareGuide, source: 'guide'}
  }));
}
