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
  const pageParts = ['.ab-black', '.ab-fred', '.ab-w', '.ab-fred-cap', '.ab-arrow', '.ab-copy', '.ab-ring', '.ab-story-text', '.ab-team > :not(.ab-team-lines):not(.ab-team-set)', '.ab-team-set > *', '.ab-partners > :not(.ab-pt-set)', '.ab-pt-set > *'];
  const partners = document.querySelector('.ab-partners');
  const team = document.querySelector('.ab-team');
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
  function intro() {
    gsap.timeline()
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
  const wordOut = (w) => gsap.to(w, { yPercent: -105, duration: 0.6, ease: 'power2.in', overwrite: true });
  const wordIn = (w) => gsap.to(w, { yPercent: 0, duration: 0.9, ease: 'power4.out', overwrite: true });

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
    gsap.set('.ab-team-zoom', { clearProps: 'scale' });
    gsap.set([...pageParts, '.end-bg', '.end-video', '.foot-word', '.foot-mail', '.foot-col'], { clearProps: 'transform' });
    // the story text is centred on the band's middle line (about.css): half its height up, kept by GSAP with the
    // page's moves (GSAP turns the CSS translate off once it moves an element)
    if (storyText) gsap.set(storyText, { yPercent: -50 });
    gsap.set('.end-video', { clearProps: 'width,height,left,top' });

    const { u, vh, au } = measure();
    const small = matchMedia('(max-width: 767px)').matches;
    const W = document.querySelector('.stage').clientWidth;
    const hold = 40 * u;

    // frame 1 and frame 2 scroll up like a normal page, with one stop: frame 2 holds (H) while the gallery's
    // band is in the middle of the screen; the page then runs on until frame 2's bottom reaches the bottom of
    // the screen (dPage of page movement in all, taking dPage + H of scroll)
    const last = partners || team || story || hero;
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
    // 2026-11-30: the paragraph fills in word by word (../shared-reveal.js v2FillWords, the cofounder's reference
    // recording; it was a line-by-line rise), from when its first line comes up past 85% of the screen until the
    // hold is 60% through. While the fill runs through the last two lines the first image slides in from the
    // left to the middle (power2.out); from then on the ring turns at a steady 1 image per 0.35 screen heights
    // of scroll, through the hold and while the frame scrolls away.
    if (story && words.length) {
      const fs = parseFloat(getComputedStyle(storyText).fontSize);
      const lines = [];
      words.forEach((w) => {
        const mid = w.offsetTop + w.offsetHeight / 2, l = lines[lines.length - 1];
        if (!l || Math.abs(mid - l.mid) > 0.4 * fs) lines.push({ mid, words: [w] }); else l.words.push(w);
      });
      const textTop = story.offsetTop + storyText.offsetTop - storyText.offsetHeight / 2;   // (centred: translate -50%)
      const t0 = Math.max(0, Math.min(sC, textTop + lines[0].mid - 0.85 * vh));   // the first line on the page at 85%
      const t1 = sC + 0.6 * H;                                                    // the fill is complete
      const step = window.v2FillWords ? window.v2FillWords(tl, words, t0, t1) || 0 : 0;
      const before = lines.length > 2 ? lines.slice(0, -2).reduce((s, l) => s + l.words.length, 0) : 0;
      // the first image: from out of sight on the left (p = -OUT) to the middle (p = 0) over the last two lines
      const sSlide = Math.min(t1 - 1, t0 + before * step), eSlide = t1;
      const ringEnd = scrollAt(dPage);                                                  // the frame's bottom at the screen's
      const rate = 1 / (0.35 * vh);
      const ringObj = { p: -OUT - 0.01 };
      renderRing(ringObj.p);
      tl.fromTo(ringObj, { p: -OUT - 0.01 }, { p: 0, duration: eSlide - sSlide, ease: 'power2.out', immediateRender: false, onUpdate: () => renderRing(ringObj.p) }, sSlide)
        .fromTo(ringObj, { p: 0 }, { p: (ringEnd - eSlide) * rate, duration: ringEnd - eSlide, immediateRender: false, onUpdate: () => renderRing(ringObj.p) }, eSlide);
      frames.storyText = t1;
    }

    // ---- frame 3: the photo (and its dots) zooms from 95% to 102% as the frame scrolls in, from its top
    // at the bottom of the screen to its top at the top (or as far as the page goes) ----
    if (team) {
      const z0 = scrollAt(Math.max(0, Math.min(dPage, team.offsetTop - vh)));
      const z1 = scrollAt(Math.max(0, Math.min(dPage, team.offsetTop)));
      tl.fromTo('.ab-team-zoom', { scale: 0.95 }, { scale: 1.02, duration: Math.max(1, z1 - z0), ease: 'none', immediateRender: true }, z0);
      frames.team = z1;
    }

    // the lines over the team photo (2026-11-29): the same lines, shown only inside the photo's box as it
    // crosses the screen (its top on the page and height measured here; per update only gsap's own value)
    const onUpdates = [];                                             // (all run on the timeline's every update)
    const teamLines = team && team.querySelector('.ab-team-lines');
    const photoClip = team && team.querySelector('.ab-team-clip-photo');
    if (teamLines && photoClip) {
      const top0 = team.offsetTop + photoClip.offsetTop, hClip = photoClip.offsetHeight;
      let last = '', lastVB = '';
      const mainLines = document.querySelector('svg.lines');
      const clipLines = () => {
        const vb = mainLines.getAttribute('viewBox');                  // the page's lines slide their view with the scroll
        if (vb !== lastVB) { lastVB = vb; teamLines.setAttribute('viewBox', vb); }
        const top = top0 + (gsap.getProperty(photoClip, 'y') || 0), bottom = top + hClip;
        const v = bottom <= 0 || top >= vh ? 'inset(100% 0 0 0)' : 'inset(' + Math.max(0, top).toFixed(1) + 'px 0 ' + Math.max(0, vh - bottom).toFixed(1) + 'px 0)';
        if (v !== last) { last = v; teamLines.style.clipPath = v; }
      };
      onUpdates.push(clipLines);
      clipLines();
    }

    // the line elements, the home page's own: drawing from the top, white on the black, ending under
    // the rising footer
    // 2026-11-30: two sets. The first stops at the team section's end ("click the other ghost's dot ..."): it is cut
    // off at that edge as it scrolls up the screen; the second starts at the middle of the partners section
    // ("all of our partners ..."): its lines enter at that line once it has come up to 85% of the screen (as
    // the services page's black section, shared-lines.js enterY), only show below it, and run on under the
    // rising footer. Both cuts follow the page's own move (GSAP's value, nothing measured per frame).
    const lines1 = document.querySelector('svg.lines:not(.lines-2)'), lines2 = document.querySelector('.lines-2');
    const blackEl = document.querySelector('.ab-black');
    const teamEnd = team ? team.offsetTop + team.offsetHeight : null;
    const pMid = partners ? partners.offsetTop + partners.offsetHeight / 2 : null;
    const two = !!(lines2 && teamEnd !== null && pMid !== null);
    const end1 = two ? scrollAt(Math.min(dPage, teamEnd)) : sEnd + dEnd;
    if (window.v2BuildLines) window.v2BuildLines(tl, { W, vh, u, small, total, startScroll: 0, endScroll: end1 });
    if (window.v2BuildLines && two) {
      const p2 = Math.max(0, Math.min(dPage, pMid - 0.85 * vh));                // page move when the middle is at 85%
      window.v2BuildLines(tl, { W, vh, u, small, total, startScroll: scrollAt(p2), endScroll: sEnd + dEnd, svg: lines2, enterY: pMid - p2 });
    }
    if (two) {
      let c1 = '', c2 = '';
      const cut = () => {
        const y = gsap.getProperty(blackEl, 'y') || 0;                         // the page's move (negative)
        const e1 = teamEnd + y, e2 = pMid + y;                                 // the two edges on the screen
        const v1 = e1 >= vh ? 'none' : 'inset(0 0 ' + Math.min(vh, vh - e1).toFixed(1) + 'px 0)';
        const v2 = e2 <= 0 ? 'none' : 'inset(' + Math.min(vh, e2).toFixed(1) + 'px 0 0 0)';
        if (v1 !== c1) { c1 = v1; lines1.style.clipPath = v1; }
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
    wordTriggers.forEach((t) => t.kill());
    wordTriggers = wordIns.map((w) => {
      const word = w.closest('.ab-w');
      const at = Math.max(0.1 * vh, word.offsetTop - 0.12 * vh);
      return ScrollTrigger.create({ start: at, onEnter: () => wordOut(w), onLeaveBack: () => wordIn(w) });
    });
    if (endPlay) endPlay.kill();
    endPlay = ScrollTrigger.create({ start: sEnd,
      onEnter: () => endVideo.play().catch(() => {}),
      onLeaveBack: () => endVideo.pause() });
  }

  // the running texts' line reveal, as on the home page (../shared-reveal.js, 2026-11-30)
  if (window.v2SplitLines) window.v2SplitLines('.ab-copy, .ab-pt-text');
  build();
  let rz;
  const ro = new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(() => { build(); ScrollTrigger.refresh(); }, 100); });
  ro.observe(probe); ro.observe(stageEl);   // (the stage too: a wider screen at the same height keeps --u but not --au)
})();

