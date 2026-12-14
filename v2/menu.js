/* The menu (Figma 1:3), added 2026-11-20.
   - The "menu." button opens it: the black panel comes down from the top and pushes the whole
     page down by its height (CSS: html.menu-open moves .menu and .stage together). "exit.",
     Escape, or the button again closes it.
   - While it is open the page does not scroll; scrolling (wheel, touch swipe, arrow keys)
     moves the row of page previews instead, in an endless loop. The preview in the middle is
     the big one (360 x 211), the others 175 x 103, 10 apart (Figma spacing); the name under
     the middle shows which page it is.
   - Clicking a side preview brings it to the middle; clicking the middle one closes the menu
     and scrolls to that part of the page (until the separate pages exist).
   - Each preview is a short silent clip of its section of this page (2026-11-23, recorded from
     the page itself: videos/menu-<name>.mp4). They load only when the menu first opens and play
     only while it is open and the card is on screen; with reduced motion they stay still.
   2026-11-30: the previews became the pages' names (Figma 1:3 as updated; see layout() below).
   Measured on open and on resize only; the animation loop runs only while the row moves. */
(function () {
  'use strict';
  const html = document.documentElement;
  const btn = document.querySelector('.menu-btn');
  const menu = document.getElementById('site-menu');
  if (!btn || !menu) return;
  const exit = menu.querySelector('.m-exit');
  const slider = menu.querySelector('.m-slider');
  const nameEl = menu.querySelector('.m-name');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // the site's parts: name, the home page frame it jumps to (or, for a page of its own, null), its
  // preview clip, and its own page if it has one (2026-11-27: services has its own page). Addresses
  // are worked out from this script's own place (/v2/menu.js), so the menu works on every v2 page.
  // 2026-11-30: only the pages themselves (the home page's parts are no longer listed)
  const PAGES = [
    ['home', null, 'home', './'], ['portfolio', null, 'work', 'portfolio/'],
    ['about', null, 'about', 'about/'], ['services', null, 'services', 'services/'],
    ['ideas', null, 'blog', 'blog/'],   // (2026-12-03: the blog collection page; 2026-12-14: "work" reads "portfolio", "blog" reads "ideas"; the third entry is the page's data-page)
  ];
  const BASE = new URL('./', document.currentScript ? document.currentScript.src : location.href);   // /v2/
  const clip = (name) => new URL('../videos/menu-' + name, BASE).href;
  const thisPage = document.body.dataset.page || 'home';

  // 2026-11-30, the new menu (Figma 1:3 as updated): no previews; the pages' names in a row over the blurred
  // Sunbeam wordmark. The one in the middle is big (128), the others 48, their baselines on one line (340 of the
  // 461 panel); the first neighbours' middles 375 from the middle, the next 643 (Figma: 379.5 / 370.5 and
  // 652.5 / 633.5). Names flip colour over the wordmark. In frame units x --u; heights as shares of the panel.
  const BIG = 128, SMALL = 48, NEAR = 375, FAR = 643, BASE_Y = 340;
  let u = 1, W = 0, H = 461, cards = [];
  const startAt = Math.max(0, PAGES.findIndex((p) => p[2] === thisPage));
  let offset = startAt, target = startAt, raf = 0, idle = 0;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;width:calc(1000 * var(--u));height:0';
  document.body.appendChild(probe);
  // the blurred wordmark and the two black fades over it (decoration, Figma 253:157 / 253:174 / 253:177), under the names
  if (!menu.querySelector('.m-mark')) {
    const mark = document.createElement('img');
    mark.className = 'm-mark'; mark.alt = ''; mark.setAttribute('aria-hidden', 'true');
    mark.src = new URL('img/menu-wordmark.svg', BASE).href;
    const f1 = document.createElement('div'), f2 = document.createElement('div');
    f1.className = 'm-fade m-fade-top'; f2.className = 'm-fade m-fade-bottom';
    [f1, f2].forEach((f) => f.setAttribute('aria-hidden', 'true'));
    menu.insertBefore(f2, menu.firstChild); menu.insertBefore(f1, menu.firstChild); menu.insertBefore(mark, menu.firstChild);
  }
  const SPAN = 2.6;                                       // slots from the middle that can still show

  // enough names for the row plus spares on each side, a whole number of page lists
  function layout() {
    u = probe.offsetWidth / 1000;
    W = menu.clientWidth;
    H = menu.clientHeight;
    const n = Math.max(2, Math.ceil((2 * SPAN + 3) / PAGES.length)) * PAGES.length;
    if (n !== cards.length) {
      slider.textContent = '';
      cards = [];
      for (let i = 0; i < n; i++) {
        const c = document.createElement('button');
        c.type = 'button';
        c.className = 'm-item';
        c.textContent = PAGES[i % PAGES.length][0] + '.';
        c.addEventListener('click', () => clickCard(i));
        slider.appendChild(c);
        cards.push(c);
      }
    }
    render();
  }

  // a name's place in slots from the middle, wrapped so the row has no ends
  const slotOf = (i) => {
    const n = cards.length;
    return ((((i - offset) % n) + n + n / 2) % n) - n / 2;
  };
  function render() {
    const cx = W / 2, by = (BASE_Y / 461) * H;
    cards.forEach((c, i) => {
      const p = slotOf(i), a = Math.abs(p);
      if (a > SPAN) { if (c.__vis !== 0) { c.style.visibility = 'hidden'; c.__vis = 0; } return; }
      if (c.__vis !== 1) { c.style.visibility = ''; c.__vis = 1; }
      const f = Math.max(0, 1 - a);                     // 1 in the middle, 0 one slot away
      const off = a <= 1 ? NEAR * a : NEAR + (FAR - NEAR) * (a - 1);
      const x = cx + Math.sign(p) * off * u;
      const s = (SMALL + (BIG - SMALL) * f) / BIG;
      // each name is set at the big size with line-height 1 (its baseline 0.8465 em under its top) and scaled
      // round its own baseline in the middle
      c.style.transform = 'translate(' + x.toFixed(1) + 'px,' + (by - 0.8465 * BIG * u).toFixed(1) + 'px) translateX(-50%) scale(' + s.toFixed(4) + ')';
      c.tabIndex = a < 0.5 ? 0 : -1;
      c.setAttribute('aria-current', a < 0.5 && PAGES[i % PAGES.length][2] === thisPage ? 'page' : 'false');
    });
    const mid = ((Math.round(offset) % PAGES.length) + PAGES.length) % PAGES.length;
    if (nameEl && nameEl.textContent !== PAGES[mid][0]) nameEl.textContent = PAGES[mid][0];   // (read out; not drawn)
  }
  const playVisible = () => {};                           // (no clips any more)

  // the loop: eases the row towards its target, stops itself when it gets there
  function tick() {
    const d = target - offset;
    offset = Math.abs(d) < 0.0005 || reduced ? target : offset + d * 0.12;
    render();
    raf = offset === target ? 0 : requestAnimationFrame(tick);
    if (!raf) playVisible();
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
  // after the input pauses, settle with a whole preview in the middle
  const settle = () => { clearTimeout(idle); idle = setTimeout(() => { target = Math.round(target); go(); }, 160); };
  const moveBy = (slots) => { target += slots; go(); settle(); };

  function clickCard(i) {
    const p = slotOf(i);
    if (Math.abs(p) >= 0.5) { target = Math.round(offset + p); clearTimeout(idle); go(); return; }
    const [, frameName, , page] = PAGES[i % PAGES.length];
    // a part with its own page, or a home page part seen from another page: go there
    if (page || thisPage !== 'home') {
      const to = page ? new URL(page, BASE) : new URL('./#' + frameName, BASE);
      if (to.pathname === location.pathname && !to.hash) { close(); return; }
      location.href = to.href;
      return;
    }
    const frame = window.V2 && window.V2.frames && window.V2.frames[frameName];
    close();
    if (frame !== undefined) {
      const lenis = window.WFM && window.WFM.lenis;
      setTimeout(() => (lenis ? lenis.scrollTo(frame, { duration: 1.2 }) : window.scrollTo(0, frame)), reduced ? 0 : 900);
    }
  }

  // ---- input while open: wheel, touch swipe, arrow keys ----
  const onWheel = (e) => {
    e.preventDefault();
    const px = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const scale = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? window.innerHeight : 1;   // lines / pages -> px
    moveBy((px * scale) / (NEAR * u));
  };
  let touch = null;
  const onTouchStart = (e) => { const t = e.touches[0]; touch = { x: t.clientX, y: t.clientY }; };
  const onTouchMove = (e) => {
    if (!touch) return;
    e.preventDefault();
    const t = e.touches[0];
    const dx = touch.x - t.clientX, dy = touch.y - t.clientY;
    touch = { x: t.clientX, y: t.clientY };
    moveBy((Math.abs(dx) > Math.abs(dy) ? dx : dy) / (NEAR * u));
  };
  const onTouchEnd = () => { touch = null; };
  const onKey = (e) => {
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); target = Math.round(target) + 1; go(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); target = Math.round(target) - 1; go(); }
  };

  function open() {
    if (html.classList.contains('menu-open')) return;
    layout();
    html.classList.add('menu-open');
    menu.inert = false;
    btn.setAttribute('aria-expanded', 'true');
    const lenis = window.WFM && window.WFM.lenis;
    if (lenis) lenis.stop();
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd);
    window.addEventListener('keydown', onKey);
    exit.focus({ preventScroll: true });
    playVisible();
  }
  function close() {
    if (!html.classList.contains('menu-open')) return;
    html.classList.remove('menu-open');
    menu.inert = true;
    btn.setAttribute('aria-expanded', 'false');
    const lenis = window.WFM && window.WFM.lenis;
    if (lenis) lenis.start();
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('touchstart', onTouchStart);
    window.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('touchend', onTouchEnd);
    window.removeEventListener('keydown', onKey);
    cancelAnimationFrame(raf); raf = 0;
    clearTimeout(idle);
    target = offset = Math.round(target);
    playVisible();
    btn.focus({ preventScroll: true });
  }

  btn.addEventListener('click', () => (html.classList.contains('menu-open') ? close() : open()));
  exit.addEventListener('click', close);
  // the screen size changes the scale: measure again (not while scrolling)
  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(layout, 100); });
  layout();
})();
