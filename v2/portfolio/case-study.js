// Freigeist v2, project case studies (2026-11-30; template Figma 244:130). The same engine as the other pages
// (a fixed stage, one GSAP timeline scrubbed by the scroll, Lenis): the page's pieces scroll up like a normal
// page, then the home page's footer. Shared: the line elements (../shared-lines.js), the menu, FRED.
// The gallery is the about page's curved gallery (the MTM site's social slider geometry), standing still: no
// entrance, no turning with the scroll. A click (a tap on phones) turns it on by one image, 0.75 s power3.out
// from wherever it is (MTM's step), so quick clicks add up; with a mouse the pointer becomes the
// \"click for more.\" box over it.
(() => {
  if (!window.gsap || !window.ScrollTrigger) return;   // fail open: the page shows as a static layout
  gsap.registerPlugin(ScrollTrigger);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.WFM = { reduced, fine: matchMedia('(pointer: fine)').matches, lenis: null };
  addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());

  if (window.Lenis && !reduced) {
    const lenis = new Lenis({ syncTouch: false });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    window.WFM.lenis = lenis;
  }
  document.documentElement.classList.add('motion');

  // u, the screen height and the page's own unit (--au, case-study.css) read from the CSS itself
  const mk = (w, h) => { const d = document.createElement('div'); d.style.cssText = `position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;width:${w};height:${h}`; document.body.appendChild(d); return d; };
  const probe = mk('calc(1000 * var(--u))', 'var(--vh)'), probeA = mk('calc(1000 * var(--au))', '0');
  const stageEl = document.querySelector('.stage');
  const measure = () => {
    document.documentElement.style.setProperty('--sw', stageEl.clientWidth + 'px');
    return { u: probe.offsetWidth / 1000, vh: probe.offsetHeight, au: probeA.offsetWidth / 1000 };
  };

  const space = document.querySelector('.scroll-space');
  const logo = window.v2Logo ? window.v2Logo() : null;
  const page = document.querySelector('.cs-page');
  const endVideo = document.querySelector('.end-video');
  const heroVid = document.querySelector('.cs-hero video');
  // the page's pieces move one by one (a moving group would cut its words off from what is behind them, and
  // their colour flip would stop working); the sections themselves never move
  const pageParts = ['.cs-sec > *'];

  // ---- the gallery: the about page's ring (about.js), turned by clicks ----
  const RING = 620, STEP_DEG = 27.5, OUT = 3.4, RAD = Math.PI / 180;
  const gal = document.querySelector('.cs-gal');
  const cardEls = gal ? [...gal.querySelectorAll('.cs-card')] : [];
  const M = cardEls.length;
  let ringK = 0;
  const ring = { p: OUT };                                         // full across the screen from the start
  function renderRing() {
    const p = ring.p;
    if (!M || !ringK) return;
    const shown = new Set();
    for (let jj = Math.max(0, Math.ceil(p - OUT)); jj <= Math.floor(p + OUT); jj++) {
      const u = p - jj, el = cardEls[jj % M], th = u * STEP_DEG * RAD;
      el.style.transform = 'translate3d(' + (RING * Math.sin(th) * ringK).toFixed(2) + 'px,0,' + (RING * (1 - Math.cos(th)) * ringK).toFixed(2) + 'px) rotateY(' + (-u * STEP_DEG).toFixed(2) + 'deg)';
      shown.add(el);
    }
    cardEls.forEach((el) => {
      const on = shown.has(el);
      if (el.__on !== on) { el.__on = on; el.style.visibility = on ? 'visible' : ''; }
    });
  }
  let target = OUT;
  function turn() {
    target += 1;
    gsap.to(ring, { p: target, duration: reduced ? 0 : 0.75, ease: 'power3.out', overwrite: true, onUpdate: renderRing });
  }
  if (gal) {
    gal.addEventListener('click', turn);
    // the box in place is the button for keyboards (and phones); its own click is the gallery's
    const btn = gal.querySelector('.cs-more');
    if (btn) btn.addEventListener('click', (e) => { e.stopPropagation(); turn(); });
    // with a mouse: \"click for more.\" follows the pointer over the gallery, FRED steps aside
    const hover = matchMedia('(hover: hover) and (pointer: fine)');
    const hit = gal.querySelector('.cs-gal-hit') || gal;
    if (hover.matches && btn) {
      document.documentElement.classList.add('cs-hover');
      const follow = document.createElement('div');
      follow.className = 'cs-follow';
      follow.setAttribute('aria-hidden', 'true');
      follow.textContent = btn.textContent;
      document.body.appendChild(follow);
      let x = 0, y = 0, cx = 0, cy = 0, run = false, inside = false;
      const tick = () => {
        cx += (x - cx) * 0.35; cy += (y - cy) * 0.35;
        follow.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0) translate(-50%, -50%)`;
        if (!inside && Math.abs(x - cx) < 0.5 && Math.abs(y - cy) < 0.5) { run = false; gsap.ticker.remove(tick); }
      };
      const start = () => { if (!run) { run = true; gsap.ticker.add(tick); } };
      // the pointer's place is checked against the gallery on every move and every scroll (the page moves
      // under a still mouse); the gallery's box is read then, never in the animation frame
      let lastX = -1, lastY = -1;
      const check = () => {
        if (lastX < 0) return;
        const r = hit.getBoundingClientRect();
        const now = lastX >= r.left && lastX <= r.right && lastY >= r.top && lastY <= r.bottom;
        if (now !== inside) {
          inside = now;
          follow.classList.toggle('is-on', now);
          document.documentElement.classList.toggle('cs-in-gal', now);
          if (now) { cx = x; cy = y; }
        }
      };
      addEventListener('pointermove', (e) => {
        if (e.pointerType !== 'mouse') return;
        lastX = x = e.clientX; lastY = y = e.clientY;
        check(); start();
      }, { passive: true });
      addEventListener('scroll', check, { passive: true });
      document.addEventListener('pointerleave', () => { inside = false; follow.classList.remove('is-on'); document.documentElement.classList.remove('cs-in-gal'); });
    }
  }

  let tl, endPlay, heroPlay;
  function build() {
    if (tl) { tl.scrollTrigger.kill(); tl.kill(); }
    if (logo) logo.measure();                                        // the logo block: hero block -> navbar (../shared-logo.js)
    gsap.set([...pageParts, '.end-bg', '.end-video', '.foot-word', '.foot-mail', '.foot-col'], { clearProps: 'transform' });
    gsap.set(['.end-video', '.cs-hero'], { clearProps: 'width,height,left,top' });

    const { u, vh, au } = measure();
    const small = matchMedia('(max-width: 767px)').matches;
    const W = stageEl.clientWidth;
    const hold = 40 * u;
    ringK = au * (gal ? parseFloat(getComputedStyle(gal).getPropertyValue('--rk')) || 1 : 1);
    renderRing();

    // the page scrolls up like a normal page until its end reaches the bottom of the screen
    const dPage = Math.max(0, page.offsetHeight - vh);
    // then the footer, as on the home page: the hero's video rises over the page, shrinks into its box on the
    // platinum page (Figma 49:208), the name rises in (49:294), the email and link columns fade in (49:282)
    const sEnd = dPage + hold, dEnd = vh;
    const sFoot = sEnd + dEnd + hold, dFoot = 491 * u;
    const footBox = { width: 510 * u, height: 331 * u, left: (W - 510 * u) / 2, top: (vh - 331 * u) / 2 };
    const sName = sFoot + dFoot + hold;
    const fw = document.querySelector('.foot-word');
    const dName = vh - fw.offsetTop + 10 * u;
    const sLinks = sName + dName + hold, dLinks = 300 * u;
    const total = sLinks + dLinks + hold;
    space.style.height = `${vh + total}px`;
    window.V2C = { frames: { top: 0, gallery: gal ? Math.min(dPage, gal.offsetTop + gal.offsetHeight / 2 - vh / 2) : 0, end: sFoot - hold / 2, final: total - hold / 2 } };

    tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { start: 0, end: total, scrub: 0.2 } });
    tl.fromTo(pageParts, { y: 0 }, { y: -dPage, duration: dPage }, 0)
      .fromTo(['.end-bg', '.end-video'], { y: dEnd }, { y: 0, duration: dEnd }, sEnd)
      .fromTo('.end-video', { width: W, height: vh, left: 0, top: 0 }, { ...footBox, duration: dFoot, immediateRender: false }, sFoot)
      .fromTo('.foot-word', { y: dName }, { y: 0, duration: dName }, sName)
      .fromTo(['.foot-mail', '.foot-col'], { autoAlpha: 0, y: 40 * u }, { autoAlpha: 1, y: 0, duration: dLinks, ease: 'sine.out' }, sLinks)
      .set({}, {}, total);
    // tablets and computers (2026-11-30): the video grows as you scroll, as the home page's "plasticity of
    // perception" video stretches (its box grows, so the video fills it rather than stretching), moving down
    // and left: its right edge stays where it is (off the screen's right), its left edge goes to 20 from the
    // screen's left, it keeps its shape, and its bottom ends 20 px above "brand strategy.". Over the first
    // 600 of scroll (the home page's stretch is 400), at scroll speed with the page.
    const heroEl = document.querySelector('.cs-hero'), svc = document.querySelector('.cs-services');
    if (!small && heroEl && svc) {
      const from = { left: heroEl.offsetLeft, top: heroEl.offsetTop, width: heroEl.offsetWidth, height: heroEl.offsetHeight };
      const right = from.left + from.width;
      const width = right - 20 * au, height = from.height * width / from.width;
      const svcTop = svc.parentNode.offsetTop + svc.offsetTop;        // on the page
      const top = svcTop - 20 - height - heroEl.parentNode.offsetTop;
      const dGrow = Math.max(1, Math.min(dPage, 600 * u));
      tl.fromTo(heroEl, from, { left: 20 * au, top, width, height, duration: dGrow, immediateRender: false }, 0);
    }
    if (window.v2BuildLines) window.v2BuildLines(tl, { W, vh, u, small, total, startScroll: 0, endScroll: sEnd + dEnd });

    if (logo) logo.attach(tl, { u, vh, oy: Math.max(0, (vh - 982 * u) / 2) });
    if (window.v2RevealLines) window.v2RevealLines(tl, { vh });
    // the hero video plays while it is on screen; the closing video from when it starts rising in
    if (heroPlay) heroPlay.kill();
    const hero = document.querySelector('.cs-hero');
    if (heroVid && hero) heroPlay = ScrollTrigger.create({ start: 0, end: Math.min(dPage, hero.parentNode.offsetTop + hero.offsetTop + hero.offsetHeight),
      onToggle: (self) => (self.isActive ? heroVid.play().catch(() => {}) : heroVid.pause()) });
    if (endPlay) endPlay.kill();
    endPlay = ScrollTrigger.create({ start: sEnd, onEnter: () => endVideo.play().catch(() => {}), onLeaveBack: () => endVideo.pause() });
  }

  // the running texts' line reveal, as on the home page (../shared-reveal.js, 2026-11-30)
  if (window.v2SplitLines) window.v2SplitLines('.cs-text > p');
  // (2026-12-14) only when a size really changed: the observer also fires once as it starts, which built it all twice
  const sizes = () => [probe.offsetWidth, probe.offsetHeight, stageEl.clientWidth, page.offsetHeight].join();
  build();
  let rz, built = sizes();
  const ro = new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { const s = sizes(); if (s === built) return; built = s; build(); ScrollTrigger.refresh(); }, 100); });
  ro.observe(probe); ro.observe(stageEl); ro.observe(page);
})();
