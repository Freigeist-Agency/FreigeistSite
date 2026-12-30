// Booking card: date and time, business size, position, contact details, done.
// Visitors need no account. Calls go to a Google Apps Script running as the team
// account (see ../mzuka-booking/SETUP.md). Paste its web app address here.
const BOOKING_URL = '';

{
  // Keep these rules the same as in Code.gs, which checks every booking again.
  const RULES = { days: [1, 2, 3, 4, 5], from: 9, to: 17, minutes: 30, noticeHours: 3, aheadDays: 28 };
  const SIZES = ['below KES 500,000', 'KES 500,000 – 1,000,000', 'above KES 1,000,000'];
  const ROLES = ['owner / founder', 'managing director / CEO', 'head of marketing', 'head of sales', 'marketing or sales team', 'other'];
  const HOUR = 36e5, DAY = 864e5, EAT = 3 * HOUR; // Kenya is UTC+3 all year
  const INVITE_RE = /^[A-Za-z0-9_-]{16,32}$/;
  const UTM_RE = /^[a-z0-9._-]{1,60}$/;
  const BRIEF_TYPES = Object.freeze({ service: 'service business', salon_clinic: 'salon or clinic', restaurant: 'restaurant', shop: 'shop' });
  const BRIEF_PAGES = new Set(['services', 'gallery', 'about', 'blog']);
  const BRIEF_FEATURES = new Set(['booking', 'payments', 'whatsapp', 'swahili', 'maps', 'logo']);
  const BRIEF_LOOKS = new Set(['style_1', 'style_2', 'style_3', 'style_4', 'custom']);
  const BRIEF_MONTHLY = new Set(['upkeep', 'crm']);

  // Kenyan public holidays. Fixed days and Easter are worked out; a holiday on a Sunday
  // moves to the next working day. Idd-ul-Fitr follows the moon: these are estimates, so
  // check them when the government announces the date. Keep the same in booking.js and Code.gs.
  const IDD = ['2027-03-09', '2027-03-10', '2028-02-27'];
  const holidayCache = {};
  function holidays(y) {
    if (holidayCache[y]) return holidayCache[y];
    const day = (m, d) => new Date(Date.UTC(y, m - 1, d));
    const iso = d => d.toISOString().slice(0, 10);
    // Easter Sunday (Gregorian)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
    const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
    const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114;
    const month = Math.floor(n / 31), date = (n % 31) + 1;
    const list = [day(1, 1), day(month, date - 2), day(month, date + 1), day(5, 1), day(6, 1), day(10, 10), day(10, 20), day(12, 12), day(12, 25), day(12, 26)]
      .map(iso).concat(IDD.filter(d => d.startsWith(String(y))));
    list.slice().forEach(k => {
      const d = new Date(k + 'T00:00:00Z');
      if (d.getUTCDay() !== 0) return;
      do d.setUTCDate(d.getUTCDate() + 1); while (list.includes(iso(d)));
      list.push(iso(d));
    });
    return (holidayCache[y] = list);
  }

  const root = document.querySelector('.booking');
  const $ = s => root.querySelector(s);
  const steps = [...root.querySelectorAll('[data-step]')];
  const form = $('form'), status = $('.status'), submit = form.querySelector('[type=submit]');
  const greetingEl = $('.greeting'), briefEl = $('.brief-summary');
  const nameInput = form.elements.name, companyInput = form.elements.company;
  const emailInput = form.elements.email, phoneInput = form.elements.phone;
  const phonePattern = phoneInput.getAttribute('pattern');
  const DONE = 5;
  const pick = { slot: 0, size: '', role: '' };
  let busy = [], step = 0, month, day = '', sending = false;
  let inviteReady = false, skipSteps = false;

  const pageUrl = new URL(location.href);
  const rawInvite = pageUrl.searchParams.get('b');
  const inviteCode = rawInvite && INVITE_RE.test(rawInvite) ? rawInvite : '';
  if (inviteCode) {
    pageUrl.searchParams.delete('b');
    history.replaceState(history.state, '', pageUrl.pathname + pageUrl.search + pageUrl.hash);
  }

  const readUtm = () => {
    try {
      const raw = JSON.parse(sessionStorage.getItem('mzuka.utm') || 'null');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
      const out = {};
      for (const k of ['utm_source', 'utm_medium', 'utm_campaign']) {
        if (typeof raw[k] === 'string' && UTM_RE.test(raw[k])) out[k] = raw[k];
      }
      return Object.keys(out).length ? out : null;
    } catch {
      return null;
    }
  };

  const readBrief = () => {
    try {
      const raw = JSON.parse(sessionStorage.getItem('mzuka.brief') || 'null');
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
      if (raw.v !== 1) return null;
      if (typeof raw.type !== 'string' || !Object.hasOwn(BRIEF_TYPES, raw.type)) return null;
      if (typeof raw.look !== 'string' || !BRIEF_LOOKS.has(raw.look)) return null;
      const listOk = (arr, set) =>
        Array.isArray(arr) && arr.length <= 20 && arr.every(v => typeof v === 'string' && set.has(v));
      if (!listOk(raw.pages, BRIEF_PAGES)) return null;
      if (!listOk(raw.features, BRIEF_FEATURES)) return null;
      if (!listOk(raw.monthly, BRIEF_MONTHLY)) return null;
      const intOk = n => Number.isInteger(n) && n >= 0 && n < 10_000_000;
      if (!intOk(raw.total_kes) || !intOk(raw.monthly_kes) || !intOk(raw.days)) return null;
      return {
        v: 1,
        type: raw.type,
        pages: [...new Set(raw.pages)],
        features: [...new Set(raw.features)],
        look: raw.look,
        monthly: [...new Set(raw.monthly)],
        total_kes: raw.total_kes,
        monthly_kes: raw.monthly_kes,
        days: raw.days,
      };
    } catch {
      return null;
    }
  };

  const initBrief = readBrief();
  if (initBrief && briefEl) {
    briefEl.textContent = `your build: ${BRIEF_TYPES[initBrief.type]}, ${initBrief.pages.length + 2} pages, KES ${initBrief.total_kes.toLocaleString('en-US')}`;
    briefEl.hidden = false;
  }

  // Temporarily relax browser type/pattern constraints on masked placeholders so submit works,
  // and restore strict validation as soon as the visitor edits the field.
  const setMasked = (input, maskedValue) => {
    if (!maskedValue) return;
    input.value = maskedValue;
    input.dataset.masked = '1';
    if (input === emailInput) input.type = 'text';
    if (input === phoneInput) phoneInput.removeAttribute('pattern');
  };
  const clearMasked = input => {
    if (!input.dataset.masked) return;
    delete input.dataset.masked;
    if (input === emailInput) input.type = 'email';
    if (input === phoneInput && phonePattern) phoneInput.setAttribute('pattern', phonePattern);
  };
  emailInput.addEventListener('input', () => clearMasked(emailInput));
  phoneInput.addEventListener('input', () => clearMasked(phoneInput));

  const pad = n => String(n).padStart(2, '0');
  const kenya = t => new Date(t + EAT);                 // read with getUTC*
  const key = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const clock = t => { const d = kenya(t); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`; };
  const long = t => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Nairobi' }).format(t);

  const slots = k => {
    const start = Date.parse(k + 'T00:00:00+03:00');
    if (!RULES.days.includes(kenya(start).getUTCDay()) || holidays(Number(k.slice(0, 4))).includes(k)) return [];
    const out = [], len = RULES.minutes * 6e4;
    for (let t = start + RULES.from * HOUR; t + len <= start + RULES.to * HOUR; t += len) {
      if (t < Date.now() + RULES.noticeHours * HOUR || t > Date.now() + RULES.aheadDays * DAY) continue;
      if (!busy.some(([a, b]) => t < b && t + len > a)) out.push(t);
    }
    return out;
  };

  const button = (label, cls, onClick) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = cls; b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  };

  const show = n => {
    step = n;
    steps.forEach((s, i) => { s.hidden = i !== n; });
    $('.progress').classList.toggle('gone', n === DONE);
    [...$('.progress').children].forEach((dot, i) => dot.classList.toggle('on', i <= n));
    $('.back').hidden = n === 0 || n === DONE;
    if (greetingEl) greetingEl.hidden = !inviteReady || n === DONE;
    status.textContent = '';
    const chosen = $('.chosen');
    chosen.textContent = '';
    if (n === 1) {
      chosen.textContent = noon(day);
    } else if (n > 1 && n < DONE) {
      const slotText = `${long(pick.slot)}, ${clock(pick.slot)} EAT`;
      if (n === 4 && skipSteps && pick.size && pick.role) {
        chosen.append(
          `${slotText} · ${pick.size} · ${pick.role} `,
          button('change', 'change', () => { skipSteps = false; go(2); })
        );
      } else {
        chosen.textContent = slotText;
      }
    }
  };
  const go = n => { show(n); steps[n].querySelector('.q')?.focus({ preventScroll: true }); };
  const noon = k => long(Date.parse(k + 'T12:00:00+03:00'));

  const drawTimes = () => {
    const times = $('.times');
    times.textContent = '';
    if (day) slots(day).forEach(t => times.append(button(clock(t), 'slot', () => { pick.slot = t; go(skipSteps ? 4 : 2); })));
  };

  const drawMonth = () => {
    const y = month.getUTCFullYear(), m = month.getUTCMonth();
    $('.month span').textContent = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(month);
    const first = kenya(Date.now()), last = kenya(Date.now() + RULES.aheadDays * DAY);
    $('[data-month="-1"]').disabled = y * 12 + m <= first.getUTCFullYear() * 12 + first.getUTCMonth();
    $('[data-month="1"]').disabled = y * 12 + m >= last.getUTCFullYear() * 12 + last.getUTCMonth();
    const list = $('.days');
    list.textContent = '';
    for (let i = 0; i < (month.getUTCDay() + 6) % 7; i++) list.append(document.createElement('li'));
    for (let d = 1; d <= new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); d++) {
      const k = `${y}-${pad(m + 1)}-${pad(d)}`, li = document.createElement('li');
      const b = button(d, 'day', () => { day = k; drawMonth(); go(1); });
      b.disabled = !slots(k).length;
      b.setAttribute('aria-pressed', k === day);
      b.setAttribute('aria-label', noon(k));
      li.append(b);
      list.append(li);
    }
    drawTimes();
  };

  const options = (list, items, name, next) => items.forEach(label =>
    list.append(button(label, 'option', () => { pick[name] = label; go(next); })));
  options($('.sizes'), SIZES, 'size', 3);
  options($('.roles'), ROLES, 'role', 4);

  // times already taken in the team calendar
  const loadBusy = async () => {
    if (!BOOKING_URL) return;
    const res = await fetch(BOOKING_URL, { signal: AbortSignal.timeout(20000) });
    const data = await res.json();
    if (!data.ok) throw new Error('busy');
    busy = data.busy.map(([a, b]) => [Date.parse(a), Date.parse(b)]);
  };
  const refresh = () => {
    $('.days').setAttribute('aria-busy', 'true');
    return loadBusy().then(() => { $('.offline').hidden = true; }, () => { $('.offline').hidden = false; })
      .finally(() => { $('.days').removeAttribute('aria-busy'); drawMonth(); });
  };

  const loadInvite = async () => {
    if (!BOOKING_URL || !inviteCode) return;
    try {
      const url = new URL(BOOKING_URL, location.href);
      url.searchParams.set('invite', inviteCode);
      const res = await fetch(url.toString(), { signal: AbortSignal.timeout(20000) });
      const data = await res.json();
      if (!data || data.ok !== true || !data.invite || typeof data.invite !== 'object' || Array.isArray(data.invite)) return;
      const inv = data.invite;
      const strOk = (v, required = false) =>
        typeof v === 'string' && v.length <= 80 && (!required || v.trim().length > 0);
      if (!strOk(inv.first_name, true) || !strOk(inv.company) || !strOk(inv.email_masked) || !strOk(inv.phone_masked)) return;
      if (!SIZES.includes(inv.size) || !ROLES.includes(inv.role)) return;

      const firstName = inv.first_name.trim();
      inviteReady = true;
      skipSteps = true;
      pick.size = inv.size;
      pick.role = inv.role;
      if (!nameInput.value) nameInput.value = firstName;
      if (!companyInput.value && inv.company.trim()) companyInput.value = inv.company.trim();
      if (!emailInput.value && inv.email_masked.trim()) setMasked(emailInput, inv.email_masked.trim());
      if (!phoneInput.value && inv.phone_masked.trim()) setMasked(phoneInput, inv.phone_masked.trim());
      if (greetingEl) {
        greetingEl.textContent = `hi ${firstName}, we have filled in your details. just pick a time.`;
        greetingEl.hidden = step === DONE;
      }
      if (step === 4) show(4);
    } catch {
      // ignore failed or expired invites; card works normally
    }
  };

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    if (!BOOKING_URL) { status.textContent = 'preview only: the calendar is not connected yet, so nothing was booked.'; return; }
    sending = true; submit.disabled = true; status.textContent = 'booking your call…';
    const body = { ...Object.fromEntries(new FormData(form)), start: new Date(pick.slot).toISOString(), size: pick.size, role: pick.role };
    if (inviteReady) {
      body.invite = inviteCode;
      if (emailInput.dataset.masked === '1') body.email = '';
      if (phoneInput.dataset.masked === '1') body.phone = '';
    }
    const utm = readUtm();
    if (utm) body.utm = utm;
    const brief = readBrief();
    if (brief) body.brief = brief;
    try {
      // sent as plain text on purpose: Apps Script cannot answer a browser "preflight"
      const res = await fetch(BOOKING_URL, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
      const data = await res.json();
      if (data.ok) {
        $('.when').textContent = `${long(pick.slot)} at ${clock(pick.slot)} EAT (East African Time)`;
        $('.mail').textContent = body.email || emailInput.value;
        busy.push([pick.slot, pick.slot + RULES.minutes * 6e4]);
        clearMasked(emailInput);
        clearMasked(phoneInput);
        inviteReady = false;
        skipSteps = false;
        form.reset(); go(DONE);
      } else if (data.error === 'taken') {
        pick.slot = 0; go(1); await refresh(); status.textContent = 'that time was just taken. please pick another one.';
      } else {
        status.textContent = data.error === 'limit' ? 'too many booking requests. please try again later.' : 'we could not book that. please check your details and try again.';
      }
    } catch {
      // the answer got lost: the call may or may not be in the calendar
      status.textContent = 'we did not get a confirmation. if no invite arrives by email in a few minutes, please try again.';
    } finally {
      sending = false; submit.disabled = false;
    }
  });

  root.querySelectorAll('[data-month]').forEach(b => b.addEventListener('click', () => {
    month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + Number(b.dataset.month), 1));
    drawMonth();
  }));
  $('.back').addEventListener('click', () => go(step === 4 && skipSteps ? 1 : step - 1));
  $('.again').addEventListener('click', () => { pick.slot = 0; day = ''; go(0); drawMonth(); });

  // open on the first month that still has a free day
  const now = kenya(Date.now());
  month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  for (let t = Date.now(); t < Date.now() + RULES.aheadDays * DAY; t += DAY) {
    if (slots(key(kenya(t))).length) { month = new Date(Date.UTC(kenya(t).getUTCFullYear(), kenya(t).getUTCMonth(), 1)); break; }
  }
  show(0);
  drawMonth();
  loadInvite();
  // ask the calendar only when the visitor gets near the card
  new IntersectionObserver((seen, watch) => {
    if (seen[0].isIntersecting) { watch.disconnect(); refresh(); }
  }, { rootMargin: '600px' }).observe(root);
}
