(function () {
  'use strict';

  const PREVIEW_NAMES = {
    service: 'your business',
    salon_clinic: 'your salon',
    restaurant: 'your restaurant',
    shop: 'your shop'
  };

  const els = {
    configurator: document.getElementById('configurator'),
    loadError: document.getElementById('load-error'),
    stepType: document.getElementById('step-type'),
    stepPages: document.getElementById('step-pages'),
    stepFeatures: document.getElementById('step-features'),
    stepLook: document.getElementById('step-look'),
    stepMonthly: document.getElementById('step-monthly'),
    phonePreview: document.getElementById('phone-preview'),
    phoneScreen: document.getElementById('phone-screen'),
    draftTag: document.getElementById('draft-tag'),
    totalsEmpty: document.getElementById('totals-empty'),
    totalsBody: document.getElementById('totals-body'),
    totalOneoff: document.getElementById('total-oneoff'),
    totalMonthly: document.getElementById('total-monthly'),
    totalDays: document.getElementById('total-days'),
    totalDate: document.getElementById('total-date'),
    vatNote: document.getElementById('vat-note'),
    termsNote: document.getElementById('terms-note'),
    bookBtn: document.getElementById('book-btn'),
    mobileBar: document.getElementById('mobile-bar'),
    mobileBarToggle: document.getElementById('mobile-bar-toggle'),
    mobileBarTotal: document.getElementById('mobile-bar-total'),
    mobileBarDays: document.getElementById('mobile-bar-days'),
    summaryPanel: document.getElementById('summary-panel'),
    sheetClose: document.getElementById('sheet-close')
  };

  const numFmt = new Intl.NumberFormat('en-KE');
  let prices = null;

  const state = {
    type: null,
    pages: [],
    features: [],
    look: 'style_1',
    monthly: []
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function formatMoney(amount) {
    const currency = (prices && prices.currency) || 'KES';
    return currency + ' ' + numFmt.format(amount);
  }

  function addMeta(item) {
    return '+ ' + formatMoney(item.price) + (item.days > 0 ? ' · +' + formatDays(item.days) : '');
  }

  function formatDays(days) {
    return days + ' ' + (days === 1 ? 'day' : 'days');
  }

  function addWorkingDays(startDate, workingDays) {
    const date = new Date(startDate.getTime());
    let remaining = Math.max(0, Math.round(workingDays));
    while (remaining > 0) {
      date.setDate(date.getDate() + 1);
      const day = date.getDay();
      if (day !== 0 && day !== 6) {
        remaining -= 1;
      }
    }
    return date;
  }

  function formatDeliveryDate(date) {
    const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
    const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    return weekdays[date.getDay()] + ' ' + date.getDate() + ' ' + months[date.getMonth()] + ' ' + date.getFullYear();
  }

  function createWhatsAppIcon() {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', 'M12 2a10 10 0 0 0-8.5 15.3L2 22l4.8-1.4A10 10 0 1 0 12 2zm5.2 14.1c-.2.6-1.3 1.1-1.8 1.2-.5.1-1.1.1-1.8-.1-.4-.1-1-.3-1.7-.6-3-1.3-4.9-4.3-5.1-4.5-.1-.2-1.2-1.6-1.2-3 0-1.4.7-2.1 1-2.4.2-.3.5-.4.8-.4h.6c.2 0 .4 0 .6.5.2.6.8 2 .9 2.1.1.2.1.3 0 .5-.1.2-.2.3-.3.5-.2.2-.3.3-.4.5-.2.2-.3.4-.1.7.2.3.8 1.4 1.8 2.2 1.2 1.1 2.2 1.4 2.5 1.6.3.1.5.1.7-.1.2-.2.8-1 1-1.3.2-.3.4-.3.7-.2.3.1 1.8.9 2.1 1 .3.2.5.2.6.4.1.2.1.9-.1 1.5z');
    svg.appendChild(path);
    return svg;
  }

  function renderTypes() {
    els.stepType.textContent = '';
    prices.types.forEach(function (item) {
      const label = el('label', 'card');
      const input = el('input', 'sr-input');
      input.type = 'radio';
      input.name = 'type';
      input.value = item.id;
      input.checked = state.type === item.id;
      input.addEventListener('change', function () {
        state.type = item.id;
        syncSelectedClasses();
        updateAll();
      });

      const top = el('div', 'card-top');
      top.appendChild(el('span', 'card-title', item.label));
      top.appendChild(el('span', 'card-meta', formatMoney(item.price) + ' · ' + formatDays(item.days)));

      const includes = el('p', 'card-includes', 'includes: ' + item.includes.join(', '));

      label.appendChild(input);
      label.appendChild(top);
      label.appendChild(includes);
      els.stepType.appendChild(label);
    });
  }

  function renderPages() {
    els.stepPages.textContent = '';

    ['home', 'contact'].forEach(function (fixedName) {
      const chip = el('span', 'chip fixed');
      chip.appendChild(el('span', null, fixedName));
      chip.appendChild(el('span', 'chip-meta', 'included'));
      els.stepPages.appendChild(chip);
    });

    prices.pages.forEach(function (item) {
      const label = el('label', 'chip');
      const input = el('input', 'sr-input');
      input.type = 'checkbox';
      input.name = 'pages';
      input.value = item.id;
      input.checked = state.pages.includes(item.id);
      input.addEventListener('change', function () {
        if (input.checked) {
          if (!state.pages.includes(item.id)) state.pages.push(item.id);
        } else {
          state.pages = state.pages.filter(function (id) { return id !== item.id; });
        }
        syncSelectedClasses();
        updateAll();
      });

      label.appendChild(input);
      label.appendChild(el('span', null, item.label));
      label.appendChild(el('span', 'chip-meta', addMeta(item)));
      els.stepPages.appendChild(label);
    });
  }

  function renderFeatures() {
    els.stepFeatures.textContent = '';
    prices.features.forEach(function (item) {
      const label = el('label', 'card');
      const input = el('input', 'sr-input');
      input.type = 'checkbox';
      input.name = 'features';
      input.value = item.id;
      input.checked = state.features.includes(item.id);
      input.addEventListener('change', function () {
        if (input.checked) {
          if (!state.features.includes(item.id)) state.features.push(item.id);
        } else {
          state.features = state.features.filter(function (id) { return id !== item.id; });
        }
        syncSelectedClasses();
        updateAll();
      });

      const top = el('div', 'card-top');
      top.appendChild(el('span', 'card-title', item.label));
      label.appendChild(input);
      label.appendChild(top);
      label.appendChild(el('span', 'card-meta', addMeta(item)));
      els.stepFeatures.appendChild(label);
    });
  }

  function renderLooks() {
    els.stepLook.textContent = '';
    prices.looks.forEach(function (item) {
      const label = el('label', 'look-card');
      const input = el('input', 'sr-input');
      input.type = 'radio';
      input.name = 'look';
      input.value = item.id;
      input.checked = state.look === item.id;
      input.addEventListener('change', function () {
        state.look = item.id;
        syncSelectedClasses();
        updateAll();
      });

      const swatch = el('div', 'swatch');
      swatch.setAttribute('data-look', item.id);
      if (item.id === 'custom') {
        swatch.textContent = 'custom';
      } else {
        swatch.appendChild(el('span', 'swatch-dot'));
        swatch.appendChild(el('span', 'swatch-dot'));
      }

      const metaText = item.price > 0
        ? addMeta(item)
        : 'included';

      label.appendChild(input);
      label.appendChild(swatch);
      label.appendChild(el('span', 'look-name', item.label));
      label.appendChild(el('span', 'look-meta', metaText));
      els.stepLook.appendChild(label);
    });
  }

  function renderMonthly() {
    els.stepMonthly.textContent = '';
    prices.monthly.forEach(function (item) {
      const label = el('label', 'card');
      const input = el('input', 'sr-input');
      input.type = 'checkbox';
      input.name = 'monthly';
      input.value = item.id;
      input.checked = state.monthly.includes(item.id);
      input.addEventListener('change', function () {
        if (input.checked) {
          if (!state.monthly.includes(item.id)) state.monthly.push(item.id);
        } else {
          state.monthly = state.monthly.filter(function (id) { return id !== item.id; });
        }
        syncSelectedClasses();
        updateAll();
      });

      const top = el('div', 'card-top');
      top.appendChild(el('span', 'card-title', item.label));
      top.appendChild(el('span', 'card-meta', '+ ' + formatMoney(item.price) + ' / mo'));

      label.appendChild(input);
      label.appendChild(top);
      els.stepMonthly.appendChild(label);
    });
  }

  function syncSelectedClasses() {
    document.querySelectorAll('.card, .chip:not(.fixed), .look-card').forEach(function (node) {
      const input = node.querySelector('input');
      if (input) {
        node.classList.toggle('selected', input.checked);
      }
    });
  }

  function computeTotals() {
    if (!state.type) {
      return null;
    }

    const typeObj = prices.types.find(function (t) { return t.id === state.type; });
    const lookObj = prices.looks.find(function (l) { return l.id === state.look; }) || { price: 0, days: 0 };

    let oneOff = typeObj.price + lookObj.price;
    let days = typeObj.days + lookObj.days;

    state.pages.forEach(function (pid) {
      const p = prices.pages.find(function (x) { return x.id === pid; });
      if (p) {
        oneOff += p.price;
        days += p.days;
      }
    });

    state.features.forEach(function (fid) {
      const f = prices.features.find(function (x) { return x.id === fid; });
      if (f) {
        oneOff += f.price;
        days += f.days;
      }
    });

    let monthly = 0;
    state.monthly.forEach(function (mid) {
      const m = prices.monthly.find(function (x) { return x.id === mid; });
      if (m) {
        monthly += m.price;
      }
    });

    return { oneOff: oneOff, days: days, monthly: monthly };
  }

  function updateTotals(totals) {
    if (!totals) {
      els.totalsEmpty.hidden = false;
      els.totalsBody.hidden = true;
      els.mobileBarTotal.textContent = 'pick a type to start';
      els.mobileBarDays.textContent = '';
      return;
    }

    els.totalsEmpty.hidden = true;
    els.totalsBody.hidden = false;

    const oneOffText = formatMoney(totals.oneOff);
    const monthlyText = formatMoney(totals.monthly);
    const daysText = formatDays(totals.days);
    const dateText = formatDeliveryDate(addWorkingDays(new Date(), totals.days));

    els.totalOneoff.textContent = oneOffText;
    els.totalMonthly.textContent = monthlyText;
    els.totalDays.textContent = daysText;
    els.totalDate.textContent = dateText;

    els.mobileBarTotal.textContent = oneOffText;
    els.mobileBarDays.textContent = daysText + ' · ' + dateText;
  }

  function updatePreview() {
    els.phonePreview.setAttribute('data-look', state.look);
    els.phoneScreen.textContent = '';

    if (state.look === 'custom') {
      els.phoneScreen.appendChild(el('p', 'pv-custom-msg', 'designed with you'));
      return;
    }

    const header = el('div', 'pv-header');
    const brandName = (state.type && PREVIEW_NAMES[state.type]) || 'your website';
    header.appendChild(el('span', 'pv-brand', brandName));

    if (state.features.includes('swahili')) {
      header.appendChild(el('span', 'pv-lang', 'en / sw'));
    }
    els.phoneScreen.appendChild(header);

    const chosenPageLabels = ['home'];
    state.pages.forEach(function (pid) {
      const p = prices.pages.find(function (x) { return x.id === pid; });
      if (p) {
        chosenPageLabels.push(p.label.split(' ')[0]);
      }
    });
    chosenPageLabels.push('contact');

    const nav = el('div', 'pv-nav');
    chosenPageLabels.forEach(function (name) {
      nav.appendChild(el('span', 'pv-nav-item', name));
    });
    els.phoneScreen.appendChild(nav);

    const hasBooking = state.features.includes('booking');
    const hasPayments = state.features.includes('payments');
    if (hasBooking || hasPayments) {
      const actions = el('div', 'pv-actions');
      if (hasBooking) {
        actions.appendChild(el('span', 'pv-pill', 'book'));
      }
      if (hasPayments) {
        actions.appendChild(el('span', 'pv-pill outline', 'pay with m-pesa'));
      }
      els.phoneScreen.appendChild(actions);
    }

    const sections = el('div', 'pv-sections');
    chosenPageLabels.forEach(function (name) {
      const sec = el('div', 'pv-sec');
      sec.appendChild(el('span', null, name));
      sec.appendChild(el('span', 'pv-sec-line'));
      sections.appendChild(sec);
    });
    els.phoneScreen.appendChild(sections);

    if (state.features.includes('whatsapp')) {
      const wa = el('div', 'pv-wa');
      wa.setAttribute('aria-label', 'whatsapp chat');
      wa.appendChild(createWhatsAppIcon());
      els.phoneScreen.appendChild(wa);
    }
  }

  function updateAll() {
    const totals = computeTotals();
    updateTotals(totals);
    updatePreview();
  }

  function setSheetOpen(isOpen) {
    els.summaryPanel.classList.toggle('open', isOpen);
    els.mobileBarToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
  }

  function bindEvents() {
    els.mobileBarToggle.addEventListener('click', function () {
      const isOpen = els.summaryPanel.classList.contains('open');
      setSheetOpen(!isOpen);
    });

    els.sheetClose.addEventListener('click', function () {
      setSheetOpen(false);
    });

    els.bookBtn.addEventListener('click', function () {
      const totals = computeTotals();
      if (!totals) return;
      const brief = {
        v: 1,
        type: state.type,
        pages: state.pages.slice(),
        features: state.features.slice(),
        look: state.look,
        monthly: state.monthly.slice(),
        total_kes: totals.oneOff,
        monthly_kes: totals.monthly,
        days: totals.days
      };
      try {
        sessionStorage.setItem('mzuka.brief', JSON.stringify(brief));
      } catch (e) {
        // ignore storage errors in restricted contexts
      }
      window.location.href = '/Mzuka/#book';
    });
  }

  function init(data) {
    prices = data;

    if (prices.looks && prices.looks.length) {
      const defaultLook = prices.looks.find(function (l) { return l.id === 'style_1'; }) || prices.looks[0];
      state.look = defaultLook.id;
    }

    if (prices.monthly) {
      const upkeep = prices.monthly.find(function (m) { return m.id === 'upkeep'; });
      if (upkeep) {
        state.monthly = ['upkeep'];
      }
    }

    els.draftTag.hidden = prices.status !== 'draft';
    els.vatNote.textContent = (prices.vat_note || '').toLowerCase();
    els.termsNote.textContent = prices.terms || '';

    renderTypes();
    renderPages();
    renderFeatures();
    renderLooks();
    renderMonthly();
    syncSelectedClasses();
    bindEvents();
    updateAll();

    els.configurator.hidden = false;
    els.mobileBar.hidden = false;
  }

  fetch('/build/prices.json')
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(init)
    .catch(function () {
      els.configurator.hidden = true;
      els.mobileBar.hidden = true;
      els.loadError.hidden = false;
    });
})();
