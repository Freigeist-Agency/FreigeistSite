// Hero copy overrides per campaign (?utm_campaign=<id>), and session UTM tracking.
// Runs synchronously right after the hero section so main.js splits the final words.
(() => {
  'use strict';

  const CAMPAIGN_RE = /^[a-z0-9-]{1,40}$/;
  const UTM_RE = /^[a-z0-9._-]{1,60}$/;
  const UTM_KEY = 'mzuka.utm';
  const UTM_FIELDS = ['utm_source', 'utm_medium', 'utm_campaign'];

  const CAMPAIGNS = Object.freeze({
    // draft wording, waiting for Joel's approval
    clinics: Object.freeze({
      lead: 'fill your clinic with patients',
      claim: 'who are ready to book',
      sub: 'meta ads, a booking page and a CRM that follows up every enquiry for you, so your chairs stay full.',
    }),
    // draft wording, waiting for Joel's approval
    crm: Object.freeze({
      lead: 'stop losing leads between',
      claim: 'whatsapp, excel and your sales team',
      sub: 'we set up a CRM your team will actually use, so every enquiry gets a reply and every sale is tracked.',
    }),
    // draft wording, waiting for Joel's approval
    'meta-ads': Object.freeze({
      lead: 'turn your meta ad spend into',
      claim: 'leads you can count',
      sub: 'we run your facebook and instagram ads and show you the cost of every lead, every week.',
    }),
  });

  const params = new URLSearchParams(location.search);

  const campaign = (params.get('utm_campaign') || '').toLowerCase();
  if (CAMPAIGN_RE.test(campaign) && Object.hasOwn(CAMPAIGNS, campaign)) {
    const entry = CAMPAIGNS[campaign];
    const h1 = document.querySelector('.hero h1');
    const sub = document.querySelector('.hero-row p');
    if (h1) {
      const claim = document.createElement('span');
      claim.className = 'claim';
      const bold = document.createElement('b');
      bold.textContent = entry.claim;
      claim.append(bold, '.');
      h1.textContent = '';
      h1.append(entry.lead + ' ', claim);
    }
    if (sub) sub.textContent = entry.sub;
  }

  // Keep valid UTM values across page views without letting empty ones clear them.
  try {
    const stored = {};
    const prev = JSON.parse(sessionStorage.getItem(UTM_KEY) || 'null');
    if (prev && typeof prev === 'object' && !Array.isArray(prev)) {
      for (const k of UTM_FIELDS) {
        if (typeof prev[k] === 'string') {
          const v = prev[k].toLowerCase();
          if (UTM_RE.test(v)) stored[k] = v;
        }
      }
    }
    let changed = false;
    for (const k of UTM_FIELDS) {
      const raw = params.get(k);
      if (raw === null) continue;
      const v = raw.toLowerCase();
      if (UTM_RE.test(v) && stored[k] !== v) {
        stored[k] = v;
        changed = true;
      }
    }
    if (changed && Object.keys(stored).length) {
      sessionStorage.setItem(UTM_KEY, JSON.stringify(stored));
    }
  } catch {
    // storage disabled or blocked
  }
})();
