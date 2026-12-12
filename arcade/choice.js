(() => {
  const button = document.getElementById('toggle-stats');
  const status = document.getElementById('choice-status');
  const preference = 'umami.disabled';
  function update(toggle = false) {
    if (navigator.globalPrivacyControl || [navigator.doNotTrack,window.doNotTrack].some(v => /^(1|yes)$/.test(v))) {
      status.textContent = 'This browser already requests that FunApps skip usage statistics.';
      return;
    }
    try {
      let off = !!localStorage.getItem(preference);
      if (toggle) {
        if (off) localStorage.removeItem(preference);
        else localStorage.setItem(preference, '1');
        off = !off;
      }
      status.textContent = off ? 'This browser is excluded on this device. Clearing site data resets this preference.' :
        'This browser can contribute to usage statistics. Changes take effect on your next page load.';
      button.textContent = off ? 'Include this browser' : 'Exclude this browser';
      button.hidden = false;
    } catch {
      status.textContent = 'Browser storage is blocked. FunApps will skip usage statistics.';
      button.hidden = true;
    }
  }
  button.addEventListener('click', () => update(true));
  update();
})();
