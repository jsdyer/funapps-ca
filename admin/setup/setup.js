(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const cloud = 'https://cloud.umami.is/script.js';
  const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
  let current = '';
  fetch('../stats/settings.json', {cache:'no-store', credentials:'omit', redirect:'error'})
    .then(r => r.json()).then(settings => {
      current = settings.websiteId;
      $('state').textContent = current ? 'Published website ID · ' + current :
        'Tracking is off. No website ID has been published.';
    }).catch(() => { $('state').textContent='Could not check the current settings. Reload and try again.'; });
  function reset() {
    $('publish').hidden = true;
    $('payload').value = '';
    $('result').textContent = $('copied').textContent = '';
  }
  $('snippet').addEventListener('input', reset);
  $('validate').onclick = () => {
    reset();
    const input = $('snippet').value.trim();
    let config;
    if (input.startsWith('{')) {
      try {
        config = JSON.parse(input);
        if (Object.keys(config).sort().join(',') !== 'scriptUrl,websiteId' ||
            typeof config.websiteId !== 'string' || config.scriptUrl !== cloud) throw Error();
      } catch {
        $('result').textContent = 'Use only scriptUrl and websiteId from the public Umami configuration.';
        return;
      }
    }
    const source = config?.scriptUrl || input.match(/\ssrc\s*=\s*["']([^"']+)["']/i)?.[1];
    const id = config ? config.websiteId.toLowerCase() : (uuid.test(input) ? input : input.match(/\sdata-website-id\s*=\s*["']([^"']+)["']/i)?.[1] || '').toLowerCase();
    if ((!uuid.test(input) && source !== cloud) || !uuid.test(id) || !/[1-9a-f]/.test(id)) {
      $('result').textContent = 'Paste the Umami Cloud script for FunApps or just its public website ID, including the hyphens.';
      return;
    }
    if (id === current) {
      $('result').textContent='This ID is already published. Open Game stats to check the report.';
      return;
    }
    $('payload').value = JSON.stringify({scriptUrl:cloud,websiteId:id}, null, 2) + '\n';
    $('result').textContent = current ? 'This ID will replace the current one. Check the domain before publishing.' :
      'The ID is in the expected format. The site is unchanged until you publish.';
    $('publish').hidden = false;
  };
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText($('payload').value);
      $('copied').textContent = 'Copied. Paste the entire configuration into the GitHub editor.';
    } catch {
      $('payload').select();
      $('copied').textContent = 'Copy the selected configuration and paste it into the GitHub editor.';
    }
  };
})();