// ---- Frame 3's dots (Figma 236:35 -> 239:61, 2026-11-29): no animation library needed, so they work without
// motion too. A click on a dot (a tap on phones) shows that person in the middle in place of "up here!!"
// and fits Figma's arrow 4 from the dot to them; clicking the same dot again, or Escape, closes it. The
// arrow: Figma's own drawing (in its own 439.9 x 465.8 units, from its start S to its tip E), turned, sized
// and if need be mirrored so that S sits by the dot (28.6 from its middle, as in Figma) and E at the top
// corner of the person's name nearest the dot (Figma: 66.5 left of the middle, 2 below the top), or under
// the person for the dots below them; mirrored so that its bend is on its upper side. Measured on click.
(() => {
  const team = document.querySelector('.ab-team');
  if (!team) return;
  const layer = team.querySelector('.ab-team-dots'), svg = team.querySelector('.ab-team-line'), info = team.querySelector('.ab-team-info');
  const dots = [...team.querySelectorAll('.ab-dot')], people = [...team.querySelectorAll('.ab-person')];
  const S = [0.92, 465.6], E = [439.6, 47.2], APEX = [224, 15];
  let open = null;
  // where an element's middle / box is, in the dots layer's own (unscaled) pixels
  const boxIn = (el) => {
    let x = 0, y = 0, n = el;
    while (n && n !== team) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    return { x: x - layer.offsetLeft, y: y - layer.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
  };
  function fit(dot, person) {
    const W = layer.offsetWidth, Hh = layer.offsetHeight;
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + Hh);
    const d = boxIn(dot), p = boxIn(person), name = person.querySelector('.ab-pname');
    const dx = d.x, dy = d.y;                                          // (a dot is placed by its middle: translate -50%)
    const cx = p.x + p.w / 2, below = dy > p.y + p.h;
    const k = name ? parseFloat(getComputedStyle(name).fontSize) / 64 : 1;   // px per Figma px (the name is 64)
    const bx = cx + (dx < cx ? -1 : 1) * 66.5 * k;
    const by = below ? p.y + p.h + 8 * k : p.y + 2 * k;
    const len = Math.hypot(bx - dx, by - dy) || 1;
    const ax = dx + (bx - dx) / len * 28.6 * k, ay = dy + (by - dy) / len * 28.6 * k;
    // the similarity S -> A, E -> B, with or without a mirror across S-E first
    const vx = E[0] - S[0], vy = E[1] - S[1], wx = bx - ax, wy = by - ay;
    const s = Math.hypot(wx, wy) / Math.hypot(vx, vy);
    const rot = Math.atan2(wy, wx) - Math.atan2(vy, vx);
    const mat = (mirror) => {
      // m = R(rot) * s * F, F = the mirror across the line along v (or none); then translate S -> A
      const al = Math.atan2(vy, vx), c2 = Math.cos(2 * al), s2 = Math.sin(2 * al);
      const F = mirror ? [c2, s2, s2, -c2] : [1, 0, 0, 1];
      const cr = Math.cos(rot) * s, sr = Math.sin(rot) * s;
      const a = cr * F[0] - sr * F[2], b = sr * F[0] + cr * F[2], c = cr * F[1] - sr * F[3], dd = sr * F[1] + cr * F[3];
      const e = ax - (a * S[0] + c * S[1]), f = ay - (b * S[0] + dd * S[1]);
      return [a, b, c, dd, e, f];
    };
    const apexY = (m) => m[1] * APEX[0] + m[3] * APEX[1] + m[5];
    const m0 = mat(false), m1 = mat(true);
    const m = apexY(m0) <= apexY(m1) ? m0 : m1;
    svg.querySelector('path').setAttribute('transform', 'matrix(' + m.map((v) => v.toFixed(4)).join(' ') + ')');
  }
  function show(id) {
    open = id;
    team.classList.toggle('has-person', !!id);
    dots.forEach((b) => b.setAttribute('aria-expanded', String(b.dataset.person === id)));
    people.forEach((p) => {
      const on = p.dataset.person === id;
      if (on) p.hidden = false;
      p.classList.toggle('is-on', on);
      if (!on) p.hidden = true;
    });
    const dot = dots.find((b) => b.dataset.person === id), person = people.find((p) => p.dataset.person === id);
    if (dot && person) { fit(dot, person); svg.classList.add('is-on'); } else svg.classList.remove('is-on');
  }
  dots.forEach((b) => b.addEventListener('click', () => show(open === b.dataset.person ? null : b.dataset.person)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && open) show(null); });
  // the page's layout changes with the screen: fit the arrow again
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (open) show(open); }, 150); });
})();
