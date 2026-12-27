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
  const DONE = 5;
  const pick = { slot: 0, size: '', role: '' };
  let busy = [], step = 0, month, day = '', sending = false;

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
    status.textContent = '';
    $('.chosen').textContent = n === 1 ? noon(day) : n > 1 && n < DONE ? `${long(pick.slot)}, ${clock(pick.slot)} EAT` : '';
  };
  const go = n => { show(n); steps[n].querySelector('.q')?.focus({ preventScroll: true }); };
  const noon = k => long(Date.parse(k + 'T12:00:00+03:00'));

  const drawTimes = () => {
    const times = $('.times');
    times.textContent = '';
    if (day) slots(day).forEach(t => times.append(button(clock(t), 'slot', () => { pick.slot = t; go(2); })));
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

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (sending) return;
    if (!BOOKING_URL) { status.textContent = 'preview only: the calendar is not connected yet, so nothing was booked.'; return; }
    sending = true; submit.disabled = true; status.textContent = 'booking your call…';
    const body = { ...Object.fromEntries(new FormData(form)), start: new Date(pick.slot).toISOString(), size: pick.size, role: pick.role };
    try {
      // sent as plain text on purpose: Apps Script cannot answer a browser "preflight"
      const res = await fetch(BOOKING_URL, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
      const data = await res.json();
      if (data.ok) {
        $('.when').textContent = `${long(pick.slot)} at ${clock(pick.slot)} EAT (East African Time)`;
        $('.mail').textContent = body.email;
        busy.push([pick.slot, pick.slot + RULES.minutes * 6e4]);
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
  $('.back').addEventListener('click', () => go(step - 1));
  $('.again').addEventListener('click', () => { pick.slot = 0; day = ''; go(0); drawMonth(); });

  // open on the first month that still has a free day
  const now = kenya(Date.now());
  month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  for (let t = Date.now(); t < Date.now() + RULES.aheadDays * DAY; t += DAY) {
    if (slots(key(kenya(t))).length) { month = new Date(Date.UTC(kenya(t).getUTCFullYear(), kenya(t).getUTCMonth(), 1)); break; }
  }
  show(0);
  drawMonth();
  // ask the calendar only when the visitor gets near the card
  new IntersectionObserver((seen, watch) => {
    if (seen[0].isIntersecting) { watch.disconnect(); refresh(); }
  }, { rootMargin: '600px' }).observe(root);
}
