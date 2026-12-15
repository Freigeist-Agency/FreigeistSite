// Freigeist v2, the about page (2026-11-29). The same engine as the home and services pages (v2.js,
// services.js): a fixed stage, one GSAP timeline scrubbed by the scroll (timeline time = scroll px),
// Lenis smooth scroll. Shared with them: the line elements (../shared-lines.js), the menu
// (../menu.js), FRED the cursor (../fred.js) and the footer, whose moves and timing below are the
// home page's own (v2.js, "locations -> the hero video" onwards).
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

  // u and the screen height read from the CSS itself (as on the other pages), once per build
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;width:calc(1000 * var(--u));height:var(--vh)';
  document.body.appendChild(probe);
  // the about page's own unit, --au (about.css: the frames span the screen's full width), read the same way;
  // it needs the stage's width (--sw), set before each build
  const probeA = document.createElement('div');
  probeA.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;width:calc(1000 * var(--au));height:0';
  document.body.appendChild(probeA);
  const stageEl = document.querySelector('.stage');
  const measure = () => {
    document.documentElement.style.setProperty('--sw', stageEl.clientWidth + 'px');
    return { u: probe.offsetWidth / 1000, vh: probe.offsetHeight, au: probeA.offsetWidth / 1000 };
  };

  const space = document.querySelector('.scroll-space');
  const logo = window.v2Logo ? window.v2Logo() : null;
  const endVideo = document.querySelector('.end-video');
  const hero = document.querySelector('.ab-hero');
  // the page's pieces move one by one, not as one group: a moving group would cut its words off from
  // what is behind them, and their colour flip (difference) would stop working
  const pageParts = ['.ab-black', '.ab-fred', '.ab-w', '.ab-fred-cap', '.ab-arrow', '.ab-copy', '.ab-ring', '.ab-story-text', '.ab-partners > :not(.ab-pt-set)', '.ab-pt-set > *'];
  const partners = document.querySelector('.ab-partners');
  const story = document.querySelector('.ab-story');
  const storyText = document.querySelector('.ab-story-text');
  let tl, endPlay, wordTriggers = [];

  // ---- Frame 1's words and FRED (2026-11-30) ----
  // "hi," "nice to" "e-meet" "you!" move as the home page's "our. scope." (v2.js wsIntro): each rises out of its own
  // mask, 0.9 s, power4.out, 0.2 s apart, once the loader has finished; scrolling down, each slides up out of
  // its mask (power2.in) as it nears the top of the screen, and comes back in (power4.out) scrolling back up.
  // FRED, his caption and the arrow ease up from below the screen together (power4.out) as the words come in.
  const wordIns = [...document.querySelectorAll('.ab-w .ws-in')];
  const fredSet = document.querySelector('.ab-fred-set');
  gsap.set(wordIns, { yPercent: 105 });
  if (fredSet) gsap.set(fredSet, { y: () => window.innerHeight * 1.1 });
  // (2026-12-09) the words come in on the page loading (not a scroll); once the page is scrolled, the scroll
  // takes them over, so the intro jumps to its end
  function intro() {
    gsap.timeline({ onUpdate() { if ((window.WFM && window.WFM.lenis ? window.WFM.lenis.scroll : window.scrollY) > 0.05 * window.innerHeight) this.progress(1); } })
      .to(wordIns, { yPercent: 0, duration: 0.9, ease: 'power4.out', stagger: 0.2 }, 0)
      .to(fredSet, { y: 0, duration: 1.4, ease: 'power4.out', clearProps: 'transform' }, 0.15);
  }
  // after the loader (../loader.js marks it is-done), or right away without one
  {
    const ld = document.querySelector('.loader');
    if (!ld || ld.classList.contains('is-done')) intro();
    else {
      const mo = new MutationObserver(() => { if (ld.classList.contains('is-done')) { mo.disconnect(); intro(); } });
      mo.observe(ld, { attributes: true, attributeFilter: ['class'] });
    }
  }

  // ---- Frame 2's paragraph, split into words once (the lines are worked out from them at every build) ----
  // As the home page's paragraph reveal (v2.js, ported from mtm-coiffure js/word-reveal.js): one
  // screen-reader copy, the split words hidden from it
  const words = [];
  if (storyText) {
    const sr = document.createElement('p');
    sr.className = 'wr-sr';
    sr.textContent = storyText.textContent.replace(/\s+/g, ' ').trim();
    storyText.parentNode.insertBefore(sr, storyText);
    storyText.setAttribute('aria-hidden', 'true');
    const frag = document.createDocumentFragment();
    storyText.textContent.split(/(\s+)/).forEach((part) => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
      const w = document.createElement('span');
      w.className = 'wr-word';
      w.textContent = part;
      frag.appendChild(w);
      words.push(w);
    });
    storyText.textContent = '';
    storyText.appendChild(frag);
  }

  // ---- Frame 2's ring: the MTM social slider's geometry (mtm-coiffure js/radial-slider.js), turned by the scroll ----
  // A card u steps from the middle sits at theta = u x STEP: x = R sin(theta), z = R (1 - cos(theta)) toward
  // the eye, rotateY(-theta); past 90 degrees it faces away (backface hidden). Fitted to Figma's band (about.css):
  // R 620, STEP 27.5 degrees, in frame units x --u x --rk. Here the cards are a row that starts with the
  // first image: card j (j = 0, 1, 2, ...) sits at u = p - j, so while p is below -OUT nothing shows, and as p
  // grows the first image comes in from the left with the others behind it. M card elements are reused
  // (card j is element j mod M, which shows image j mod M), as many as can show at once.
  const RING = 620, STEP_DEG = 27.5, OUT = 3.4, RAD = Math.PI / 180;
  const cardEls = [...document.querySelectorAll('.ab-card')];
  const M = cardEls.length;
  let ringK = 0;
  function renderRing(p) {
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

  function build() {
    if (tl) { tl.scrollTrigger.kill(); tl.kill(); }
    if (logo) logo.measure();                                        // the logo block: hero block -> navbar (../shared-logo.js)
    gsap.set([...pageParts, '.end-bg', '.end-video', '.foot-word', '.foot-mail', '.foot-col'], { clearProps: 'transform' });
    gsap.set('.end-video', { clearProps: 'width,height,left,top' });

    const { u, vh, au } = measure();
    // the paragraph's own height places the ring under it (about.css --ring-mid); build time only
    if (storyText) document.documentElement.style.setProperty('--story-h', storyText.offsetHeight + 'px');
    const small = matchMedia('(max-width: 767px)').matches;
    const W = document.querySelector('.stage').clientWidth;
    const hold = 40 * u;

    // frame 1 and frame 2 scroll up like a normal page, with one stop: frame 2 holds (H) while the gallery
    // is in the middle of the screen; the page then runs on until the last frame's bottom reaches the bottom of
    // the screen (dPage of page movement in all, taking dPage + H of scroll)
    const last = partners || story || hero;
    const dPage = Math.max(0, last.offsetTop + last.offsetHeight - vh);
    const ring = document.querySelector('.ab-ring');
    const rk = ring ? (parseFloat(getComputedStyle(ring).getPropertyValue('--rk')) || 1) : 1;   // build time only
    ringK = au * rk;
    const bandMid = story ? story.offsetTop + ring.offsetTop : 0;      // the band's middle on the page
    const sC = story ? Math.min(dPage, Math.max(0, bandMid - vh / 2)) : dPage;   // the band in the middle of the screen
    const H = story ? 1.0 * vh : 0;
    // frame 4's image sequence (2026-11-30): a second stop, once the image is fully on screen (its bottom 20 above
    // the screen's bottom); while the page holds still (H2) the images step on, one per 0.12 screen heights
    const seqEl = document.querySelector('.ab-pt-seq');
    const seqImgs = seqEl ? [...seqEl.children] : [];
    const imgBottom = seqEl ? partners.offsetTop + seqEl.offsetTop + seqEl.offsetHeight : 0;
    const pS = seqEl ? Math.max(0, Math.min(dPage, imgBottom - vh + 20 * u)) : dPage;
    const H2 = seqImgs.length > 1 ? seqImgs.length * 0.12 * vh : 0;
    // the stops in page movement: [where, how long]; scrollAt turns page movement into scroll
    const holds = [[sC, H], [pS, H2]].filter(([, d]) => d > 0).sort((a, b) => a[0] - b[0]);
    const scrollAt = (pageY) => pageY + holds.reduce((s, [at, d]) => s + (pageY > at ? d : 0), 0);
    const HH = holds.reduce((s, [, d]) => s + d, 0);
    // then the footer, as on the home page: the hero's video rises over the page (it stays put), shrinks
    // into its box on the platinum page (Figma 49:208), the name rises in (49:294), the email and link
    // columns fade in, rising a little (49:282)
    const sEnd = dPage + HH + hold;
    const dEnd = vh;
    const sFoot = sEnd + dEnd + hold;
    const dFoot = 491 * u;
    const footBox = { width: 510 * u, height: 331 * u, left: (W - 510 * u) / 2, top: (vh - 331 * u) / 2 };
    const sName = sFoot + dFoot + hold;
    const fw = document.querySelector('.foot-word');
    const dName = vh - fw.offsetTop + 10 * u;           // its top starts 10 below the screen
    const sLinks = sName + dName + hold;
    const dLinks = 300 * u;
    const total = sLinks + dLinks + hold;
    space.style.height = `${vh + total}px`;

    const frames = { hello: 0, story: sC + 0.5 * H, end: sFoot - hold / 2, footer: sName - hold / 2, name: sLinks - hold / 2, final: total - hold / 2, partners: partners ? scrollAt(Math.min(dPage, partners.offsetTop)) : 0, sequence: scrollAt(pS) + H2 / 2 };
    window.V2A = { frames };

    tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { start: 0, end: total, scrub: 0.2 },
    });
    // the page moves at scroll speed between the stops
    {
      let from = 0, first = true;
      [...holds.map(([at]) => at), dPage].forEach((to) => {
        to = Math.min(dPage, to);
        if (to > from) {
          tl.fromTo(pageParts, { y: -from }, { y: -to, duration: to - from, immediateRender: first }, scrollAt(from) + (from > 0 && holds.some(([at]) => at === from) ? holds.find(([at]) => at === from)[1] : 0));
          first = false;
        }
        from = Math.max(from, to);
      });
      if (first) gsap.set(pageParts, { y: 0 });
    }
    // the image sequence steps on during its stop (scrolling back steps back)
    if (seqImgs.length > 1) {
      const seq = { i: 0 };
      let shown = 0;
      const show = () => {
        const k = Math.min(seqImgs.length - 1, Math.max(0, Math.floor(seq.i)));
        if (k !== shown) { seqImgs[shown].classList.remove('is-on'); seqImgs[k].classList.add('is-on'); shown = k; }
      };
      seqImgs.forEach((im, k) => im.classList.toggle('is-on', k === 0));
      tl.fromTo(seq, { i: 0 }, { i: seqImgs.length - 0.001, duration: H2, immediateRender: false, onUpdate: show }, scrollAt(pS));
    }
    tl.fromTo(['.end-bg', '.end-video'], { y: dEnd }, { y: 0, duration: dEnd }, sEnd)
      .fromTo('.end-video', { width: W, height: vh, left: 0, top: 0 }, { ...footBox, duration: dFoot, immediateRender: false }, sFoot)
      .fromTo('.foot-word', { y: dName }, { y: 0, duration: dName }, sName)
      .fromTo(['.foot-mail', '.foot-col'], { autoAlpha: 0, y: 40 * u }, { autoAlpha: 1, y: 0, duration: dLinks, ease: 'sine.out' }, sLinks)
      .set({}, {}, total);                               // keeps the timeline as long as the scroll

    // ---- frame 2's choreography ----
    // the paragraph fills in word by word (../shared-reveal.js v2FillWords, 2026-11-30) as it comes up the screen, from
    // its first line at 85% of the screen until its last line is at 55%. (2026-12-14) The ring stands under it, so it
    // comes after: as on the services page's former gallery, the first image slides in from the left, the others behind
    // it, while the ring comes up the screen (power2.out), full across by the time it is in the middle; from then on it
    // turns at a steady 1 image per 0.35 screen heights of scroll, through the stop and while it scrolls away.
    if (story && words.length) {
      const fs = parseFloat(getComputedStyle(storyText).fontSize);
      const lines = [];
      words.forEach((w) => {
        const mid = w.offsetTop + w.offsetHeight / 2, l = lines[lines.length - 1];
        if (!l || Math.abs(mid - l.mid) > 0.4 * fs) lines.push({ mid, words: [w] }); else l.words.push(w);
      });
      const textTop = story.offsetTop + storyText.offsetTop;
      const t0 = Math.max(0, Math.min(sC, textTop + lines[0].mid - 0.85 * vh));   // the first line on the page at 85%
      const t1 = Math.max(t0 + 1, Math.min(sC, textTop + lines[lines.length - 1].mid - 0.55 * vh));   // the last line at 55%: complete
      if (window.v2FillWords) window.v2FillWords(tl, words, t0, t1);
      // the ring's tallest cards come up from the bottom of the screen at sSlide; its middle is at the screen's at eSlide
      const sSlide = Math.max(0, Math.min(sC - 1, bandMid - 234 * ringK - vh)), eSlide = sC;
      const ringEnd = scrollAt(dPage);                                                  // the frame's bottom at the screen's
      const rate = 1 / (0.35 * vh);
      const ringObj = { p: -OUT - 0.01 };
      renderRing(ringObj.p);
      tl.fromTo(ringObj, { p: -OUT - 0.01 }, { p: OUT, duration: eSlide - sSlide, ease: 'power2.out', immediateRender: false, onUpdate: () => renderRing(ringObj.p) }, sSlide)
        .fromTo(ringObj, { p: OUT }, { p: OUT + (ringEnd - eSlide) * rate, duration: ringEnd - eSlide, immediateRender: false, onUpdate: () => renderRing(ringObj.p) }, eSlide);
      frames.storyText = t1;
    }

    const onUpdates = [];                                             // (all run on the timeline's every update)
    // the line elements, the home page's own: drawing from the top, white on the black, ending under
    // the rising footer
    // 2026-11-30: two sets. The first stops at the black page's end (under the ring): it is cut
    // off at that edge as it scrolls up the screen; the second starts at the middle of the partners section
    // ("all of our partners ..."): its lines enter at that line once it has come up to 85% of the screen (as
    // the services page's black section, shared-lines.js enterY), only show below it, and run on under the
    // rising footer. Both cuts follow the page's own move (GSAP's value, nothing measured per frame).
    const lines1 = document.querySelector('svg.lines:not(.lines-2)'), lines2 = document.querySelector('.lines-2');
    const blackEl = document.querySelector('.ab-black');
    const blackEnd = story ? story.offsetTop + story.offsetHeight : null;
    const pMid = partners ? partners.offsetTop + partners.offsetHeight / 2 : null;
    const two = !!(lines2 && blackEnd !== null && pMid !== null);
    const end1 = two ? scrollAt(Math.min(dPage, blackEnd)) : sEnd + dEnd;
    if (window.v2BuildLines) window.v2BuildLines(tl, { W, vh, u, small, total, startScroll: 0, endScroll: end1 });
    if (window.v2BuildLines && two) {
      const p2 = Math.max(0, Math.min(dPage, pMid - 0.85 * vh));                // page move when the middle is at 85%
      window.v2BuildLines(tl, { W, vh, u, small, total, startScroll: scrollAt(p2), endScroll: sEnd + dEnd, svg: lines2, enterY: pMid - p2 });
    }
    if (two) {
      let c1 = '', c2 = '';
      const cut = () => {
        const y = gsap.getProperty(blackEl, 'y') || 0;                         // the page's move (negative)
        const e1 = blackEnd + y, e2 = pMid + y;                                 // the two edges on the screen
        const v1 = e1 >= vh ? 'none' : 'inset(0 0 ' + Math.min(vh, vh - e1).toFixed(1) + 'px 0)';
        const v2 = e2 <= 0 ? 'none' : 'inset(' + Math.min(vh, e2).toFixed(1) + 'px 0 0 0)';
        if (v1 !== c1) { c1 = v1; lines1.style.clipPath = v1; const d1 = document.querySelector('.lines-dark'); if (d1) d1.style.clipPath = v1; }   // (2026-12-15: and its copy for dark backgrounds)
        if (v2 !== c2) { c2 = v2; lines2.style.clipPath = v2; }
      };
      onUpdates.push(cut);
      cut();
    }
    if (onUpdates.length) tl.eventCallback('onUpdate', () => onUpdates.forEach((f) => f()));

    if (logo) logo.attach(tl, { u, vh, oy: Math.max(0, (vh - 982 * u) / 2) });
    if (window.v2RevealLines) window.v2RevealLines(tl, { vh });
    // the closing video plays only from the moment it starts rising into view
    // each word leaves as its top nears the top of the screen (12% down), but not before a tenth of a screen
    // of scroll (the page moves at scroll speed here, before frame 2's stop)
    // (2026-12-09) on the scroll, not on a timer (fast scrolling broke it): out over 15% of a screen
    wordIns.forEach((w) => {
      const word = w.closest('.ab-w');
      const at = Math.max(0.1 * vh, word.offsetTop - 0.12 * vh);
      tl.fromTo(w, { yPercent: 0 }, { yPercent: -105, duration: 0.15 * vh, ease: 'power2.in', immediateRender: false }, at);
    });
    if (endPlay) endPlay.kill();
    endPlay = ScrollTrigger.create({ start: sEnd,
      onEnter: () => endVideo.play().catch(() => {}),
      onLeaveBack: () => endVideo.pause() });
  }

  // the running texts' line reveal, as on the home page (../shared-reveal.js, 2026-11-30)
  if (window.v2SplitLines) window.v2SplitLines('.ab-copy, .ab-pt-text');
  // (2026-12-14) only when a size really changed: the observer also fires once as it starts, which built it all twice
  const sizes = () => [probe.offsetWidth, probe.offsetHeight, stageEl.clientWidth].join();
  build();
  let rz, built = sizes();
  const ro = new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { const s = sizes(); if (s === built) return; built = s; build(); ScrollTrigger.refresh(); }, 100); });
  ro.observe(probe); ro.observe(stageEl);   // (the stage too: a wider screen at the same height keeps --u but not --au)
})();
