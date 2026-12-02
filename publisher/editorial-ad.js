(() => {
  'use strict';
  const ad = document.getElementById('editorial-ad');
  const choices = document.getElementById('change-ad-consent');
  const cmp = window.googlefc = window.googlefc || {};
  cmp.callbackQueue = cmp.callbackQueue || [];

  function removeUnit() {
    ad.hidden = true;
    ad.querySelector('ins')?.remove();
  }

  cmp.callbackQueue.push({CONSENT_API_READY() {
    if (typeof cmp.showRevocationMessage !== 'function') return;
    choices.hidden = false;
    choices.onclick = () => {
      removeUnit();
      cmp.showRevocationMessage();
    };
  }});

  cmp.callbackQueue.push({CONSENT_MODE_DATA_READY() {
    const statuses = cmp.ConsentModePurposeStatusEnum;
    const granted = statuses?.CONSENT_MODE_PURPOSE_STATUS_GRANTED ?? statuses?.GRANTED;
    const status = cmp.getGoogleConsentModeValues?.();
    const allowed = typeof granted === 'number' && status &&
      status.adStoragePurposeConsentStatus === granted &&
      status.adUserDataPurposeConsentStatus === granted &&
      status.adPersonalizationPurposeConsentStatus === granted;
    if (!allowed) {
      removeUnit();
      return;
    }
    if (!ad.hidden) return;
    ad.append(ad.querySelector('template').content.cloneNode(true));
    ad.hidden = false;
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  }});
})();
