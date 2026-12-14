// Freigeist v2, the portfolio page (2026-11-30; 2026-12-01: the live home page's project grid). The projects as
// the live site's "(latest) creations." two-column grid (../shared-grid.js), on the black page, looping endlessly:
// there is no footer, and after the last project the first comes again.
//
// The grid's six-card pattern ends with both columns the same height, so it repeats seamlessly every U px: the
// page shows as many copies as the screen needs, moved up by the scroll (modulo U). The page is many loops tall;
// when the scroll gets near either end it is moved by a whole number of loops, which shows the same cards, so
// the loop never ends. Each video opens as it comes up the screen, as on the live site. The brand guidelines'
// line elements (../shared-lines.js) run behind the cards, driven by the same scroll. Per frame only transforms
// and clip paths are written.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.WFM = { reduced, fine: matchMedia('(pointer: fine)').matches, lenis: null };
  document.documentElement.classList.add('motion');

  const work = document.querySelector('.pf-work');
  // (2026-12-14) the grid's pattern is six cards long, and one loop must hold whole patterns: with another number of
  // cards (the blog's four) they repeat until it does (4 -> 12); the repeats are hidden from screen readers and the keyboard
  {
    const own = ['.proj', '.proj-name', '.proj-tags'].map((q) => [...work.querySelectorAll(q)]), n = own[0].length;
    for (let have = n; n && have % 6; have += n) own.forEach((list) => list.forEach((el) => {
      const d = el.cloneNode(true);
      d.setAttribute('aria-hidden', 'true'); d.setAttribute('data-copy', '');
      if (d.matches('a')) d.tabIndex = -1;
      work.appendChild(d);
    }));
  }
  const orig = [...work.querySelectorAll('.proj')];
  const N = orig.length;
  if (!N || !window.v2Grid) return;
  // the cards and their labels move inside one track (the page has no colour flips that a moving box would break)
  const track = document.createElement('div');
  track.className = 'pf-track';
  work.appendChild(track);
  const sets = [];                                                   // [{ cards, names, tags }] one per copy
  const takeSet = (root, copy) => {
    const cards = [...root.querySelectorAll('.proj')], names = [...root.querySelectorAll('.proj-name')], tags = [...root.querySelectorAll('.proj-tags')];
    // the copies are decoration for screen readers and the keyboard, but still links for the mouse and touch (2026-12-01)
    if (copy) [...cards, ...names, ...tags].forEach((el) => { el.setAttribute('aria-hidden', 'true'); el.setAttribute('data-copy', ''); if (el.matches('a')) el.tabIndex = -1; });
    cards.forEach((c) => { const v = c.querySelector('video'); if (v) { v.preload = 'none'; v.pause(); } });
    [...cards, ...names, ...tags].forEach((el) => track.appendChild(el));
    sets.push({ cards, names, tags });
  };
  const source = document.createElement('div');
  orig.forEach((c) => { source.appendChild(c.cloneNode(true)); });
  [...work.querySelectorAll('.proj-name, .proj-tags')].forEach((el) => source.appendChild(el.cloneNode(true)));
  takeSet(work, false);
  function ensureSets(need) {
    while (sets.length < need) {
      const box = document.createElement('div');
      box.innerHTML = source.innerHTML;
      takeSet(box, true);
    }
  }

  // u and the screen height read from the CSS itself (as on the other pages)
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;width:calc(1000 * var(--u));height:var(--vh)';
  document.body.appendChild(probe);
  const space = document.querySelector('.scroll-space');
  // the logo block (../shared-logo.js): the home page's hero block where the page opens, turning into the
  // navbar over the home page's distance of scroll from there (either way); once it is the navbar it stays
  const logo = window.v2Logo ? window.v2Logo() : null;
  let logoFrom = null, logoD = 1, logoT = 0;
  const linesSvg = document.querySelector('.lines');

  let u = 1, vh = 0, U = 1, LOOP = 1, J = 5, LOOPS = 20, TOP = 0, grid = null, G = null;
  let lastOff = null, linesTl = null, playing = new Set();
  // (2026-12-14) phones and tablets: one video at a time, the card nearest the middle of the screen; the others show a
  // still. With two or more playing, the browser runs the whole page at half its frame rate (measured: 30 instead of 60)
  const single = matchMedia('(max-width: 1023px)');

  function render(s) {
    // (2026-11-30: the first 2 px are ignored: the browser rounds the start position, and that sliver
    // made the loader think the block had already turned into the navbar)
    if (logo && logoFrom !== null && logoT < 1) { logoT = Math.max(logoT, Math.min(1, Math.max(0, Math.abs(s - logoFrom) - 2) / logoD)); logo.set(logoT); }
    if (linesTl) linesTl.time(Math.max(0, Math.min(linesTl.duration(), s)));
    const off = ((s % U) + U) % U;
    if (off === lastOff) return;
    lastOff = off;
    const y = TOP - U - off;                                          // copy 1 starts at TOP when off = 0
    track.style.transform = `translate3d(0,${y.toFixed(2)}px,0)`;
    const nowPlaying = new Set();
    let mid = null, midDist = Infinity;
    G.items.forEach((it, i) => {
      const top = it.top + y;
      const on = top < vh && top + it.h + G.labelH > 0;
      if (it.__on !== on) { it.el.style.visibility = on ? '' : 'hidden'; it.__on = on; }
      if (!on) return;
      grid.apply(i, reduced ? 1 : grid.progress(i, top, vh));
      const v = it.el.querySelector('video');
      if (!v) return;
      if (!single.matches) { nowPlaying.add(v); return; }
      const dist = Math.abs(top + it.h / 2 - vh / 2) - (playing.has(v) ? 0.08 * vh : 0);   // (the one playing keeps a small lead, so two never swap back and forth)
      if (dist < midDist) { midDist = dist; mid = v; }
    });
    if (mid) nowPlaying.add(mid);
    // only the videos on screen play
    playing.forEach((v) => { if (!nowPlaying.has(v)) v.pause(); });
    nowPlaying.forEach((v) => { if (!playing.has(v)) { if (v.preload === 'none') v.preload = 'auto'; v.play().catch(() => {}); } });
    playing = nowPlaying;
  }

  function build() {
    if (logo) logo.measure();
    u = probe.offsetWidth / 1000; vh = probe.offsetHeight;
    { const oy0 = Math.max(0, (vh - 982 * u) / 2); logoD = Math.max(1, Math.max(oy0 + 1100 * u, vh + 20 * u) - (oy0 + 799 * u)); }
    const small = matchMedia('(max-width: 767px)').matches;
    const W = document.querySelector('.stage').clientWidth;
    // one copy's height (the pattern's period), then enough copies for the screen and one more each way
    // (measured on stand-ins: two patterns' worth; the period is the distance from the first card to the first
    // card of the next pattern)
    const dummies = Array.from({ length: 2 * N }, () => document.createElement('div'));
    const two = window.v2Grid(document.createElement('div'), { cards: dummies, names: [], tags: [] }).layout({ W, small, u, top: 0 });
    U = two.items[N].top - two.items[0].top;
    ensureSets(Math.ceil(vh / U) + 3);
    const all = { cards: [], names: [], tags: [] };
    sets.forEach((st) => { all.cards.push(...st.cards); all.names.push(...st.names); all.tags.push(...st.tags); });
    grid = window.v2Grid(track, all);
    G = grid.layout({ W, small, u, top: 0 });
    // (2026-12-03) the loop's length from the real layout: its labels may be taller than the stand-ins' (the blog's
    // 24 px titles), and the loop must jump by exactly one pattern
    if (G.items.length > N) U = G.items[N].top - G.items[0].top;
    G.items.forEach((it, i) => { it.__on = undefined; grid.apply(i, 0); });
    TOP = small ? 120 * u : 0;                                        // (phones: clear of the navbar)
    LOOP = U;                                                         // one loop = one copy of the grid
    J = 5; LOOPS = 4 * J;
    const total = LOOPS * LOOP;
    space.style.height = `${vh + total}px`;
    // the line elements, the home page's own, laid out along the whole page
    if (window.gsap && window.v2BuildLines && linesSvg) {
      if (linesTl) linesTl.kill();
      linesTl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
      window.v2BuildLines(linesTl, { W, vh, u, small, total, startScroll: 0, endScroll: total });
      linesTl.set({}, {}, total);
    }
    lastOff = null;
  }

  // the scroll: Lenis (as on the other pages), and the jump by whole loops near either end
  let lenis = null;
  const current = () => (lenis ? lenis.scroll : window.scrollY);
  function onScroll() {
    let s = current();
    if (s < J * LOOP || s > 3 * J * LOOP) {
      const to = s + (s < J * LOOP ? 2 : -2) * J * LOOP;
      if (lenis) lenis.scrollTo(to, { immediate: true, force: true }); else window.scrollTo(0, to);
      s = to;
    }
    render(s);
  }
  build();
  if (window.Lenis && !reduced) {
    lenis = new Lenis({ syncTouch: false });
    lenis.on('scroll', onScroll);
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    window.WFM.lenis = lenis;
  } else {
    addEventListener('scroll', onScroll, { passive: true });
  }
  // start in the middle of the page, at the top of a copy of the grid
  const start = () => {
    const to = 2 * J * LOOP;
    logoFrom = to; logoT = 0; if (logo) logo.set(0);
    if (lenis) { lenis.resize(); lenis.scrollTo(to, { immediate: true, force: true }); } else window.scrollTo(0, to);
    render(to);
  };
  start();
  addEventListener('load', start, { once: true });

  // a new screen size (on phones and tablets also the address bar sliding in or out): rebuild and keep the
  // same place in the grid
  const sizes = () => [probe.offsetWidth, probe.offsetHeight, document.querySelector('.stage').clientWidth].join();
  let rz, built = sizes();                                             // (2026-12-14: only when a size really changed)
  new ResizeObserver(() => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      const now = sizes();
      if (now === built) return;
      built = now;
      const f = (((current() % U) + U) % U) / U;
      build();
      const to = 2 * J * LOOP + f * U;
      if (lenis) { lenis.resize(); lenis.scrollTo(to, { immediate: true, force: true }); } else window.scrollTo(0, to);
      render(to);
    }, 100);
  }).observe(probe);
})();
