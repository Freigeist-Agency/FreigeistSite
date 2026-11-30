// Freigeist v2, the portfolio page (2026-11-30, Figma 244:108). The home page's featured projects (v2.js:
// PROJ / projState and the project-to-project step), on their own page and looping endlessly: there is no
// footer, and after the last project the first comes again.
//
// The home page plays the steps on its scroll timeline; here the scroll position itself decides where every
// card is (so it can go on for ever): one step of a card's height of scroll moves every project one place up
// (the card in focus folds into the nearest strip above, the next strip below opens into the card), then a
// short pause (hold), as on the home page. The strips run on past the top and bottom of the screen at every
// screen size (as many copies of the projects as that needs), so none ever disappears in view. The page is
// many loops tall; when the scroll gets near either end it is moved by a whole number of loops, which shows
// the same cards, so the loop never ends. The brand guidelines' line elements (../shared-lines.js) run behind
// the cards, driven by the same scroll. Per frame only transforms, clip paths and opacities are written.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.WFM = { reduced, fine: matchMedia('(pointer: fine)').matches, lenis: null };
  document.documentElement.classList.add('motion');

  const work = document.querySelector('.pf-work');
  const orig = [...work.querySelectorAll('.proj')];
  const N = orig.length;
  if (!N) return;
  let cards = orig.slice();
  const names = [...work.querySelectorAll('.proj-name')], tags = [...work.querySelectorAll('.proj-tags')];
  // more copies of the projects when the screen needs more strips than there are cards (decoration only)
  function ensureCards(need) {
    while (cards.length < need) {
      orig.forEach((card) => {
        const cl = card.cloneNode(true);
        cl.setAttribute('data-copy', '');
        cl.setAttribute('aria-hidden', 'true');
        cl.setAttribute('inert', '');
        const v = cl.querySelector('video');
        if (v) { v.preload = 'none'; v.pause(); }
        work.appendChild(cl);
        cards.push(cl);
      });
    }
  }

  // Where a project sits, n places from the one in focus (the home page's numbers; Figma 244:108 has the
  // card 5 lower): n = 0 the big card; n > 0 the strips below (coming), n < 0 the strips above (seen). A strip
  // is a 13-high slice through the card's middle, cut to the strip width, moved to its strip spot.
  const PROJ = {
    big:   { x: 206, y: 173, w: 1105, h: 642, stripX: 392, stripW: 729, below: 828 },
    small: { x: 20,  y: 168, w: 780,  h: 453, stripX: 20,  stripW: 780, below: 720 },
  };
  const STRIP_H = 13, PITCH = 26;
  function strip(n, P) {                                              // [top, right, bottom, left, y] for n != 0
    const top = (P.h - STRIP_H) / 2;
    const left = P.stripX - P.x, right = (P.x + P.w) - (P.stripX + P.stripW);
    const stripY = n > 0 ? P.below + PITCH * (n - 1) : P.y - PITCH * -n;
    return [top, right, top, left, stripY - P.y - top];
  }
  function state(n, P) {                                              // any n: between the two places around it
    if (n === 0) return [0, 0, 0, 0, 0];
    const a = n > 0 ? Math.floor(n) : Math.ceil(n), b = n > 0 ? a + 1 : a - 1;
    const f = Math.abs(n - a);
    const sa = a === 0 ? [0, 0, 0, 0, 0] : strip(a, P), sb = strip(b, P);
    return sa.map((v, i) => v + (sb[i] - v) * f);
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

  let u = 1, vh = 0, P = PROJ.big, L = 1, dP = 1, LOOP = 1, M = N, above = 7, below = 7;
  let J = 5, LOOPS = 20, playing = null, lastP = null, linesTl = null;

  function render(s) {
    // (2026-11-30: the first 2 px are ignored: the browser rounds the start position, and that sliver
    // made the loader think the block had already turned into the navbar)
    if (logo && logoFrom !== null && logoT < 1) { logoT = Math.max(logoT, Math.min(1, Math.max(0, Math.abs(s - logoFrom) - 2) / logoD)); logo.set(logoT); }
    if (linesTl) linesTl.time(Math.max(0, Math.min(linesTl.duration(), s)));
    // the step and how far into it: a card's height of movement, then the hold
    const k = Math.floor(s / L), into = s - k * L, f = Math.min(1, into / dP);
    const p = k + f;
    if (p === lastP) return;
    lastP = p;
    for (let j = 0; j < M; j++) {
      let n = ((j - p) % M + M) % M;
      if (n >= M / 2) n -= M;                                         // -M/2 .. M/2
      const el = cards[j];
      if (n < -above - 0.999 || n > below + 0.999) { if (el.__vis !== 0) { el.style.visibility = 'hidden'; el.__vis = 0; } continue; }
      const [t, r, b, l, y] = state(n, P);
      el.style.clipPath = `inset(${(t * u).toFixed(2)}px ${(r * u).toFixed(2)}px ${(b * u).toFixed(2)}px ${(l * u).toFixed(2)}px)`;
      el.style.transform = `translate3d(0,${(y * u).toFixed(2)}px,0)`;
      if (el.__vis !== 1) { el.style.visibility = ''; el.__vis = 1; }
    }
    // the labels: the old project's go in the first 40% of the step, the new one's come in the last 40%
    const kk = ((k % N) + N) % N, next = (kk + 1) % N;
    const out = 1 - Math.min(1, f / 0.4), inn = Math.max(0, Math.min(1, (f - 0.6) / 0.4));
    for (let i = 0; i < N; i++) {
      const o = i === kk ? (next === kk ? 1 : out) : i === next ? inn : 0;
      if (names[i].__o !== o) { names[i].style.opacity = tags[i].style.opacity = String(o); names[i].__o = o; }
    }
    // only the card in focus plays its video
    const focus = cards[((Math.round(p) % M) + M) % M];
    const v = focus && focus.querySelector('video');
    if (v !== playing) {
      if (playing) playing.pause();
      playing = v;
      if (v) { if (v.preload === 'none') v.preload = 'auto'; v.play().catch(() => {}); }
    }
  }

  function build() {
    if (logo) logo.measure();
    u = probe.offsetWidth / 1000; vh = probe.offsetHeight;
    { const oy0 = Math.max(0, (vh - 982 * u) / 2); logoD = Math.max(1, Math.max(oy0 + 1100 * u, vh + 20 * u) - (oy0 + 799 * u)); }
    const small = matchMedia('(max-width: 767px)').matches;
    P = small ? PROJ.small : PROJ.big;
    dP = P.h * u; L = dP + 40 * u; LOOP = N * L;
    // strips enough to run past the top and the bottom of the screen (one more each way for the step)
    const oy = (vh - 982 * u) / 2;                                    // the frame's top on the screen
    above = Math.ceil((oy / u + P.y + STRIP_H) / PITCH) + 1;
    below = Math.ceil(((vh - oy) / u - P.below) / PITCH) + 2;
    ensureCards(above + below + 3);
    M = cards.length;                                                 // a multiple of N
    // the loop jump moves the scroll by 2J loops: a whole number of turns of the cards (J N cards, a
    // multiple of M), so the picture is the same after it
    const copies = M / N;
    J = copies * Math.ceil(5 / copies);
    LOOPS = 4 * J;
    const total = LOOPS * LOOP;
    space.style.height = `${vh + total}px`;
    // the line elements, the home page's own, laid out along the whole page
    if (window.gsap && window.v2BuildLines && linesSvg) {
      if (linesTl) linesTl.kill();
      linesTl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
      window.v2BuildLines(linesTl, { W: document.querySelector('.stage').clientWidth, vh, u, small, total, startScroll: 0, endScroll: total });
      linesTl.set({}, {}, total);
    }
    lastP = null;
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
  // start in the middle of the page, with the first project in focus
  const start = () => {
    const to = 2 * J * LOOP;
    logoFrom = to; logoT = 0; if (logo) logo.set(0);
    if (lenis) { lenis.resize(); lenis.scrollTo(to, { immediate: true, force: true }); } else window.scrollTo(0, to);
    render(to);
  };
  start();
  addEventListener('load', start, { once: true });

  // a new screen size (on phones and tablets also the address bar sliding in or out): rebuild and keep
  // the same project in focus
  let rz;
  new ResizeObserver(() => {
    clearTimeout(rz);
    rz = setTimeout(() => {
      const steps = current() / L;
      build();
      let to = steps * L;
      if (to < J * LOOP || to > 3 * J * LOOP) to = 2 * J * LOOP + (((steps % N) + N) % N) * L;   // (new loop size)
      if (lenis) { lenis.resize(); lenis.scrollTo(to, { immediate: true, force: true }); } else window.scrollTo(0, to);
      render(to);
    }, 100);
  }).observe(probe);
})();
