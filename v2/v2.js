// Freigeist v2 motion. One Figma frame = one screen: the stage is fixed, and scrolling moves
// it from one frame to the next. Distances are Figma pixels times u (see v2.css).
(() => {
  if (!window.gsap || !window.ScrollTrigger) return;   // fail open: the page scrolls as a static layout

  // ---- base setup (webflow-motion Tier 0) ----
  gsap.registerPlugin(ScrollTrigger);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // fine: a mouse (FRED, the ghost cursor in fred.js, reads it, as on the live homepage)
  window.WFM = { reduced, fine: matchMedia('(pointer: fine)').matches, lenis: null };
  let rt; window.WFM.refresh = () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 200); };
  addEventListener('load', () => ScrollTrigger.refresh());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());

  const video = document.querySelector('.bg-video');
  if (reduced) {                       // no moving background, no frame choreography
    if (video) { video.removeAttribute('autoplay'); video.pause(); }
    return;
  }

  if (window.Lenis) {
    const lenis = new Lenis({ syncTouch: false });   // touch keeps the phone's own scrolling
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    window.WFM.lenis = lenis;
  }

  document.documentElement.classList.add('motion');

  // Extra parts of the locations frame that only some pages have (/globe: its background and the
  // day / night switch). They move with the rest of the locations frame; /v2 has none of them.
  const locExtras = ['.loc-bg', '.loc-mode'].filter((s) => document.querySelector(s));

  // Read u and the screen height from the CSS itself, so JS and CSS can never disagree.
  // Measured once per build, never inside an animation frame. The height is --vh (v2.css): the small
  // viewport on computers, the dynamic one on phones and tablets (2026-11-30), so the page is rebuilt for the
  // address bar sliding in and out there and full-screen pieces always reach the bottom of the screen.
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;width:calc(1000 * var(--u));height:var(--vh)';
  document.body.appendChild(probe);
  const measure = () => {
    const u = probe.offsetWidth / 1000, vh = probe.offsetHeight;
    return { u, vh, oy: Math.max(0, (vh - 982 * u) / 2) };
  };

  const space = document.querySelector('.scroll-space');
  const we = ['.we-word', '.we-list'];
  // the featured projects; read again on every build, since "show more" adds cards (2026-11-22)
  let projs, names, tags;
  const readProjects = () => {
    projs = [...document.querySelectorAll('.proj')];
    names = [...document.querySelectorAll('.proj-name')];
    tags = [...document.querySelectorAll('.proj-tags')];
  };
  readProjects();

  // Where a project sits, in Figma pixels, n places from the one in focus:
  // n = 0 is the big card; n > 0 the strips below (coming), n < 0 the strips above (seen).
  // Each project is a full card; a strip is a 13-high slice through the card's middle, cut
  // to the strip width, moved to its strip spot. Same numbers as the .proj rules in v2.css.
  const PROJ = {
    big:   { x: 206, y: 168, w: 1105, h: 642, stripX: 392, stripW: 729, below: 823 },   // Figma 138:215 / 140:364
    small: { x: 20,  y: 168, w: 780,  h: 453, stripX: 20,  stripW: 780, below: 720 },   // phone layout
  };
  const STRIP_H = 13, PITCH = 26;
  function projState(n, P, u) {
    if (n === 0) return { clipPath: 'inset(0px 0px 0px 0px)', y: 0 };
    const top = (P.h - STRIP_H) / 2;                                // slice through the middle
    const left = P.stripX - P.x, right = (P.x + P.w) - (P.stripX + P.stripW);
    const stripY = n > 0 ? P.below + PITCH * (n - 1)                // below: first 13 under the card
                         : P.y - PITCH * -n;                        // above: 26 apart, nearest first
    return { clipPath: `inset(${top * u}px ${right * u}px ${top * u}px ${left * u}px)`, y: (stripY - P.y - top) * u };
  }
  const track = document.querySelector('.featured-track');
  const firstCopy = track.querySelector('.featured-copy');
  let tl, stLineTriggers = [], marquee, logoRun, logoPlay, logosAway, skillTriggers = [], wsLive, ctaPlay, endPlay, stPlay, osPlay, wsPlay, projPlays = [];
  const stVid = document.querySelector('.st-vid');
  const ctaVideo = document.querySelector('.cta-video video');
  const endVideo = document.querySelector('.end-video');

  // "featured work." endless carousel, left to right. Enough copies to cover the screen plus
  // one, and the track slides from -1 copy to 0 and repeats, so the seam is never seen.
  // Speed: 120 Figma pixels a second, so it scales with the screen like everything else.
  function buildMarquee(u, W) {
    if (marquee) marquee.kill();
    track.querySelectorAll('.featured-copy:not(:first-child)').forEach((c) => c.remove());
    const copyW = firstCopy.offsetWidth;                            // measured once per build
    const copies = Math.ceil(W / copyW) + 1;
    for (let i = 0; i < copies; i++) track.appendChild(firstCopy.cloneNode(true));
    marquee = gsap.fromTo(track, { x: -copyW }, { x: 0, duration: copyW / (120 * u), ease: 'none', repeat: -1 });
  }

  // ---- The hero's logo block -> the navbar's left element (Figma frame 12 -> Nav 63:394) ----
  // Both shapes are the same outline (a white block with the icon cut in at the bottom), only
  // shorter in the nav: 491 x 208 -> 491 x 50, the icon smaller and at the left. Their paths have
  // the same commands, number for number, so the morph eases every number from one to the
  // other; the block also moves from its hero spot (-10) to the screen's edge (0).
  const LOGO_NAV = 'M491 50H62.6738L60.5615 28.0742L60.5254 27.6943L60.249 27.4365L50.6318 18.4453L50.1553 18L49.4854 18.1631L27.4043 23.5283L26.8457 23.6641L26.5068 24.2354L11.2227 50H0V0H491V50ZM58.6934 28.5869C58.7739 30.6143 59.1595 40.3198 59.5439 50H17.9385L28.7334 26.0488C29.9322 25.743 48.3271 21.0498 49.4717 20.7578C50.3781 21.5273 58.1634 28.137 58.6934 28.5869ZM48.1455 43.7949L55.5469 40.8955V35.376L48.1455 43.7949ZM32.8896 38.6484L44.6562 43.418L34.8105 31.9072L32.8896 38.6484Z';
  const logoSvg = document.querySelector('.logo-block');
  const logoPath = logoSvg.querySelector('path');
  const NUM = /-?\d*\.?\d+(?:e-?\d+)?/g;
  const LOGO_HERO = logoPath.getAttribute('d');
  const logoHero = LOGO_HERO.match(NUM).map(Number), logoB = LOGO_NAV.match(NUM).map(Number);
  // which of the path's numbers are heights (y): pairs after M / L / C, every number after V
  const logoIsY = (() => {
    const mask = []; let cmd = '', k = 0;
    LOGO_HERO.replace(/([MLHVCZ])|(-?d*.?d+(?:e-?d+)?)/g, (m, c, num) => {
      if (c) { cmd = c; k = 0; return m; }
      mask.push(cmd === 'V' || ((cmd === 'M' || cmd === 'L' || cmd === 'C') && k % 2 === 1)); k++; return m;
    });
    return mask;
  })();
  // The block's starting height in its 491-wide units (Figma: 208). setLogoStart can make it taller
  // with its top edge kept and the icon still cut into its bottom edge.
  let logoH0 = 208, logoA = logoHero;
  const setLogoStart = (h0) => { logoH0 = h0; logoA = logoHero.map((v, i) => (logoIsY[i] && v !== 0 ? v + h0 - 208 : v)); };
  const logoParts = logoPath.getAttribute('d').split(NUM);           // the commands between the numbers
  const logoMorph = { t: 0 };
  let lastLogoT = -1, logoW = 491, logoLeft = 0;                                   // logoW: measured in build()
  function drawLogo() {
    const t = logoMorph.t;
    if (t === lastLogoT) return;
    lastLogoT = t;
    let d = logoParts[0];
    for (let i = 0; i < logoA.length; i++) d += +(logoA[i] + (logoB[i] - logoA[i]) * t).toFixed(3) + logoParts[i + 1];
    logoPath.setAttribute('d', d);
    logoSvg.setAttribute('viewBox', `0 0 491 ${(logoH0 + (50 - logoH0) * t).toFixed(3)}`);
    logoSvg.style.transform = t ? `translateX(${-logoLeft * t}px)` : '';   // from its hero spot to the screen's edge
  }

  // ---- The brand guidelines' line elements: shared-lines.js (the same on every v2 page) ----
  const buildLines = (o) => window.v2BuildLines && window.v2BuildLines(tl, o);

  // ---- Paragraph line reveal, ported from mtm-coiffure (js/word-reveal.js; 2026-11-20) ----
  // Same motion values: each line rises 0.6em and fades in with a back.out(1.7) pop, line by
  // line, scrubbed by scroll (so scrolling back up hides it again). MTM times a line from its
  // place on the page; here the stage is fixed and the paragraphs move on the timeline, so a
  // line's window opens when the line itself is on screen during its paragraph's entrance
  // (found by sampling that entrance at build time, never while scrolling), and every line is
  // in by the time the paragraph reaches its spot. A line never starts before the one above it.
  const LINE_FROM_Y = 0.6 /* em */, LINE_EASE = 'back.out(1.7)';
  const ENTER_MARGIN_VH = 0.03, LINE_SPAN_VH = 0.2, MIN_SPAN_VH = 0.03;
  const REVEAL = ['.st-copy'];   // running text only (2026-11-30: .ab-text fills word by word instead, below)
  const paras = [];                                        // { el, words: [span] }
  function splitParagraphs() {
    REVEAL.forEach((sel) => {
      const el = document.querySelector(sel);
      if (!el || el.__split) return;
      el.__split = true;
      // one screen-reader copy, read once and normally; the split words are hidden from it
      const sr = document.createElement('p');
      sr.className = 'wr-sr';
      sr.textContent = el.textContent.replace(/\s+/g, ' ').trim();
      el.parentNode.insertBefore(sr, el);
      el.setAttribute('aria-hidden', 'true');
      const words = [];
      const split = (node) => [...node.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.nodeValue.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
            part.match(/[^-]+-?|-/g).forEach((piece) => {        // a line may break after a hyphen
              const w = document.createElement('span');
              w.className = 'wr-word';
              w.textContent = piece;
              frag.appendChild(w);
              words.push(w);
            });
          });
          node.replaceChild(frag, n);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') split(n);
      });
      split(el);
      paras.push({ el, words });
    });
  }
  function lineReveal(vh) {
    const now = tl.time();
    const margin = ENTER_MARGIN_VH * vh, span = LINE_SPAN_VH * vh, minSpan = MIN_SPAN_VH * vh;
    // (2026-12-14: every measurement first, the writing after it, in pixels; see ../shared-reveal.js)
    const all = paras.flatMap((p) => p.words);
    all.forEach((w) => gsap.getProperty(w, 'y'));
    const plans = paras.map(({ el, words }) => {
      // the words grouped into the lines the browser laid them out on (offsets ignore transforms)
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const lines = [];
      words.forEach((w) => {
        const mid = w.offsetTop + w.offsetHeight / 2;
        const last = lines[lines.length - 1];
        if (!last || Math.abs(mid - last.mid) > 0.4 * fs) lines.push({ mid, top: w.offsetTop, bottom: w.offsetTop + w.offsetHeight, words: [w] });
        else { last.words.push(w); last.bottom = Math.max(last.bottom, w.offsetTop + w.offsetHeight); }
      });
      // its entrance: the first of its tweens that ends with it on the screen (on a phone the
      // halved gap can already show its top edge as that tween starts); none if it is on
      // screen from the very start
      const onScreen = (t) => { tl.time(t); const r = el.getBoundingClientRect(); return r.top < vh && r.bottom > 0; };
      const tweens = tl.getTweensOf(el).sort((a, b) => a.startTime() - b.startTime());
      const entry = onScreen(0) ? null : tweens.find((tw) => onScreen(tw.endTime()));
      return { el, fs, lines, entry };
    });
    gsap.set(all, { y: 0, opacity: 1 });
    plans.forEach(({ el, fs, lines, entry }) => {
      if (!entry) return;                                  // on screen from the start: left plain
      const a = entry.startTime(), b = entry.endTime(), N = 40;
      const open = lines.map(() => b);
      for (let i = 0; i <= N; i++) {
        const t = a + ((b - a) * i) / N;
        tl.time(t);
        const r = el.getBoundingClientRect(), k = r.height / el.offsetHeight;   // k: its scale
        lines.forEach((ln, j) => {
          if (open[j] < b || t >= b) return;
          const top = r.top + ln.top * k, bottom = r.top + ln.bottom * k;
          if (top >= 0 && bottom + 0.6 * fs * k <= vh - margin) open[j] = t;   // the whole (shifted) line is on screen
        });
      }
      // a line starts at least one line-height of scroll after the one above it: on MTM's page
      // that spacing comes from the page scrolling; here it also keeps the top-first order for
      // paragraphs that come in from above (their lower lines reach the screen first)
      const k = el.getBoundingClientRect().height / el.offsetHeight;
      lines.forEach((ln, j) => {
        const start = j ? Math.max(open[j], ln.prev) : open[j];
        if (j + 1 < lines.length) lines[j + 1].prev = start + (lines[j + 1].top - ln.top) * k;
        const len = Math.max(Math.min(b - start, span), minSpan);
        gsap.set(ln.words, { y: LINE_FROM_Y * fs, opacity: 0 });
        tl.fromTo(ln.words, { y: LINE_FROM_Y * fs, opacity: 0 },
          { y: 0, opacity: 1, ease: LINE_EASE, duration: len, immediateRender: false }, start);
      });
    });
    tl.time(now);
  }

  // (2026-12-01: the home page's "portfolio" link and "show more" were removed; the code skips them when they
  // are missing, so either can come back by putting it into index.html again)
  const pf0 = document.querySelector('.portfolio');
  const pfT = pf0 || { y: 0 };                                         // (an empty stand-in when it is gone)
  function build() {
    if (tl) { tl.scrollTrigger.kill(); tl.kill(); }
    readProjects();
    gsap.set(['.logo-block', '.scroll-hint', '.wm', ...we, ...(pf0 ? [pf0] : []), '.bg-video', '.featured', '.work', ...projs, '.os-our', '.os-scope', '.os-video', '.os-logos', '.ws-word', '.st-help', '.st-big', '.st-video', '.st-copy', '.st-services', '.stat', '.ab-list', '.ab-fields', '.ab-text', '.ab-about', '.bl-kicker', '.bl-title', '.bl-all', '.bl-row', '.cta-video', '.cta-sub', '.cta-click', '.loc-globe', '.loc-word', '.loc-place', '.loc-info', ...locExtras, '.end-bg', '.end-video', '.foot-word', '.foot-mail', '.foot-col'], { clearProps: 'transform' });
    gsap.set([...projs, ...names, ...tags], { clearProps: 'transform,clipPath,opacity' });   // (the project grid sets these)
    gsap.set('.end-video', { clearProps: 'width,height,left,top' });   // the footer shrink sets these
    gsap.set('.os-shade', { clearProps: 'opacity' });                  // our. scope. darkening
    gsap.set(['.os-vid', '.os-shade'], { clearProps: 'left,top,width,height' });   // (2026-12-09: the shrink sets these)
    gsap.set('.os-video', { clearProps: 'backgroundColor' });
    gsap.set('.os-video', { clearProps: 'width,height,transform' });             // ... and its fill
    gsap.set(['.os-our', '.os-scope', '.os-video', '.os-skill', '.os-logos'], { clearProps: 'opacity,visibility' });
    gsap.set('.os-video', { clearProps: 'clip-path' });                // ... and its letter cut   // ... its words, panels, video
    lastLogoT = -1;                                                  // the morph redraws at the new size
    // the block keeps Figma's 491 x 208 at the top (the loader's strip in Figma 203:6 is that tall;
    // the screen-shaped block of earlier on 2026-11-20 was dropped with it)
    logoSvg.style.width = '';
    logoW = logoSvg.clientWidth;
    logoLeft = logoSvg.getBoundingClientRect().left;                 // transform cleared just above
    setLogoStart(208);
    gsap.set('.st-video', { clearProps: 'width,height' });         // back to the CSS size to measure

    const { u, oy, vh } = measure();
    // frame 12 -> 23: "we" rises from just below the screen to 799; logo and hint move up with it
    const weStart = Math.max(oy + 1100 * u, vh + 20 * u);
    const d1 = weStart - (oy + 799 * u);
    // logo and hint leave through the top; on tall screens they have further to go than "we"
    const out = Math.max(d1, oy + 230 * u);
    // a short pause on each frame so the scroll can come to rest on it
    const hold = 40 * u;
    // frame 23 -> 35: "we" rises 157 more while the wordmark splits apart
    const d2 = 157 * u;
    const s2 = d1 + hold;                       // where the 23 -> 35 step starts
    // frame 35 -> 24: "we" keeps rising, 642 -> 204; the wordmark leftovers slide out;
    // "portfolio" rises in from below the screen to 782
    const d3 = (642 - 204) * u;
    const s3 = s2 + d2 + hold;
    const pStart = Math.max(d3, vh - (oy + 782 * u) + 20 * u);   // starts just below the screen
    // frame 24 -> 109:3: the background video shrinks to half width and half height,
    // into the bottom-right corner; everything else holds still
    const d4 = 491 * u;
    const s4 = s3 + d3 + hold;
    // shrink -> featured: parallax. The text group rises slower than the scroll, the small video
    // faster (speeds from Figma 137:163: 204 and 446 against 288 of scroll), and "featured work."
    // rises at scroll speed to its Figma spot (line top 704.4, baseline 988, bottom edge).
    // It starts far enough below that it lands exactly when the last of the others has left
    // through the top, so it is only fully on screen once they are gone.
    const rText = 204 / 288, rVideo = 446 / 288;
    const portfolioBottom = oy + (782 + 74) * u;                   // on screen, frame 24 spot
    // the distance the others would need to leave the top at those speeds...
    const exit = Math.max((portfolioBottom + 10 * u) / rText,      // "portfolio" (lowest text) out
                          (vh + 10 * u) / rVideo);                 // video out
    // ...and the gap below them that "featured work." starts from, shortened (2026-11-20):
    // first 15% shorter, then another 10% on big screens and another 25% on phones (< 768).
    // The others keep their own parallax speeds, so they are not all gone when it lands
    // (the earlier "only visible once they've left" rule was dropped).
    const small = matchMedia('(max-width: 767px)').matches;
    const d5 = 0.85 * (small ? 0.75 : 0.9) * exit;
    const s5 = s4 + d4 + hold;
    // phones: the white gap between "portfolio" and the incoming "featured work." is halved
    // (2026-11-20). It starts with half the gap to "portfolio"'s bottom and still lands on its
    // spot a little earlier, at the same speed. Measured from the layout (no transforms).
    let featStart = d5, featDur = d5;
    if (small && pf0) {
      const pf = pf0, fe = document.querySelector('.featured');
      const pBottom = pf.offsetTop + pf.offsetHeight;
      const fGlyphTop = fe.offsetTop + (0.8465 - 0.716) * parseFloat(getComputedStyle(fe).fontSize);
      const gap0 = fGlyphTop + d5 - pBottom;
      featStart = Math.max(0, gap0 / 2 - (fGlyphTop - pBottom));
      // it rises halfway between its old speed and "portfolio"'s, so the halved gap holds
      featDur = (featStart * 2) / (1 + rText);
    }
    // featured -> first project (Figma 138:215): the card, its labels and the preview strips
    // rise together from just below the screen to their spots (card top 168) at scroll speed.
    // "featured work." keeps sliding sideways while moving up to the top (line top -48:
    // Figma baseline 235.6). The leftover "we", "portfolio" and video keep rising at their
    // parallax speeds, at least far enough to be off the top by the end.
    const d6 = vh + 10 * u - (oy + 168 * u);
    // (2026-12-03, the cofounder: the statement and the statistics come before the featured projects. The
    // hero's leftovers ("we", the small video) keep their parallax exit over the same two stretches as before,
    // from s5 and sLeft2; the statement rises in meanwhile, and "featured work." follows the statistics.)
    const sLeft2 = s5 + d5 + hold;
    const featTop = (vh - 982 * u) + 704.4 * u;                    // where it landed (bottom edge)
    const featUp = -48 * u - featTop;                              // to its top spot
    const textUp = Math.max(rText * d6, rText * (exit - d5));      // whichever takes it further
    const videoUp = Math.max(rVideo * d6, vh + 10 * u - rVideo * d5);

    // ---- the statement (Figma 102:6) -> stretched -> full video -> statistics, now straight after the shrink ----
    // the statement rises in at scroll speed from just below the screen to its spots, "(we help you to)" (114)
    // first; it starts late enough that it lands only once the leftover "we" (rising slower, rText) has cleared
    // its top by 40
    const statement = ['.st-help', '.st-big', '.st-video', '.st-copy', '.st-services'];
    const dSt = vh + 10 * u - (oy + 114 * u);
    const weBottom = Math.max(...we.map((s) => { const e = document.querySelector(s); return e.offsetTop + e.offsetHeight; })) - (d2 + d3);
    const tLand = Math.max(dSt, (weBottom - (oy + 74 * u)) / rText);
    // (2026-12-03, the cofounder: more space above it, first 3 x, then half that: 1.5 x) the gap between the leaving "we" and "(we help you
    // to)" as it first comes up the bottom of the screen is made 1.5 x what the rule above gave: "we"'s bottom along its
    // exit (rText over d5, still over the hold, then textUp over d6) is searched for the point where it is that far up
    const weAt = (t) => weBottom - rText * Math.min(t, d5) - (t > d5 + hold ? textUp * Math.min(1, (t - d5 - hold) / d6) : 0);
    const enterY = vh + 10 * u;                                      // "(we help you to)" just below the screen
    const GAPK = 1.5;
    const gap0 = enterY - weAt(tLand - dSt);
    let tEnter = tLand - dSt;
    { let lo = tEnter, hi = d5 + hold + d6;
      if (enterY - weAt(hi) <= GAPK * gap0) tEnter = hi;
      else { for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (enterY - weAt(mid) < GAPK * gap0) lo = mid; else hi = mid; } tEnter = hi; } }
    const sSt = s5 + tEnter;
    // statement -> stretched video (Figma 137:191): the video grows from 1001 x 279 to fill the
    // width (24 from the left, 20 from the right) and 723 high, its top moving up 8; at the same
    // time, parallax: the big lines (and "(we help you to)") rise 172, the paragraph only 103.
    // The video box itself grows (not a scale), so a real video fills it instead of stretching.
    const sStr = sSt + dSt + hold;
    const dStr = 400 * u;
    const vidEl = document.querySelector('.st-video');
    const vidW0 = vidEl.offsetWidth, vidH0 = vidEl.offsetHeight;   // measured once per build
    const vidW1 = document.querySelector('.stage').clientWidth - (small ? 40 : 44) * u;
    const vidH1 = vidH0 * 723 / 279;
    // stretched -> full video (Figma 138:203): the text scrolls up and off the top at scroll
    // speed; the video rises a little slower (parallax), grows to 826 high and settles 22 from
    // both sides and 68 from the top of the frame (phone: same shape, centred in the frame).
    // The step lasts as long as the lowest text needs to clear the top.
    const textOut = [['.st-big', -358], ['.st-copy', -103], ['.st-help', -172]].map(([s, dy]) => {
      const el = document.querySelector(s);                         // layout box, no transforms
      return el.offsetTop + el.offsetHeight + dy * u + 10 * u;
    });
    const vidTopNow = vidEl.offsetTop - 8 * u;                       // where the stretch left it
    const vidH2 = small ? vidW1 * 826 / 1468 : 826 * u;
    const vidTop2 = small ? oy + (982 * u - vidH2) / 2 : oy + 68 * u;
    const sFull = sStr + dStr + hold;
    const dFull = Math.max(...textOut, vidTopNow - vidTop2);
    // full video -> statistics (Figma 138:211): first the video zooms to fill the whole screen;
    // once the zoom is complete, a black overlay fades in to 70% and the three statistics fade
    // in over it (fade starts after the zoom, agreed 2026-11-20).
    const Wst = document.querySelector('.stage').clientWidth;
    // "services" waits off the left edge until the stretch. On phones it sits at the left margin with its
    // baseline on the paragraph's last baseline (2026-11-30, as the old process section's "services"): both
    // baselines 0.9215 em under their line tops (Arial; the paragraph's line-height 1.15, the link's normal)
    const stSvc = document.querySelector('.st-services');
    if (stSvc) {
      if (small) {
        const cp = document.querySelector('.st-copy'), fs1 = parseFloat(getComputedStyle(cp).fontSize), fs2 = parseFloat(getComputedStyle(stSvc).fontSize);
        const lastBase = cp.offsetTop + cp.offsetHeight - 0.2285 * fs1;
        document.documentElement.style.setProperty('--sts-y', ((lastBase - 0.9215 * fs2 - (vh - 982 * u) / 2) / u).toFixed(2));
      }
      gsap.set(stSvc, { x: -Wst });
    }
    const sZoom = sFull + dFull + hold;
    const dZoom = 400 * u;
    const sFade = sZoom + dZoom;
    const dFade = 300 * u;
    // statistics -> featured (2026-12-03): straight after the fade, the whole statistics screen (the video
    // with the overlay and the numbers inside it) scrolls up at scroll speed while "featured work." rises in
    // right under its bottom edge (10 below); then, as the projects rise, the video carries on off the top
    const sFin = sFade + dFade;
    const feEl = document.querySelector('.featured');
    const feGlyphTop = feEl.offsetTop + (0.8465 - 0.716) * parseFloat(getComputedStyle(feEl).fontSize);
    const dFin = Math.max(1, vh + 10 * u - feGlyphTop);
    const s6 = sFin + dFin + hold;
    // through the projects (Figma 140:364): each step, the card in focus folds into the nearest
    // strip above, the first strip below opens into the card, and every other strip moves up
    // one place. One card height of scroll per project.
    // 2026-12-01: the projects are the live home page's two-column grid (../shared-grid.js) instead of
    // the card folding into strips: the grid keeps rising at scroll speed after its arrival, under the
    // pinned "featured work.", and each video opens as it comes up the screen. The first left card's top
    // arrives where the big card used to (168).
    const Wg = document.querySelector('.stage').clientWidth;
    const grid = window.v2Grid ? window.v2Grid(document.querySelector('.work'), { cards: projs, names, tags }) : null;
    const G = grid.layout({ W: Wg, small, u, top: oy + 168 * u - (small ? 0 : 0.1 * Wg) });
    const showMore = document.querySelector('.show-more');
    if (showMore && showMore.parentNode !== document.querySelector('.work')) document.querySelector('.work').appendChild(showMore);
    const moreGap = 60 * u;
    if (showMore) { showMore.style.left = '50%'; showMore.style.top = (G.bottom + moreGap) + 'px'; }
    const gridEnd = G.bottom + (showMore && moreLeft() > 0 ? moreGap + showMore.offsetHeight : 0);
    const sP = s6 + d6;                                                // the grid moves on without a pause
    const steps = projs.length - 1;
    // last project -> statement (Figma 102:6), all at scroll speed:
    // 1. the cards (and labels) slide up and away under "featured work.", which stays pinned;
    // 2. then "featured work." scrolls up and away (its line box ends 287 below the top);
    // 3. the statement rises in from below to its spots, "(we help you to)" (114) first. It
    //    starts once the last card's bottom edge passes the middle of the screen, so it
    //    overlaps steps 1 and 2 (the moment picked from a screenshot, 2026-11-20).
    const sOut = sP;
    const dOut = gridEnd + 10 * u;                                   // the grid's bottom (and "show more") off the top
    const sFeat = sOut + dOut;
    const dFeat = (287 + 10) * u;
    // "our. scope." (Figma 145:464 -> 152:537, 2026-11-22), between the projects and the statement:
    // 1. it rises in from below at scroll speed, starting where the statement used to (the last
    //    card's bottom edge at the middle of the screen), overlapping the cards and "featured work."
    //    leaving; 2. "our." and "scope." slide to the middle of the screen while the video grows
    //    942 / 709 and darkens 60%; 3. it scrolls up and away while the statement rises in.
    // Places are measured here (transforms cleared), nothing per frame.
    // Rebuilt 2026-11-23 (Figma 145:464 -> 210:46 -> 210:66 -> 210:86 -> 152:537):
    // 1. the FREIGEIST mask (page colour, letters cut out, the video behind) rises in from below at
    //    scroll speed, starting where the statement used to (the last card's bottom edge at the
    //    middle of the screen);
    // 2. it zooms into the "i" of "geist" until the video fills the screen, which darkens 60%
    //    near the end; the zoom is even (the same factor per scroll px);
    // 3. "our." and "scope." rise in (as the workshops text did): the first frame of the sideways
    //    scroll. The zoom's end (how far until the "i" covers this screen) is measured here.
    const Wos = document.querySelector('.stage').clientWidth;
    const osVid = document.querySelector('.os-video');
    // pages built from an older copy of this page (the /globe page) have no our. scope. section:
    // it then takes no scroll at all, and the statement follows the projects as it used to
    const hasOS = !!(osVid && document.querySelector('.os-letters'));
    const osBottom = vh;                                             // everything is full screen
    const osZoom = hasOS ? osMaskLayout(Wos, vh, u, small) : { p: 0, draw() {} };
    const sOS = sOut + Math.max(0, gridEnd - vh / 2);               // the grid's bottom at mid-screen
    const dOS = hasOS ? vh + 10 * u : 0;
    const sAB = hasOS ? Math.max(sOS + dOS, sFeat + dFeat) + hold : sOS;          // Figma 145:464, then the zoom
    const dAB = hasOS ? 1400 * u : 0;
    // the end frame (Figma 152:537): the words play in once the zoom is done
    const sFill = sAB + dAB;
    // (2026-12-09, Figma 210:106 as updated) once the zoom has filled the screen, the video shrinks into a 731 x 524 box
    // at 205 / 88.5 (phones: 780 x 500 at 20 / 300) on the page's colour; only then do "our." and "scope." come in
    const sShrink = sFill + hold, dShrink = 400 * u;
    const sWords = sShrink + dShrink;
    // (phones: Figma 301:4, x 1.409 into the 820 canvas, from the screen's top)
    const osBox = small ? { left: 25.4 * u, top: 388.9 * u, width: 769.3 * u, height: 550.9 * u }
                        : { left: (Wos - 1512 * u) / 2 + 205 * u, top: oy + 146.5 * u, width: 731 * u, height: 524 * u };   // (2026-12-09: 146.5, was 88.5)
    // (2026-12-09) the words slide out from behind the box: a word above it comes up out of its top edge, one under it
    // down out of its bottom edge. Each is cut at that edge (in the section's own coordinates, so its moves don't matter)
    // and starts just past it, hidden.
    const wordFrom = new Map();
    if (hasOS) {
      const sec = document.querySelector('.os-video').getBoundingClientRect();
      const boxTop = osBox.top, boxBot = osBox.top + osBox.height;
      ['.os-our', '.os-scope'].forEach((sel) => {
        const mask = document.querySelector(sel + ' .ws-mask'), inn = document.querySelector(sel + ' .ws-in');
        gsap.set(inn, { y: 0, yPercent: 0 });
        const r = mask.getBoundingClientRect(), top = r.top - sec.top, h = r.height;
        const above = top + h / 2 < boxTop + osBox.height / 2;
        // (phones: both sit above the box; 'our.' comes up from behind 'scope.' instead, cut at the top of its small
        // letters, 0.386 em under its line's top in Arial, so the two never cross)
        if (small && sel === '.os-our') {
          const sm = document.querySelector('.os-scope .ws-mask'), sr = sm.getBoundingClientRect();
          const line = sr.top - sec.top + 0.386 * parseFloat(getComputedStyle(sm).fontSize);
          mask.style.clipPath = `inset(-100vh -100vw ${(h - (line - top)).toFixed(1)}px -100vw)`; wordFrom.set(sel, line - top);
        } else if (above) { mask.style.clipPath = `inset(-100vh -100vw ${(h - (boxTop - top)).toFixed(1)}px -100vw)`; wordFrom.set(sel, boxTop - top); }
        else { mask.style.clipPath = `inset(${(boxBot - top).toFixed(1)}px -100vw -100vh -100vw)`; wordFrom.set(sel, boxBot - top - h); }
        gsap.set(inn, { y: wordFrom.get(sel) });          // hidden until the timeline brings it out
      });
    }

    const pageColour = getComputedStyle(document.querySelector('.stage')).backgroundColor;
    // after a pause to read it, "our." and "scope." move up (Figma 210:106, 2026-11-29) and the four
    // skills pop in; after a longer pause (time to hover them), the section leaves upwards at scroll
    // speed and the statement comes up behind it, like a normal page. (The sideways workshops cards
    // that followed it until 2026-11-29 were removed.)
    const wsRead = 0.6 * vh;
    const sUp = sWords + hold + 0.4 * vh, dUp = 300 * u;
    const sSkills = sUp + 0.6 * dUp;                                 // the words pop in from here
    // scrolling back up (2026-11-29) the words leave first, a little after the move's end, and only a
    // short stretch later does "our. scope." start sliding back down: the way out mirrors the way in
    const sSkillsOut = sUp + dUp + 0.15 * vh;
    // then the section leaves (2026-12-03, the cofounder: no more call to action shrinking into a box after it): the
    // full-screen video, with "our. scope.", the skills and the logos inside it, scrolls straight up and away while
    // "about" rises in under it
    const sClick = sUp + dUp + 0.9 * vh;
    const sOSx = hasOS ? sClick : sOS;
    const dOSx = hasOS ? Math.max(osBottom, vh) + 10 * u : 0;
    // about (Figma 140:391): the services list rises from 20 below the screen to 16 from the top at scroll speed, so it
    // rides exactly 20 under the full-screen video's bottom edge as both go up (as it did under the statistics until
    // 2026-12-03); the paragraph and "about" faster (parallax, below). Without our. scope. (older copies of this page)
    // it follows the projects.
    // (Figma 140:378: the strip 25 under the video's bottom edge, the list 102: About starts 82 later than the video)
    const sAb = hasOS ? sOSx + 82 * u : sOSx;
    const dAb = vh + 20 - 16 * u;
    // Figma 140:378 is the midpoint of this step: the list at 312, just under the video, and
    // the paragraph at 640 (it ends at 75, the list at 16). So the paragraph, and the photo and
    // "about" with it, rise (640 - 75) / (312 - 16) times as fast as the list: parallax.
    // The numbers stay fully visible and leave with the video, clipped by it (Figma shows them
    // gone at that point, but they are not to fade, agreed 2026-11-20).
    const kAb = (640 - 75) / (312 - 16);
    const aboutLead = ['.ab-text', '.ab-about'];          // (2026-12-03: the partner photos were removed)
    const about = ['.ab-list', '.ab-text', '.ab-about'];
    // about -> lead strategist (Figma 140:401): the text stays; the photo rises 330 (937 -> 607)
    // at scroll speed, and its caption rides with the photo's top while fading in.
    const sPh = sAb + dAb + hold;
    const dPh = 330 * u;
    // partners (Figma 145:451): four partner photos in a column 385 apart. Each step the whole
    // column rises 385 at scroll speed: the photo in focus moves up to the upper spot (222), the
    // one already there keeps going off the top, the next partner rises into the lower spot
    // (607); the captions cross-fade (old out in the first 40%, new in during the last 40%).
    // (2026-12-03, the cofounder: the partner photos and captions were removed; only the text stays, so there are
    // no partner steps: the pause above (the word fill's end) leads straight on to the blog section)
    const dPt = 385 * u;
    const sPt = sPh + dPh + hold;
    const ptSteps = 0;
    // last partner -> call to action (Figma 154:602): the whole about section (list, paragraph, photos,
    // captions, "about") scrolls up and away while the video with "(click me)" rises in right behind it,
    // one screen at scroll speed. (The process steps, "examine." to "manage.", that came between them
    // until 2026-11-30 were removed.)
    const aboutAll = ['.ab-list', '.ab-fields', '.ab-text', '.ab-about'];
    // about -> the blog section (Figma 157:604, 2026-12-03): "about" scrolls up and away while the blog section rises
    // in right behind it, one screen at scroll speed; a pause to look at it; then it leaves as the call to action
    // rises in (as "about" used to)
    const blog = ['.bl-kicker', '.bl-title', '.bl-all', '.bl-row'];
    const sBlog = sPt, dBlog = vh + 10 * u;
    const cta = ['.cta-video', '.cta-sub', '.cta-click'];
    const growScale = small ? 820 / 780 : 1195 / 815;
    const Wpg = document.querySelector('.stage').clientWidth;
    const sCta = sBlog + dBlog + hold;
    const dCta = vh + 10 * u;
    const lastStep = blog;
    // call to action -> grown (Figma 157:604): the video scales up around its centre from 815
    // to 1195 wide (x 1.466; on phones only enough to fill the width). The text stays, and the
    // page stays white (Figma shows it grey there; no darkening, agreed 2026-11-20).
    const sGrow = sCta + dCta + hold;
    const dGrow = 400 * u;
    // grown call to action -> locations (Figma 186:285): the call to action scrolls up and away
    // while the locations frame with the globe rises in from below, one screen at scroll speed.
    const sLoc = sGrow + dGrow + hold;
    const loc = ['.loc-globe', '.loc-word', '.loc-place', '.loc-info', ...locExtras];
    // the white gap between the last video and the incoming "locations." (2026-11-20): doubled
    // on large screens (1024+), halved on phones, unchanged on tablets. Both move at scroll speed, so the gap holds while
    // they move; "locations." starts that much further (or closer) and lands on its spot.
    const dLeave = vh + 10 * u;                 // the call to action always moves a full screen up and out
    let dLoc = dLeave;
    {
      const cv = document.querySelector('.cta-video'), lw = document.querySelector('.loc-word');
      const lTop = lw.offsetTop + (0.8465 - 0.716) * parseFloat(getComputedStyle(lw).fontSize);
      const ctaBottom = cv.offsetTop + cv.offsetHeight / 2 + (cv.offsetHeight * growScale) / 2;   // grown
      const gap0 = lTop + dLoc - ctaBottom;
      // "locations." must not show while the call to action rests mid-screen: it starts at
      // least fully below the screen (the phone halving only shortens it down to there)
      const locBelow = vh - Math.min(...loc.map((s) => document.querySelector(s).offsetTop)) + 2;
      const tablet = !small && matchMedia('(max-width: 1023px)').matches;   // 768-1023: kept as it was
      dLoc = Math.max(dLoc + gap0 * ((small ? 0.5 : tablet ? 1 : 2) - 1), locBelow);
    }
    // locations -> the hero video full screen (Figma 49:163): locations stays where it is
    // (sticky) while the video rises in from below and pulls over it, one screen at scroll speed
    const sEnd = sLoc + Math.max(dLoc, dLeave) + hold;
    const dEnd = vh;
    // hero video -> footer (Figma 49:208): the video shrinks into a 510 x 331 box centred on the
    // platinum page, over the same scroll as the hero's own shrink. Its box (not a scale) is
    // animated so the picture keeps its "cover" framing at the small size, as in Figma.
    const sFoot = sEnd + dEnd + hold;
    const dFoot = 491 * u;
    const footBox = { width: 510 * u, height: 331 * u, left: (Wpg - 510 * u) / 2, top: (vh - 331 * u) / 2 };
    // footer -> the name (Figma 49:294): "freigeistagency™" rises in from below the screen to
    // the middle, over the small video, at scroll speed
    const sName = sFoot + dFoot + hold;
    const fw = document.querySelector('.foot-word');
    const dName = vh - fw.offsetTop + 10 * u;           // its top starts 10 below the screen
    // the name -> the final footer (Figma 49:282): the email and the three link columns fade
    // in while rising a little into place
    const sLinks = sName + dName + hold;
    const dLinks = 300 * u;
    const total = sLinks + dLinks + hold;

    space.style.height = `${vh + total}px`;
    // scroll position of each frame (the middle of its pause); p1..p6 = that project in focus
    const frames = { 12: 0, 23: d1 + hold / 2, 35: s3 - hold / 2, 24: s4 - hold / 2,
      shrink: s5 - hold / 2, featured: s6 - hold / 2 };
    // (each project's frame: its card's top 30% down the screen; the grid's y is d6 - (scroll - s6) from s6 on)
    const cardAt = (it, screenY) => s6 + d6 + it.top - screenY;     // the scroll at which a card's top is at screenY
    G.items.forEach((it, k) => { frames['p' + (k + 1)] = Math.max(s6, cardAt(it, 0.3 * vh)); });
    frames.project = frames.p1;
    frames.scope = sAB - hold / 2;               // Figma 145:464, the FREIGEIST mask
    frames.scopeZoom = sAB + 0.5 * dAB;         // halfway into the zoom (Figma 210:66 or so)
    frames.scopeEnd = sWords + 0.3 * vh + hold / 2;   // (the words are in by then)   // Figma 152:537, the words in
    frames.skills = sUp + dUp + 0.3 * vh;                 // Figma 210:106, the skills in
    frames.clickme = sClick;                             // (2026-12-03: no call to action any more; where the section leaves)
    frames.statement = sStr - hold / 2;
    frames.stretch = sFull - hold / 2;
    frames.full = sZoom - hold / 2;
    frames.stats = sFin;                        // the fade's end (no pause: the next step starts here)
    frames.about = sPh - hold / 2;
    // partner1..partner4 = that partner in the lower spot (partner1 is Figma 140:401, partner2 145:451)
    for (let k = 0; k <= ptSteps; k++) frames['partner' + (k + 1)] = sPt - hold / 2 + k * (dPt + hold);
    frames.lead = frames.partner1;
    frames.blog = sBlog + dBlog + hold / 2;     // Figma 157:604, the blog section
    frames.cta = sGrow - hold / 2;
    frames.grow = sLoc - hold / 2;
    frames.locations = sEnd - hold / 2;
    frames.end = sFoot - hold / 2;             // Figma 49:163
    frames.footer = sName - hold / 2;          // Figma 49:208
    frames.name = sLinks - hold / 2;           // Figma 49:294
    frames.final = total - hold / 2;           // Figma 49:282
    frames.mid = sAb + dAb - 296 * u;          // Figma 140:378: the list 296 above its end spot
    // redrawLogo: the logo block in the right shape for the current scroll (the loader calls it
    // when it hands the block back, in case the page has moved meanwhile)
    window.V2 = { frames, redrawLogo: () => { lastLogoT = -1; drawLogo(); } };

    // starting places: every video closed (the timeline opens them)
    G.items.forEach((it, k) => grid.apply(k, 0));

    tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { start: 0, end: total, scrub: 0.2 },    // positional traverse: low lag
    });
    // A group that enters from below with a shortened start (the halved phone gaps) could sit
    // with its top edge on screen before its step. Then it waits fully below the screen and
    // rises at scroll speed into its start spot, arriving exactly as its step begins.
    // Returns true when it added that lead-in (the step's own tween must then not render early).
    const preRoll = (targets, startY, at) => {
      const top = Math.min(...targets.map((s) => document.querySelector(s).offsetTop));
      const off = vh - top + 2;
      if (startY >= off) return false;
      tl.fromTo(targets, { y: off }, { y: startY, duration: off - startY }, at - (off - startY));
      return true;
    };
    tl.fromTo(we, { y: d1 }, { y: 0, duration: d1 }, 0)
      .to('.scroll-hint', { y: -out, duration: d1 }, 0)
      // the logo block morphs into the navbar's left element over the same scroll, and stays
      .fromTo(logoMorph, { t: 0 }, { t: 1, duration: d1, onUpdate: drawLogo }, 0)
      .to(we, { y: -d2, duration: d2 }, s2)
      .to(['.wm-geist', '.wm-agency', '.wm-tagline'], { x: -750 * u, duration: d2 }, s2)
      .to('.wm-frei', { x: 146 * u, duration: d2 }, s2)
      // 35 -> 24: "we" keeps rising, "portfolio" rises in from below
      .to(we, { y: -(d2 + d3), duration: d3 }, s3)
      .fromTo(pfT, { y: pStart }, { y: 0, duration: d3 }, s3);

    // The wordmark leftovers keep their 23 -> 35 speed and direction until each one's far
    // edge is off screen. Widths are measured here (build time, not per frame), so a minimum
    // text size on small screens can't leave a sliver behind.
    const W = document.querySelector('.stage').clientWidth;
    buildMarquee(u, W);
    ['.wm-geist', '.wm-agency', '.wm-tagline'].forEach((s) => {
      const el = document.querySelector(s);
      const endX = -(el.offsetLeft + el.offsetWidth + 10);            // right edge past the left side
      tl.to(s, { x: endX, duration: (-endX - 750 * u) * 157 / 750 }, s3);
    });
    const frei = document.querySelector('.wm-frei');
    const freiEnd = W - frei.offsetLeft + 10;                          // left edge past the right side
    tl.to(frei, { x: freiEnd, duration: (freiEnd - 146 * u) * 157 / 146 }, s3)
      // a transform (scale), not width/height, so the shrink costs no layout work per frame
      .fromTo('.bg-video', { scale: 1 }, { scale: 0.5, duration: d4 }, s4)
      // everything above moves up at its own speed and leaves (parallax), while the statement rises in
      // (2026-12-03: the statement and statistics now come here, before the featured projects)
      .to(we, { y: -(d2 + d3) - rText * d5, duration: d5 }, s5)
      .to(pfT, { y: -rText * d5, duration: d5 }, s5)
      .to('.bg-video', { y: -rVideo * d5, duration: d5 }, s5)
      .to(we, { y: -(d2 + d3) - rText * d5 - textUp, duration: d6 }, sLeft2)
      .to(pfT, { y: -rText * d5 - textUp, duration: d6 }, sLeft2)
      .to('.bg-video', { y: -rVideo * d5 - videoUp, duration: d6 }, sLeft2)
      // the statement rises in; then stretched video, full video, statistics. Each statement piece moves on its
      // own (not inside one moving box), so the paragraph's colour flip still sees the white page and the video.
      .fromTo(statement, { y: dSt }, { y: 0, duration: dSt }, sSt)
      // statement -> stretched video
      .to('.st-help', { y: -172 * u, duration: dStr }, sStr)
      // the big lines (Figma 137:191 as updated 2026-11-30): from 56 / 129 to 10 / -229
      .to('.st-big', { x: (small ? 0 : -46) * u, y: -358 * u, duration: dStr }, sStr)   // (phones: no sideways move, it would leave the screen)
      .to(['.st-copy', '.st-services'], { y: -103 * u, duration: dStr }, sStr)
      // "services" (Figma 137:191, 2026-11-30) slides in from the left while the video stretches
      .fromTo('.st-services', { x: -Wst }, { x: 0, duration: dStr, ease: 'sine.inOut', immediateRender: false }, sStr)
      .to(vidEl, { y: -8 * u, duration: dStr }, sStr)
      .fromTo(vidEl, { width: vidW0, height: vidH0 }, { width: vidW1, height: vidH1, duration: dStr, immediateRender: false }, sStr)
      // stretched -> full video
      .to('.st-help', { y: -172 * u - dFull, duration: dFull }, sFull)
      .to('.st-big', { y: -358 * u - dFull, duration: dFull }, sFull)
      .to(['.st-copy', '.st-services'], { y: -103 * u - dFull, duration: dFull }, sFull)
      .to(vidEl, { x: (small ? 0 : -2) * u, y: vidTop2 - vidEl.offsetTop, height: vidH2, duration: dFull }, sFull)
      // full video -> statistics
      .to(vidEl, { x: -vidEl.offsetLeft, y: -vidEl.offsetTop, width: Wst, height: vh, duration: dZoom }, sZoom)
      .fromTo('.st-shade', { opacity: 0 }, { opacity: 0.7, duration: dFade, immediateRender: false }, sFade)
      .fromTo('.stat', { opacity: 0 }, { opacity: 1, duration: dFade, immediateRender: false }, sFade)
      // statistics -> featured: the video (numbers inside) scrolls up, "featured work." rises in under it
      .to(vidEl, { y: -vidEl.offsetTop - dFin, duration: dFin }, sFin)
      .fromTo('.featured', { y: dFin }, { y: 0, duration: dFin }, sFin)
      // featured -> first project (the whole group of projects rises as one); the video carries on off the top,
      // faster than "featured work." moves up to its top spot, so it never covers it
      .fromTo('.work', { y: d6 }, { y: 0, duration: d6 }, s6)
      .to('.featured', { y: featUp, duration: d6 }, s6)
      .to(vidEl, { y: -vidEl.offsetTop - dFin - (vh + 10 * u), duration: d6 }, s6);

    // project k -> k+1: every project moves one place up; the labels cross-fade (old out in
    // the first 40% of the step, new in during the last 40%, so they never overlap)
    // 2026-12-01 (the live site's reveal): each video opens over its own stretch of scroll, from 25% to 78% of
    // the way from its top entering the bottom of the screen until it is past the top, eased sine.inOut
    const spanG = grid.span(vh);
    G.items.forEach((it, k) => {
      const st = { p: 0 };
      tl.fromTo(st, { p: 0 }, { p: 1, duration: spanG.length, ease: 'sine.inOut', immediateRender: false,
        onUpdate: () => grid.apply(k, st.p) }, cardAt(it, vh) + spanG.from);
    });
    // "show more" (Figma 208:6): under the grid, moving with it; not at all once the project list is used up
    if (showMore) gsap.set(showMore, { autoAlpha: moreLeft() > 0 ? 1 : 0 });
    // last project -> statement. Each statement piece moves on its own (not inside one moving
    // box), so the paragraph's colour flip still sees the white page and the video under it.
    tl.to('.work', { y: -dOut, duration: dOut }, sOut)
      .to('.featured', { y: featUp - dFeat, duration: dFeat }, sFeat)
      // our. scope.: the video (cut to the letters) rises in, the letters zoom into the "i" until it is gone and
      // the video darkens; the words come in by themselves (wsPlay); later it all leaves
      .fromTo('.os-video', { y: dOS }, { y: 0, duration: dOS }, sOS)
      .fromTo(osZoom, { p: 0 }, { p: 1, duration: dAB, ease: 'none', onUpdate: osZoom.draw, immediateRender: false }, sAB)
      .fromTo('.os-shade', { opacity: 0 }, { opacity: 0.6, duration: 0.25 * dAB, ease: 'sine.inOut', immediateRender: false }, sAB + 0.75 * dAB)
      .set('.os-video', { clipPath: 'none' }, sFill)           // the 'i' covers the screen: no cut needed
      // (2026-12-09) the video (and its darkening) shrinks into its box; around it, the page's colour (the box the
      // words sit in is the section's own layer, so their colour flips need it painted there)
      .set('.os-video', { backgroundColor: pageColour }, sShrink)
      // (2026-12-09) "our." then "scope." rise out of their masks on the scroll, once the box has shrunk
      // (2026-12-09) "our." up out of the box's top edge, "scope." down out of its bottom edge
      .fromTo('.os-our .ws-in', { y: wordFrom.get('.os-our') || 0 }, { y: 0, duration: 0.3 * vh, ease: 'power3.out', immediateRender: false }, sWords)
      .fromTo('.os-scope .ws-in', { y: wordFrom.get('.os-scope') || 0 }, { y: 0, duration: 0.3 * vh, ease: 'power3.out', immediateRender: false }, sWords)
      .fromTo(['.os-vid', '.os-shade'], { left: 0, top: 0, width: Wos, height: vh }, { ...osBox, duration: dShrink, ease: 'sine.inOut', immediateRender: false }, sShrink)
      .to(['.os-video', '.ws-word'], { y: `-=${dOSx}`, duration: dOSx }, sOSx)   // (the words and logos are inside the video)
      .fromTo('.os-lines', { y: 0 }, { y: dOSx, duration: dOSx, immediateRender: false }, sOSx)   // (2026-12-09: its lines stay with the page's)
      // our. scope. -> about (2026-12-03: about rises in behind the call to action's box, where the statement did)
      .fromTo('.ab-list', { y: dAb }, { y: 0, duration: dAb }, sAb)
      // the strip, 77 above the list: it waits as far below the screen as the list and starts 77 earlier, so it moves
      // in step with it the whole way
      .fromTo('.ab-fields', { y: dAb + 77 * u }, { y: 0, duration: dAb + 77 * u }, sAb - 77 * u)
      .fromTo(aboutLead, { y: kAb * dAb }, { y: 0, duration: dAb }, sAb);
    // about -> the blog section
    tl.to(aboutAll, { y: `-=${dBlog}`, duration: dBlog }, sBlog)
      .fromTo(blog, { y: dBlog }, { y: 0, duration: dBlog }, sBlog);
    // the blog section -> call to action
    tl.to(lastStep, { y: `-=${dCta}`, duration: dCta }, sCta)
      .fromTo(cta, { y: dCta }, { y: 0, duration: dCta }, sCta)
      // call to action -> grown: a transform (scale), so no layout work per frame
      .fromTo('.cta-video', { scale: 1 }, { scale: growScale, duration: dGrow, immediateRender: false }, sGrow)
      // grown call to action -> locations
      .to(cta, { y: `-=${dLeave}`, duration: dLeave }, sLoc)
      .fromTo(loc, { y: dLoc }, { y: 0, duration: dLoc, immediateRender: !preRoll(loc, dLoc, sLoc) }, sLoc)
      // locations -> the hero video: locations stays put (sticky) while the video pulls up over it
      .fromTo(['.end-bg', '.end-video'], { y: dEnd }, { y: 0, duration: dEnd }, sEnd)
      // hero video -> footer: shrinks to its box on the platinum page
      .fromTo('.end-video', { width: Wpg, height: vh, left: 0, top: 0 },
        { ...footBox, duration: dFoot, immediateRender: false }, sFoot)
      // footer -> the name rises in
      .fromTo('.foot-word', { y: dName }, { y: 0, duration: dName }, sName)
      // the name -> the final footer
      .fromTo(['.foot-mail', '.foot-col'], { autoAlpha: 0, y: 40 * u }, { autoAlpha: 1, y: 0, duration: dLinks, ease: 'sine.out' }, sLinks)
      .set({}, {}, total);                      // keeps the timeline as long as the scroll

    buildLines({ W: document.querySelector('.stage').clientWidth, vh, u, small, total,
      // drawing starts as the hero video starts to shrink; the lines end under the footer, which
      // rises from sEnd; back in fully as the statement video leaves
      startScroll: s4, endScroll: sEnd, hideFrom: sZoom, hideTo: s6 + 0.5 * d6 });   // (2026-12-03: while the statistics video covers the screen)
    if (hasOS) {
    // the placeholder logos under "our. scope.": the row runs right to left, endlessly, while that
    // frame shows. Enough copies to cover the screen plus one; the track slides from 0 to -1 copy
    // and repeats, so the seam is never seen. Speed: 60 Figma pixels a second.
    {
      const track = document.querySelector('.os-logos-track');
      const first = track.firstElementChild;
      track.querySelectorAll('.os-logos-copy:not(:first-child)').forEach((c) => c.remove());
      const copyW = first.offsetWidth;
      for (let i = 0; i < Math.ceil(Wos / copyW) + 1; i++) track.appendChild(first.cloneNode(true));
      if (logoRun) logoRun.kill();
      logoRun = gsap.fromTo(track, { x: 0 }, { x: -copyW, duration: copyW / (60 * u), ease: 'none', repeat: -1, paused: true });
      if (logoPlay) logoPlay.kill();
      logoPlay = ScrollTrigger.create({ start: sFill - 0.05 * dAB, end: sOSx + dOSx,
        onToggle: (self) => (self.isActive && !window.WFM.reduced ? logoRun.play() : logoRun.pause()) });
    }
      // "our." and "scope." move up to Figma 210:106's places (distances in v2.css: --up-x / --up-y)
      ['.os-our', '.os-scope'].forEach((sel) => {
        const cs = getComputedStyle(document.querySelector(sel));      // build time only
        const dx = (parseFloat(cs.getPropertyValue('--up-x')) || 0) * u, dy = (parseFloat(cs.getPropertyValue('--up-y')) || 0) * u;
        tl.fromTo(sel, { x: 0, y: 0 }, { x: dx, y: dy, duration: dUp, ease: 'sine.inOut', immediateRender: false }, sUp);
      });
      // (2026-12-01, Figma 210:106 updated: no logo row in this frame, and the lists open where it runs; phones
      // keep it under their own layout)
      // (a class, not a tween: the section's played intro sets the row's opacity itself; v2.css hides it on
      // tablets and computers only)
      if (logosAway) logosAway.kill();
      logosAway = ScrollTrigger.create({ start: sUp, toggleClass: { targets: '.os-logos', className: 'is-away' } });
      // the skills pop in (played, as the words above) and take clicks only while they show
      // the skills pop in going down (from sSkills, while "our. scope." is still moving up) and leave
      // going back up from sSkillsOut, before "our. scope." moves down; while they show (and only then)
      // they take the mouse, and the section is a link to the services page (click handler below)
      skillTriggers.forEach((t) => t.kill());
      // (2026-12-09) the words rise in on the scroll (not on a timer); they take the mouse while they show
      tl.fromTo('.os-skill .ws-in', { yPercent: 105 }, { yPercent: 0, duration: 0.25 * vh, ease: 'power4.out', stagger: 0.04 * vh, immediateRender: false }, sSkills);
      skillTriggers = [
        ScrollTrigger.create({ start: sSkills, end: sClick, onEnter: showSkills, onLeaveBack: hideSkills,
          onLeave: () => setSkillsLive(false), onEnterBack: () => setSkillsLive(skillsShown) }),
      ];
      // (2026-12-03: the call to action that followed, the video shrinking into a box with "to get started." and
      // "(click me)", was removed; those words stay hidden)
      gsap.set('.ws-word-4 .ws-swap', { yPercent: 105 });
      if (wsLive) { wsLive.kill(); wsLive = null; }
    }   // (hasOS)
    lineReveal(vh);
    // the big statement lines move as "our. scope." (2026-11-30): each line rises out of its own mask (0.9 s,
    // power4.out) as it comes up past 90% of the screen, and slides up out of it (power2.in) as it nears the
    // top edge (just past it); scrolling back plays each the other way. Found by sampling the timeline (build time only).
    stLineTriggers.forEach((t) => t.kill());
    stLineTriggers = [];
    {
      const now = tl.time(), lines = [...document.querySelectorAll('.st-big .ws-in')];
      gsap.set(lines, { yPercent: 0 });
      const at = lines.map(() => [null, null]);
      // (2026-12-14: wider samples, the exact moment worked out between the two around it; every 20 px was slow on phones)
      const prev = [], hit = (i, t, top, edge) => (prev[i] && prev[i].top > edge ? prev[i].t + (t - prev[i].t) * (prev[i].top - edge) / (prev[i].top - top) : t);
      for (let t = 0; t <= sZoom && at.some(([a, b]) => b === null); t += 0.1 * vh) {
        tl.time(t);
        const tops = lines.map((ln) => ln.parentNode.getBoundingClientRect().top);
        tops.forEach((top, i) => {
          if (at[i][0] === null && top < 0.9 * vh) at[i][0] = hit(i, t, top, 0.9 * vh);
          if (at[i][1] === null && top < -0.03 * vh) at[i][1] = hit(i, t, top, -0.03 * vh);   // (just past the top edge: Figma 137:191 keeps the second line right at it)
          prev[i] = { t, top };
        });
      }
      tl.time(now);
      lines.forEach((ln, i) => {
        const [tIn, tOut] = at[i];
        gsap.set(ln, { yPercent: tIn !== null && now < tIn ? 105 : tOut !== null && now >= tOut ? -105 : 0 });
        // (2026-12-09) on the scroll, not on a timer (fast scrolling broke the timed ones): in over 30% of a screen,
        // out over 15%
        if (tIn !== null) tl.fromTo(ln, { yPercent: 105 }, { yPercent: 0, ease: 'power4.out', immediateRender: false,
          duration: Math.min(0.3 * vh, tOut !== null ? tOut - tIn : Infinity) }, tIn);
        if (tOut !== null) tl.fromTo(ln, { yPercent: 0 }, { yPercent: -105, ease: 'power2.in', immediateRender: false, duration: 0.15 * vh }, tOut);
      });
    }
    // the about paragraph fills in from when it is halfway up the screen on its way in until the lead
    // strategist's photo has risen (the text stays put meanwhile)
    if (window.v2FillWords && abWords.length) window.v2FillWords(tl, abWords, sAb + 0.3 * dAb, sPh + dPh);
    drawLogo();                                // the logo block in its shape for this screen right away

    // the call-to-action video plays only from the moment its section starts rising into view
    if (ctaPlay) ctaPlay.kill();
    ctaPlay = ScrollTrigger.create({
      start: sCta, end: sLoc + dLeave,           // until it has scrolled away for "locations."
      onToggle: (self) => (self.isActive ? ctaVideo.play().catch(() => {}) : ctaVideo.pause()),
    });
    // the featured projects' videos (2026-11-20): only the card in focus plays (the strips show
    // their poster frame), from when it starts opening into the big card until it has folded
    // away; the first from just before the cards rise in, the last until they leave the top.
    // the statement video (juma kaffee) plays from the moment the statement starts rising in until the
    // video box has left the top for the about section
    if (stPlay) stPlay.kill();
    // "our." and "scope." play in once the zoom has filled the screen, and back out above it
    if (wsPlay) wsPlay.kill();
    if (osPlay) osPlay.kill();
    // (2026-12-09: the words are on the timeline now)
    // the our. scope. video plays while that section shows
    // (2026-12-09: the focus word's video, see playScopeVideo below)
    if (hasOS) osPlay = ScrollTrigger.create({
      start: sOS, end: sOSx + dOSx,
      onToggle: (self) => { osActive = self.isActive; playScopeVideo(); },
    });
    stPlay = ScrollTrigger.create({
      start: sSt, end: s6 + d6,                // (2026-12-03: until it has gone off the top above the projects)
      onToggle: (self) => { if (!stVid || !stVid.play) return; if (self.isActive) stVid.play().catch(() => {}); else stVid.pause(); },   // (2026-12-09: an image now; kept for a video)
    });
    projPlays.forEach((p) => p.kill());
    // (placeholder cards from "show more" have no video yet and are skipped)
    // each project's video plays while its card is on screen
    projPlays = G.items.map((it) => [it.el.querySelector('.proj-video'), it]).filter(([v]) => v).map(([v, it]) => ScrollTrigger.create({
      start: cardAt(it, vh),
      end: cardAt(it, -(it.h + G.labelH)),
      onToggle: (self) => (self.isActive ? v.play().catch(() => {}) : v.pause()),
    }));
    // the closing hero video plays only from the moment it starts rising into view
    if (endPlay) endPlay.kill();
    endPlay = ScrollTrigger.create({
      start: sEnd,                               // keeps playing to the end of the page
      onEnter: () => endVideo.play().catch(() => {}),
      onLeaveBack: () => endVideo.pause(),
    });
  }

  // Rebuild whenever the frame scale or the screen height really changes: the probe's own
  // size changes exactly then. Build once right away so "we" never flashes at its frame 23 spot.
  splitParagraphs();
  // "we combine our partners' ..." fills in word by word (2026-11-30, the cofounder's reference recording; ../shared-reveal.js)
  const abWords = window.v2SplitWords ? window.v2SplitWords(document.querySelector('.ab-text')) : [];
  // ---- The entrance of "our." and "scope." (Figma 152:537; was the workshops text until
  // 2026-11-23, which now comes in sideways), as the MTM site's hero text (mtm-coiffure
  // js/intro-motion.js): each line slides up into place from behind its own bottom edge (its mask
  // clips it), 0.9 s with power4.out, the next 0.2 s later. Played forward once the zoom has filled
  // the screen, backwards when scrolled back above that point.
  // ---- The FREIGEIST mask of "our. scope." (Figma 145:464 -> 210:86, 2026-11-23) ----
  // The letters (in the units of Figma's "Subtract" box, which sits at -108 / -11 in the frame)
  // are placed with the wordmark's middle (756.5 / 539 in the frame) on the middle of the screen,
  // at the frame scale (phones: fitted into the 780 wide canvas). The zoom scales them about the
  // middle of the "i" of "geist" (687 / 549; Figma's three zoom frames scale about this point
  // too, give or take) by s = end ^ p, so each step of scroll zooms by the same factor. "end" is
  // measured once per build: the smallest zoom at which the "i" covers every point of a 13 x 13
  // grid over the screen, plus 8%. Only the letter group's transform changes per frame.
  function osMaskLayout(W, H, u, small) {
    const g = document.querySelector('.os-cut-g');
    const path = document.querySelector('.os-letters');
    const k = small ? (780 * u) / 1429 : u;
    const F0 = [756.5, 539], C = [687, 549], OFF = [108, 11];
    const Cs = [W / 2 + (C[0] - F0[0]) * k, H / 2 + (C[1] - F0[1]) * k];
    const inI = (s) => {
      for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) {
        const px = (W * i) / 12, py = (H * j) / 12;
        const pt = new DOMPoint(C[0] + OFF[0] + (px - Cs[0]) / (k * s), C[1] + OFF[1] + (py - Cs[1]) / (k * s));
        if (!path.isPointInFill(pt)) return false;
      }
      return true;
    };
    let end = 1;
    while (end < 600 && !inI(end)) end *= 1.04;
    end *= 1.08;
    const z = { p: 0, end };
    z.draw = () => {
      const s = Math.pow(end, z.p) * k;
      g.setAttribute('transform', `translate(${Cs[0].toFixed(2)} ${Cs[1].toFixed(2)}) scale(${s.toFixed(5)}) translate(${-(C[0] + OFF[0])} ${-(C[1] + OFF[1])})`);
    };
    z.draw();
    return z;
  }
  // (2026-12-09: "our." and "scope." come in on the main timeline; hidden until then. No logo row any more.)
  gsap.set(['.os-our .ws-in', '.os-scope .ws-in'], { autoAlpha: 1 });   // (2026-12-09: hidden behind the box until then, v2.js build)
  gsap.set('.os-logos', { autoAlpha: 0 });

  // ---- The skills of "our. scope." (Figma 210:106, 2026-11-29) ----
  // The four words pop in as the words above did (each out of its mask, 0.9 s, power4.out, 0.08 s
  // apart). Each word shows its own list: while the mouse is over the word or its list (a short grace
  // lets it cross from one to the other), on keyboard focus, or on a tap where there is no hover
  // (a second tap closes it). One list at a time.
  // (2026-12-09) our. scope.'s videos, one per skill: only the one showing plays, and only while the section is on screen
  // (2026-12-09) our. scope.'s copy of the lines shows the same slice as the page's (shared-lines.js moves its view)
  {
    const src = document.querySelector('.lines'), dsts = [...document.querySelectorAll('.os-lines')];
    if (src && dsts.length) {
      const sync = () => { const vb = src.getAttribute('viewBox'); if (vb) dsts.forEach((d) => d.setAttribute('viewBox', vb)); };
      new MutationObserver(sync).observe(src, { attributes: true, attributeFilter: ['viewBox'] });
      sync();
    }
  }
  const scopeVids = [...document.querySelectorAll('.os-vid[data-skill]')];
  let osActive = false;
  function playScopeVideo() {
    scopeVids.forEach((v) => {
      if (osActive && v.classList.contains('is-on')) v.play().catch(() => {});
      else v.pause();
    });
  }
  gsap.set('.os-skill .ws-in', { yPercent: 105 });   // (2026-12-09: they rise in on the main timeline)
  const skillBtns = [...document.querySelectorAll('.os-skill')], skillLists = [...document.querySelectorAll('.os-list')];
  // in at the words' own pace; out a little quicker (scrolling back), so they are gone before
  // "our. scope." moves down
  let skillsShown = false;
  function setSkillsLive(on) {
    skillBtns.forEach((b) => b.classList.toggle('is-live', on));
    const v = document.querySelector('.os-video');
    if (v) v.classList.toggle('is-link', on);
    openSkill(on ? skillPinned : null);
  }
  function showSkills() {
    if (skillsShown) return;
    scopeVids.forEach((v) => { if (v.preload === 'none') v.preload = 'auto'; });   // (the skills' videos load now)
    skillsShown = true;
    setSkillsLive(true);
  }
  function hideSkills() {
    if (!skillsShown) return;
    skillsShown = false;
    setSkillsLive(false);
  }
  // (2026-12-03, Figma 210:106 updated) one word is in focus at a time: white, no colour flip, its list showing.
  // "direction." starts in focus; a click (a tap) puts another in focus and it stays; hovering only previews.
  let skillClose = 0, skillOpen = null, skillPinned = skillBtns[0] ? skillBtns[0].dataset.skill : null;
  function openSkill(k) {
    clearTimeout(skillClose);
    skillOpen = k;
    skillBtns.forEach((b) => { const on = b.dataset.skill === k; b.setAttribute('aria-expanded', String(on)); b.classList.toggle('is-focus', on); });
    skillLists.forEach((l) => l.classList.toggle('is-open', l.dataset.skill === k));
    // (2026-12-09) the section's video follows the focus word (direction.'s when none)
    const want = k || 'str';   // (2026-12-09: strategy. shows the section's main video)
    scopeVids.forEach((v) => v.classList.toggle('is-on', v.dataset.skill === want));
    playScopeVideo();
  }
  const backToPinned = () => { clearTimeout(skillClose); skillClose = setTimeout(() => openSkill(skillsShown ? skillPinned : null), 150); };
  const hoverable = matchMedia('(hover: hover) and (pointer: fine)');
  [...skillBtns, ...skillLists].forEach((el) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') openSkill(el.dataset.skill); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') backToPinned(); });
  });
  // the fully expanded section (2026-11-29): a click anywhere on it, its words and lists included, opens
  // the services page; on a phone a tap on a skill word only opens that word's list
  const osVideoEl = document.querySelector('.os-video');
  if (osVideoEl) {
    osVideoEl.addEventListener('click', (e) => {
      if (!osVideoEl.classList.contains('is-link')) return;
      if (e.target.closest && e.target.closest('.os-skill, .os-list')) return;   // (a skill: puts it in focus, below)
      location.href = new URL('services/', location.href.replace(/[?#].*$/, '')).href;
    });
  }
  skillBtns.forEach((b) => {
    b.addEventListener('click', () => { skillPinned = b.dataset.skill; openSkill(skillPinned); });
    b.addEventListener('focus', () => openSkill(b.dataset.skill));
    b.addEventListener('blur', () => backToPinned());
  });

  // ---- "show more": more projects (Figma 208:6, 2026-11-22) ----
  // The rest of the portfolio. Each click adds the next three after the last card, and the scroll
  // carries on through them. To add a real project, fill in a line: name and tags as shown on the
  // card (tags may break with <br>), and video: the file name in /videos without its ending
  // (e.g. 'Scene-7' for Scene-7_mp4.mp4 / Scene-7_webm.webm / Scene-7_poster.0000000.jpg), or
  // null for a placeholder. The button disappears when the list is used up.
  const MORE_PROJECTS = [
    { name: 'project 7', tags: 'industry &amp;<br>category.', video: null },
    { name: 'project 8', tags: 'industry &amp;<br>category.', video: null },
    { name: 'project 9', tags: 'industry &amp;<br>category.', video: null },
  ];
  let moreShown = 0;
  function moreLeft() { return MORE_PROJECTS.length - moreShown; }
  // ---- the blog section's row (2026-12-03, Figma 157:604): the stories stand side by side, the one in front at
  // 205 (phones: 20), 85 apart (phones: 40), running off both edges; the row has no ends (a story leaving on the left
  // comes back on the right). "click for more." under it moves it on by one; the stories themselves are links. ----
  const blTrack = document.querySelector('.bl-track');
  if (blTrack) {
    // (2026-12-14) with only a few stories the row repeats them, so it still fills the screen; the repeats are for the
    // eye and the mouse only (hidden from screen readers and the keyboard)
    const blOwn = [...blTrack.querySelectorAll('.bl-card')];
    for (let n = blOwn.length; n && n < 6; n += blOwn.length) blOwn.forEach((c) => {
      const d = c.cloneNode(true);
      d.setAttribute('aria-hidden', 'true');
      d.querySelectorAll('a').forEach((a) => { a.tabIndex = -1; });
      blTrack.appendChild(d);
    });
    const blCards = [...blTrack.querySelectorAll('.bl-card')];
    const blN = blCards.length;
    const blMore = document.querySelector('.bl-more');
    let blOff = 0, blTo = 0;
    const blRender = () => {
      const small = matchMedia('(max-width: 767px)').matches;
      const uu = probe.offsetWidth / 1000;                                    // (read on a click or resize, not per frame of a scroll)
      const W = blTrack.clientWidth, fl = (W - 1512 * uu) / 2;
      const x0 = small ? 20 * uu : fl + 205 * uu, pitch = (small ? 640 : 631) * uu;
      blCards.forEach((c, i) => {
        let s = (((i - blOff) % blN) + blN) % blN;
        if (s > blN - 2) s -= blN;                                              // one slot to the left of the front one
        c.style.transform = `translate3d(${(x0 + s * pitch).toFixed(1)}px,0,0)`;
        c.style.visibility = s * pitch + x0 > W + pitch || s * pitch + x0 < -2 * pitch ? 'hidden' : '';
      });
    };
    const blNext = () => {
      blTo += 1;
      const o = { v: blOff };
      gsap.to(o, { v: blTo, duration: window.WFM.reduced ? 0 : 0.9, ease: 'power3.inOut', overwrite: true,
        onUpdate: () => { blOff = o.v; blRender(); }, onComplete: () => { blOff = blTo; blRender(); } });
    };
    // (2026-12-03: the stories are links; only "click for more." under the row moves it on)
    if (blMore) blMore.addEventListener('click', blNext);
    blRender();
    let blRz;
    addEventListener('resize', () => { clearTimeout(blRz); blRz = setTimeout(blRender, 100); });
  }

  const showMoreBtn = document.querySelector('.show-more');
  if (showMoreBtn) showMoreBtn.addEventListener('click', () => {
    const work = document.querySelector('.work');
    const before = document.querySelectorAll('.proj').length;
    MORE_PROJECTS.slice(moreShown, moreShown + 3).forEach((p, k) => {
      const i = before + k;
      const card = document.createElement('a');
      card.className = `proj proj-${i + 1}`;
      card.style.setProperty('--i', i);
      card.setAttribute('aria-label', `${p.name} project`);
      card.innerHTML = p.video
        ? `<video class="proj-video" muted loop playsinline preload="metadata" poster="../videos/${p.video}_poster.0000000.jpg"><source src="../videos/${p.video}_webm.webm" type="video/webm"><source src="../videos/${p.video}_mp4.mp4" type="video/mp4"></video>`
        : '<span class="project-placeholder">video placeholder</span>';
      const name = document.createElement('p'), tags = document.createElement('p');
      name.className = 'proj-name'; tags.className = 'proj-tags';
      name.style.setProperty('--i', i); tags.style.setProperty('--i', i);
      name.textContent = `${p.name}.`; tags.innerHTML = p.tags;
      work.append(card, name, tags);
      moreShown++;
    });
    build();
    ScrollTrigger.refresh();
    // carry on to the first new project
    const next = window.V2 && window.V2.frames['p' + (before + 1)];
    if (next !== undefined && window.WFM.lenis) window.WFM.lenis.scrollTo(next, { duration: 1.4 });
  });

  build();

  // arriving from another page's menu or footer with a part of this page in the address
  // (/v2/#featured, 2026-11-27): start there. The mark is taken out of the address again.
  const jumpTo = decodeURIComponent(location.hash.slice(1));
  if (jumpTo && window.V2.frames[jumpTo] !== undefined) {
    history.replaceState(null, '', location.pathname + location.search);
    // once the page has loaded (and been rebuilt for its fonts), with Lenis measuring the full
    // page height again first: before that it can still cut the jump short at the old height
    const go = () => requestAnimationFrame(() => {
      const y = window.V2.frames[jumpTo];
      const lenis = window.WFM.lenis;
      if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); } else window.scrollTo(0, y);
    });
    if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
  }

  // (2026-12-14) only when a size really changed: the observer also fires once as it starts, which built it all twice
  const sizes = () => [probe.offsetWidth, probe.offsetHeight, document.querySelector('.stage').clientWidth].join();
  let rz, built = sizes();
  new ResizeObserver(() => {
    clearTimeout(rz);
    rz = setTimeout(() => { const s = sizes(); if (s === built) return; built = s; build(); ScrollTrigger.refresh(); }, 100);
  }).observe(probe);
})();
