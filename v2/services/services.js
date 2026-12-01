// Freigeist v2, the services page (2026-11-27). The same engine as the home page (v2.js): one
// Figma frame = one screen, a fixed stage, one GSAP timeline scrubbed by the scroll (timeline time
// = scroll px), Lenis smooth scroll. Shared with the home page: the line elements
// (../shared-lines.js), the menu (../menu.js), FRED (../fred.js) and the footer, whose moves and
// timing below are the home page's own (v2.js, "locations -> the hero video" onwards).
(() => {
  if (!window.gsap || !window.ScrollTrigger) return;   // fail open: the page shows as a static layout

  gsap.registerPlugin(ScrollTrigger);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.WFM = { reduced, fine: matchMedia('(pointer: fine)').matches, lenis: null };
  addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
  if (reduced) return;                                   // no choreography: the static layout

  if (window.Lenis) {
    const lenis = new Lenis({ syncTouch: false });       // touch keeps the phone's own scrolling
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    window.WFM.lenis = lenis;
  }
  document.documentElement.classList.add('motion');

  // u and the screen height read from the CSS itself (as on the home page), once per build
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;width:calc(1000 * var(--u));height:var(--vh)';
  document.body.appendChild(probe);
  const measure = () => {
    const u = probe.offsetWidth / 1000, vh = probe.offsetHeight;
    return { u, vh, oy: Math.max(0, (vh - 982 * u) / 2) };
  };

  const space = document.querySelector('.scroll-space');
  const logo = window.v2Logo ? window.v2Logo() : null;
  const letters = document.querySelector('.sv-letters');
  const svVid = document.querySelector('.sv-vid');
  const endVideo = document.querySelector('.end-video');
  const secs = [...document.querySelectorAll('.sv-sec')];
  // the page's pieces move one by one, not as one group: a moving group would cut its words off from
  // what is behind them, and their colour flip (difference) would stop working
  const pageParts = ['.sv-video', '.sv-copy', '.sv-portfolio', '.sv-sec > *', '.sv-gal > :not(.lines-black):not(.sg-skills)', '.sg-skills > *', '.sv-cta > *'];
  const cta = document.querySelector('.sv-cta');
  const ctaVid = cta ? cta.querySelector('video') : null;
  const gal = document.querySelector('.sv-gal');
  let tl, endPlay, svPlay, galPlay, ctaPlay, titleTrig, boxPlays = [];
  // "our library of individual skills." (2026-12-01): its lines rise out of their masks as it comes up the screen,
  // as "our. scope." on the home page (0.9 s power4.out, 0.2 s apart; back out faster going up)
  const titleLines = [...document.querySelectorAll('.sg-title .ws-in')];
  const titleIn = gsap.timeline({ paused: true });
  if (titleLines.length) {
    gsap.set(titleLines, { yPercent: 105 });
    titleIn.fromTo(titleLines, { yPercent: 105 }, { yPercent: 0, duration: 0.9, ease: 'power4.out', stagger: 0.2 });
  }

  // ---- The gallery (2026-11-30, in place of the circular ring): the about page's (../about/about.js), which is
  // the MTM site's social slider geometry (mtm-coiffure js/radial-slider.js), turned by the scroll. A card u steps
  // from the middle sits at theta = u x STEP: x = R sin(theta), z = R (1 - cos(theta)) toward the eye,
  // rotateY(-theta); past 90 degrees it faces away (backface hidden). Card j (0, 1, 2, ...) sits at u = p - j:
  // while p is below -OUT nothing shows; as p grows the first video comes in from the left, the others behind
  // it. M card elements are reused (card j is element j mod M). Only the card nearest the middle plays its
  // video, and only while the gallery is on screen (one playing video keeps the page smooth; MTM measured).
  const RING = 620, STEP_DEG = 27.5, OUT = 3.4, RAD = Math.PI / 180;
  const cardEls = gal ? [...gal.querySelectorAll('.sg-card')] : [];
  const M = cardEls.length;
  let ringK = 0, ringP = -OUT - 0.01, galOn = false, playing = null;
  function syncVideo() {
    const j = Math.round(ringP), el = j >= 0 && M ? cardEls[j % M] : null;
    const v = galOn && el && el.__on ? el.querySelector('video') : null;
    if (v === playing) return;
    if (playing) playing.pause();
    playing = v;
    if (v) v.play().catch(() => {});
  }
  function renderRing(p) {
    ringP = p;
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
    syncVideo();
  }

  // Frame 1's letters (Figma 229:180: the "Subtract" box at -114 / -151, frame 1079 tall so
  // y - 48.5) placed at the frame scale. Phones: the title (1338.6 x 547.8 in the frame, its middle
  // at 736.5 / 494) fitted into the 780 wide canvas, its middle 300 below the canvas top.
  function placeLetters(W, vh, u, small) {
    let k, tx, ty;
    if (small) {
      k = (780 * u) / 1338.6;
      tx = W / 2 - (736.5 + 114) * k;
      ty = (vh - 982 * u) / 2 + 300 * u - (494 + 151) * k;
    } else {
      k = u;
      tx = (W - 1512 * u) / 2 - 114 * u;
      ty = (vh - 982 * u) / 2 + (-151 - 48.5) * u;
    }
    letters.setAttribute('transform', `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${k.toFixed(5)})`);
  }

  // ---- The pixel transition (2026-11-27), ported from the MTM site (mtm-coiffure js/checker.js) ----
  // A grid of black blocks over the gallery (its ring included); every block gets a threshold t in 0..1
  // once, and shows once the transition's progress p >= t, hidden again while p < t, so scrolling back
  // reverses it (MTM's "appear" mode; 2026-11-27: the blocks cover the gallery). As on MTM: the blocks Figma already shows as black (its pixel edge, Figma 229:143: a
  // block is black there if its middle lies in one of Figma's tiles) get t in [0.04, 0.5), the rest
  // [0.5, 0.96]; inside each half, rows nearer the black band tend to go first, with a seeded random part
  // (mulberry32, the same order every load). So p = 0.5 is exactly Figma's frame and p = 1 is all black.
  // Blocks are Figma's size: 8 to its 505.02 wide pattern (63.13) by 59.67, in gallery units (--gs), 15
  // rows above the band's edge, as many columns as cover the screen. Only blocks whose state changes are
  // touched per scroll; nothing is measured then.
  const FIG_TILES = [[-2, 671.67, 62.929, 59.666], [48.69, 671.55, 75.514, 59.782], [-2, 791, 62.929, 59.666], [-2, 850.66, 63.147, 59.666],
    [54.29, 731.33, 75.864, 59.782], [124.29, 731.33, 62.929, 59.666], [250.41, 731.33, 62.929, 67.124], [187.14, 791.11, 68.173, 59.433],
    [250.76, 791.11, 66.774, 59.433], [313.74, 791, 62.929, 59.666], [124.29, 791, 62.929, 59.666], [54.29, 850.55, 75.864, 59.782],
    [124.29, 850.66, 62.929, 59.666], [250.76, 850.55, 66.774, 59.782], [313.69, 850.55, 67.474, 59.782], [376.97, 850.55, 67.124, 59.782],
    [440.03, 850.66, 62.929, 59.666], [376.88, 612, 62.929, 59.666], [187.44, 612, 62.929, 59.666], [440.03, 731.33, 62.929, 59.666]];
  const PERIOD = 505.02, CELL_W = PERIOD / 8, CELL_H = 59.67, ROWS = 15, EDGE_FIG = 910;
  function rng(seed) {   // mulberry32, as on MTM
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function buildChecker(W, u) {
    const box = document.querySelector('.sg-checker');
    if (!box) return null;
    box.textContent = '';
    const cs = getComputedStyle(gal);                                  // build time only
    const gs = parseFloat(cs.getPropertyValue('--gs')) || 1, edge = parseFloat(cs.getPropertyValue('--edge')) || EDGE_FIG;
    const tlx = parseFloat(cs.getPropertyValue('--tlx')) || 0;
    const fw = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fw')) || 1512;
    const g = u * gs, cw = CELL_W * g, ch = CELL_H * g;
    const bottom = edge * u, top = bottom - ROWS * ch;
    const originX = (W - fw * u) / 2 + tlx * u;                       // where Figma's pattern starts (x 0)
    const c0 = Math.floor(-originX / cw), c1 = Math.ceil((W - originX) / cw);
    // one SVG with crisp edges (no softening): separate boxes with soft edges leave faint seams
    const SVGN = 'http://www.w3.org/2000/svg';
    const y0s = Math.round(top), hS = Math.round(bottom) - y0s + 2;   // +2: into the band
    const svg = document.createElementNS(SVGN, 'svg');
    svg.setAttribute('class', 'sg-grid');
    svg.setAttribute('width', W); svg.setAttribute('height', hS);
    svg.setAttribute('viewBox', `0 0 ${W} ${hS}`);
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.style.top = y0s + 'px';
    // the blocks in one group with an id: the lines over the black use them as their mask
    const blocks = document.createElementNS(SVGN, 'g');
    blocks.id = 'sg-blocks';
    svg.appendChild(blocks);
    box.appendChild(svg);
    const rand = rng(41), cells = [];
    for (let rI = 0; rI < ROWS; rI++) for (let c = c0; c < c1; c++) {
      // the block's middle in Figma's pattern units (x repeats every 505.02; y up from the edge at 910)
      const mx = (((c + 0.5) * CELL_W) % PERIOD + PERIOD) % PERIOD, my = EDGE_FIG - (ROWS - rI - 0.5) * CELL_H;
      const black = FIG_TILES.some(([x, y, w, h]) => mx >= x && mx < x + w && my >= y && my < y + h);
      const near = (ROWS - 1 - rI) / (ROWS - 1);                       // 0 on the row next to the band
      const k = 0.55 * near + 0.45 * rand();
      const el = document.createElementNS(SVGN, 'rect');
      const x0 = Math.round(originX + c * cw), x1 = Math.round(originX + (c + 1) * cw);
      const y0 = Math.round(top + rI * ch), y1 = Math.round(top + (rI + 1) * ch) + (rI === ROWS - 1 ? 2 : 0);   // the last row reaches into the band
      el.setAttribute('x', x0); el.setAttribute('y', y0 - y0s);
      el.setAttribute('width', x1 - x0); el.setAttribute('height', y1 - y0);
      el.style.visibility = 'hidden';                                  // none shown at the start
      blocks.appendChild(el);
      cells.push({ el, t: black ? 0.04 + 0.46 * k : 0.5 + 0.46 * k, on: false });
    }
    // MTM's "appear" mode: a block shows once p reaches its t (black blocks cover the gallery)
    const apply = (p) => {
      for (const cell of cells) {
        const on = p >= cell.t;
        if (on !== cell.on) { cell.on = on; cell.el.style.visibility = on ? '' : 'hidden'; }
      }
    };
    apply(0);
    // the progress at which the last block appears: from then on the screen is all black
    const full = Math.max(...cells.map((c) => c.t));
    return { top, bottom, y0s, apply, cells, full };
  }

  // ---- The skill groups' hover focus (2026-11-27) ----
  // Mouse only (a phone has no hover): over a group's heading or list, that group stays at full
  // strength and the other three dim to 50% (services.css fades them); leaving it brings all back.
  if (gal && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const parts = [...gal.querySelectorAll('[data-cluster]')];
    const focus = (n) => {
      gal.classList.toggle('has-focus', !!n);
      parts.forEach((el) => el.classList.toggle('is-focus', el.dataset.cluster === n));
    };
    parts.forEach((el) => {
      el.addEventListener('pointerenter', () => focus(el.dataset.cluster));
      el.addEventListener('pointerleave', (e) => {
        const to = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-cluster]');
        focus(to ? to.dataset.cluster : null);
      });
    });
  }

  // ---- The skill groups on phones (2026-11-29): a tap on a heading opens its list under it (its height
  // animates from 0 to the list's own), a second tap or a tap on another heading closes it; one at a time ----
  const phone = matchMedia('(max-width: 767px)');
  if (gal) {
    const heads = [...gal.querySelectorAll('.sg-head')], lists = [...gal.querySelectorAll('.sg-list')];
    let open = null;
    const show = (n) => {
      open = n;
      heads.forEach((hd) => { if (phone.matches) hd.setAttribute('aria-expanded', String(hd.dataset.cluster === n)); });
      lists.forEach((l) => {
        const on = l.dataset.cluster === n;
        l.classList.toggle('is-open', on);
        l.style.height = on ? l.scrollHeight + 'px' : '';
      });
    };
    const setup = () => {
      heads.forEach((hd) => {
        if (phone.matches) { hd.setAttribute('role', 'button'); hd.tabIndex = 0; hd.setAttribute('aria-expanded', 'false'); }
        else { hd.removeAttribute('role'); hd.removeAttribute('tabindex'); hd.removeAttribute('aria-expanded'); }
      });
      show(null);
    };
    heads.forEach((hd) => {
      hd.addEventListener('click', () => { if (phone.matches) show(open === hd.dataset.cluster ? null : hd.dataset.cluster); });
      hd.addEventListener('keydown', (e) => { if (phone.matches && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); hd.click(); } });
    });
    phone.addEventListener('change', setup);
    setup();
  }

  function build() {
    if (tl) { tl.scrollTrigger.kill(); tl.kill(); }
    if (logo) logo.measure();                                        // the logo block: hero block -> navbar (../shared-logo.js)
    gsap.set([...pageParts, '.end-bg', '.end-video', '.foot-word', '.foot-mail', '.foot-col'], { clearProps: 'transform' });
    gsap.set(['.end-video', '.sc-box'], { clearProps: 'width,height,left,top' });   // (the box is measured below)
    gsap.set(['.end-video', '.end-bg', '.sc-box', '.sc-pre', '.sc-click'], { clearProps: 'opacity,visibility' });

    const { u, vh } = measure();
    const small = matchMedia('(max-width: 767px)').matches;
    const W = document.querySelector('.stage').clientWidth;
    const hold = 40 * u;
    placeLetters(W, vh, u, small);

    // frame 1 and the sections under it (Figma 73:485, 224:26, 224:33, 224:47, spaced as in the
    // reference page 73:457) scroll up like a normal page, at scroll speed, until the last section's
    // bottom reaches the bottom of the screen
    const last = cta || gal || secs[secs.length - 1];                  // the call to action (Figma 229:144) ends it
    const dPage = last ? Math.max(0, last.offsetTop + last.offsetHeight - vh) : 0;
    // then the footer (2026-11-27): the call to action's video (vitali koch) grows from its box to the
    // full screen, under its words, so they stay on it; once it fills the screen the words fade out as
    // you scroll on; then the footer's own video element takes over, already full screen and at the same
    // moment of the video, and, as on the home page, shrinks into its box on the platinum page (Figma
    // 49:208); the name rises in (49:294); the email and link columns fade in, rising a little (49:282).
    // The box grows in its own place (left / top / size; the page has stopped moving by then): its
    // spot is measured here, with the page's moves cleared just above.
    const sEnd = dPage + hold;
    const dEnd = 600 * u;
    const scBox = document.querySelector('.sc-box');
    const fromBox = scBox ? { left: scBox.offsetLeft, top: scBox.offsetTop, width: scBox.offsetWidth, height: scBox.offsetHeight } : null;
    // full screen in the box's own place: its section's top is at (its offsetTop - dPage) on the screen
    const fullBox = cta ? { left: 0, top: dPage - cta.offsetTop, width: W, height: vh } : null;
    const sFade = sEnd + dEnd + hold, dFade = 300 * u;               // the words fade out
    const sHand = sFade + dFade + hold;                              // the footer video takes over
    const sFoot = sHand + hold;
    const dFoot = 491 * u;
    const footBox = { width: 510 * u, height: 331 * u, left: (W - 510 * u) / 2, top: (vh - 331 * u) / 2 };
    const sName = sFoot + dFoot + hold;
    const fw = document.querySelector('.foot-word');
    const dName = vh - fw.offsetTop + 10 * u;           // its top starts 10 below the screen
    const sLinks = sName + dName + hold;
    const dLinks = 300 * u;
    const total = sLinks + dLinks + hold;
    space.style.height = `${vh + total}px`;

    // each section's top at the top of the screen (the last one may stop short, at the page's end)
    const secAt = (i) => Math.min(dPage, secs[i] ? secs[i].offsetTop : 0);
    const frames = { framework: 0, thamani: secAt(0), mwelekeo: secAt(1), uhai: secAt(2), uongozi: secAt(3), gallery: gal ? Math.min(dPage, gal.offsetTop) : 0, cta: cta ? Math.min(dPage, cta.offsetTop) : 0, grown: sEnd + dEnd + hold / 2, faded: sHand - hold / 2, end: sFoot - hold / 2, footer: sName - hold / 2, name: sLinks - hold / 2, final: total - hold / 2 };
    window.V2S = { frames };

    tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { start: 0, end: total, scrub: 0.2 },
    });
    // the gallery's ring turns as you scroll: a quarter turn from the moment the gallery's top comes
    // up from the bottom of the screen until the end of the page (at scroll speed, both ways)
    const sGal = gal ? Math.max(0, gal.offsetTop - vh) : 0;
    tl.fromTo(pageParts, { y: 0 }, { y: -dPage, duration: dPage }, 0);
    // the gallery: the first video slides in from the left, the others behind it, from when the gallery's top
    // edge comes up from the bottom of the screen until its middle line is in the middle of the screen; by then
    // the ring is full across the screen (the first video OUT steps right of the middle; power2.out; 2026-11-30,
    // "fully in view at this point"); then it turns on at a steady 1 video per 0.35 screen heights of scroll
    // until the page stops (the about page's pace)
    const bowl = gal && gal.querySelector('.sg-bowl');
    if (bowl && dPage > 0) {
      const rk = parseFloat(getComputedStyle(gal).getPropertyValue('--rk')) || 1;   // build time only
      ringK = u * rk;
      const mid = gal.offsetTop + bowl.parentNode.offsetTop + bowl.offsetTop;      // the middle line on the page
      const halfH = 335 * ringK;                                                  // half the tallest (edge) card
      const s0 = Math.max(0, Math.min(dPage, mid - halfH - vh)), s1 = Math.max(s0 + 1, Math.min(dPage, mid - vh / 2));
      const ringObj = { p: -OUT - 0.01 };
      renderRing(ringObj.p);
      tl.fromTo(ringObj, { p: -OUT - 0.01 }, { p: OUT, duration: s1 - s0, ease: 'power2.out', immediateRender: false, onUpdate: () => renderRing(ringObj.p) }, s0);
      if (dPage > s1) tl.fromTo(ringObj, { p: OUT }, { p: OUT + (dPage - s1) / (0.35 * vh), duration: dPage - s1, immediateRender: false, onUpdate: () => renderRing(ringObj.p) }, s1);
    }
    gsap.set(['.end-video', '.end-bg'], { autoAlpha: 0 });
    if (scBox && fullBox) tl.fromTo(scBox, fromBox, { ...fullBox, duration: dEnd, ease: 'sine.inOut', immediateRender: false }, sEnd);
    tl
      .fromTo(['.sc-pre', '.sc-click'], { autoAlpha: 1 }, { autoAlpha: 0, duration: dFade, ease: 'sine.out', immediateRender: false }, sFade)
      .set('.end-video', { autoAlpha: 1, left: 0, top: 0, width: W, height: vh }, sHand)   // takes over, full screen...
      .set('.sc-box', { autoAlpha: 0 }, sHand)
      .set('.end-bg', { autoAlpha: 1 }, sHand)                       // ...the platinum page under it
      .fromTo('.end-video', { width: W, height: vh, left: 0, top: 0 }, { ...footBox, duration: dFoot, immediateRender: false }, sFoot)
      .fromTo('.foot-word', { y: dName }, { y: 0, duration: dName }, sName)
      .fromTo(['.foot-mail', '.foot-col'], { autoAlpha: 0, y: 40 * u }, { autoAlpha: 1, y: 0, duration: dLinks, ease: 'sine.out' }, sLinks)
      .set({}, {}, total);                               // keeps the timeline as long as the scroll

    // the line elements, the home page's own: they start drawing at the top and end under the
    // rising footer
    if (window.v2BuildLines) window.v2BuildLines(tl, { W, vh, u, small, total, startScroll: 0, endScroll: sEnd });
    // the same lines again over the gallery's black band (2026-11-27): the second layer shows the same
    // slice as the first and is cut to the band's top edge as that edge scrolls up the screen
    const band = document.querySelector('.sg-black');
    const checker = gal ? buildChecker(W, u) : null;
    if (checker) {
      // the transition's progress p (MTM): 0 while its top comes up from the bottom of the screen, 1 once
      // its bottom (the band's edge) has gone off the top; clamped to the page's end, so p always reaches 1
      const p0 = gal.offsetTop + checker.top - vh;
      const p1 = Math.min(dPage, gal.offsetTop + checker.bottom);
      const sync = () => checker.apply(Math.min(1, Math.max(0, (tl.time() - p0) / Math.max(1, p1 - p0))));
      tl.fromTo({ p: 0 }, { p: 0 }, { p: 1, duration: total, onUpdate: sync, immediateRender: false }, 0);
      sync();
      // the black section's own lines (2026-11-27): only once the screen is fully black (the last block in) do they
      // start, drawing in from beyond the screen's sides, and they run on until the footer takes over
      const blackLines = document.querySelector('.lines-black');
      const sBlack = p0 + checker.full * (p1 - p0);                    // the last block appears
      if (blackLines && window.v2BuildLines && sBlack < sEnd) {
        // they enter near the top of "our library of individual skills.": its top on the screen at that moment
        const title = gal.querySelector('.sg-title');
        const enterY = title ? gal.offsetTop + title.offsetTop - Math.min(sBlack, dPage) : undefined;
        window.v2BuildLines(tl, { W, vh, u, small, total, startScroll: sBlack, endScroll: sEnd, svg: blackLines, enterY });
      }
    }

    // the title plays in once its top is 85% of the way up the screen (it moves at scroll speed until the page stops)
    const gTitle = gal && gal.querySelector('.sg-title');
    if (titleTrig) titleTrig.kill();
    if (gTitle && titleLines.length) {
      const at = Math.max(0, Math.min(dPage, gal.offsetTop + gTitle.offsetTop - 0.85 * vh));
      titleTrig = ScrollTrigger.create({ start: at, onEnter: () => titleIn.timeScale(1).play(), onLeaveBack: () => titleIn.timeScale(1.8).reverse() });
    }
    if (logo) logo.attach(tl, { u, vh, oy: Math.max(0, (vh - 982 * u) / 2) });
    if (window.v2RevealLines) window.v2RevealLines(tl, { vh });
    // frame 1's video plays while it shows; the closing video from when it starts rising in
    if (svPlay) svPlay.kill();
    svPlay = ScrollTrigger.create({ start: 0, end: vh,                 // until frame 1 has scrolled away
      onToggle: (self) => (self.isActive ? svVid.play().catch(() => {}) : svVid.pause()) });
    // the call to action's video plays while it is on screen (until the footer has covered it)
    if (ctaPlay) ctaPlay.kill();
    if (cta && ctaVid) ctaPlay = ScrollTrigger.create({ start: Math.max(0, cta.offsetTop - vh), end: sHand,  // until the footer video takes over
      onToggle: (self) => (self.isActive ? ctaVid.play().catch(() => {}) : ctaVid.pause()) });
    // the gallery's videos play while the gallery is on screen
    if (galPlay) galPlay.kill();
    if (gal) galPlay = ScrollTrigger.create({ start: sGal, end: sEnd + dEnd,
      onToggle: (self) => { galOn = self.isActive; syncVideo(); } });
    // each section's box video plays only while its box is on screen
    boxPlays.forEach((t) => t.kill());
    boxPlays = secs.map((s) => {
      const box = s.querySelector('.sv-box'), v = box && box.querySelector('video');
      if (!v) return null;
      const top = s.offsetTop + box.offsetTop;
      return ScrollTrigger.create({ start: Math.max(0, top - vh), end: Math.min(top + box.offsetHeight, sEnd + dEnd),
        onToggle: (self) => (self.isActive ? v.play().catch(() => {}) : v.pause()) });
    }).filter(Boolean);
    if (endPlay) endPlay.kill();
    endPlay = ScrollTrigger.create({ start: sHand,              // the call to action's video, carried on
      onEnter: () => {
        if (ctaVid && ctaVid.readyState > 0 && endVideo.currentSrc === ctaVid.currentSrc) endVideo.currentTime = ctaVid.currentTime;
        endVideo.play().catch(() => {});
      },
      onLeaveBack: () => endVideo.pause() });
  }

  // the running texts' line reveal, as on the home page (../shared-reveal.js, 2026-11-30)
  if (window.v2SplitLines) window.v2SplitLines('.sv-copy, .sv-text');
  build();
  let rz;
  new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { build(); ScrollTrigger.refresh(); }, 100); }).observe(probe);
})();
