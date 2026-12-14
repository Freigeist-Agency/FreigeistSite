// The cookie notice (2026-12-14): the live site's own Cookiebot notice and settings, on every v2 page.
// - It loads only on freigeist.agency: Cookiebot shows itself only on the addresses registered in its account, so
//   on staging and on a laptop there is no notice.
// - "cookie settings." in the footer opens it again. Where Cookiebot is not running the link leads to the privacy policy.
// - Cookiebot runs in manual mode, as on the live site: any statistics or marketing script added to v2 must be written
//   <script type="text/plain" data-cookieconsent="statistics"> (or "marketing"), so it waits for the visitor's yes.
(() => {
  'use strict';
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('[data-cookie-settings]');
    if (!a || !window.Cookiebot || !window.Cookiebot.renew) return;
    e.preventDefault();
    window.Cookiebot.renew();
    // Cookiebot stays silent on an address that is not in its account (2026-12-14: www.freigeist.agency was not):
    // no notice after two seconds, so the link leads to the privacy policy after all
    setTimeout(() => { if (!document.getElementById('CybotCookiebotDialog')) location.href = a.href; }, 2000);
  });
  if (!/(^|\.)freigeist\.agency$/.test(location.hostname)) return;
  // Cookiebot's floating button stays hidden, as on the live site: the footer link does its job
  const st = document.createElement('style');
  st.textContent = '#CookiebotWidget{display:none!important}';
  document.head.appendChild(st);
  const s = document.createElement('script');
  s.id = 'Cookiebot';
  s.src = 'https://consent.cookiebot.com/uc.js';
  s.async = true;
  s.setAttribute('data-cbid', 'e90faa5d-9469-45ae-bdad-bf6c1defc569');   // (public: it is in the live site's pages)
  document.head.appendChild(s);
})();
