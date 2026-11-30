// The home page's paragraph line reveal (v2.js lineReveal, ported from mtm-coiffure js/word-reveal.js), shared by
// the other v2 pages (2026-11-30, "sitewide text animations to match the home page"). Same motion: each line of
// a running text rises 0.6em and fades in with a back.out(1.7) pop, line by line, scrubbed by the scroll (so
// scrolling back up hides it again). A line starts when the line itself has come up on screen (its bottom,
// 0.6em lower, 3% of the screen above the screen's bottom), found by sampling the page's own scroll timeline at
// build time (never while scrolling), and at least one line-height of scroll after the line above it. A text
// already on screen at the top of the page is left plain.
//
//   window.v2SplitLines(selectors)              once: split those texts into words (screen readers get one copy)
//   window.v2RevealLines(tl, { vh })            in every build, after the timeline is complete
(() => {
  'use strict';
  const FROM_Y = '0.6em', EASE = 'back.out(1.7)';
  const MARGIN_VH = 0.03, SPAN_VH = 0.2, MIN_SPAN_VH = 0.03;
  const paras = [];                                     // { el, words }

  window.v2SplitLines = function (selectors) {
    document.querySelectorAll(selectors).forEach((el) => {
      if (el.__split) return;
      el.__split = true;
      const sr = document.createElement(el.tagName === 'LI' ? 'span' : 'p');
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
            part.match(/[^-]+-?|-/g).forEach((piece) => {      // a line may break after a hyphen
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
  };

  // ---- The word fill (2026-11-30, the cofounder's reference recording): a running text starts light (FROM)
  // and fills in word by word as you scroll, a soft edge of SPREAD words wide, scrubbed (back up empties it
  // again). v2SplitWords(el) splits a text once and returns its words; v2FillWords(tl, words, start, end)
  // puts the fill on a scroll timeline between two scroll positions. ----
  const FILL_FROM = 0.22, FILL_SPREAD = 4;
  window.v2SplitWords = function (el) {
    if (!el) return [];
    if (el.__words) return el.__words;
    const sr = document.createElement(el.tagName === 'LI' ? 'span' : 'p');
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
          const w = document.createElement('span');
          w.className = 'wr-word';
          w.textContent = part;
          frag.appendChild(w);
          words.push(w);
        });
        node.replaceChild(frag, n);
      } else if (n.nodeType === 1 && n.tagName !== 'BR') split(n);
    });
    split(el);
    el.__words = words;
    return words;
  };
  window.v2FillWords = function (tl, words, start, end) {
    const n = words.length;
    if (!n || !window.gsap) return;
    gsap.set(words, { clearProps: 'transform', opacity: FILL_FROM });
    if (!(end > start)) return;
    const step = (end - start) / (n + FILL_SPREAD - 1), dur = step * FILL_SPREAD;
    words.forEach((w, i) => tl.fromTo(w, { opacity: FILL_FROM }, { opacity: 1, duration: dur, ease: 'none', immediateRender: false }, start + i * step));
    return step;                                          // scroll per word (for timing other things to the fill)
  };

  window.v2RevealLines = function (tl, { vh }) {
    if (!paras.length || !window.gsap) return;
    const now = tl.time();
    const margin = MARGIN_VH * vh, span = SPAN_VH * vh, minSpan = MIN_SPAN_VH * vh;
    // the lines as the browser laid them out (offsets ignore transforms)
    const plans = paras.map(({ el, words }) => {
      gsap.set(words, { clearProps: 'transform,opacity' });
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const lines = [];
      words.forEach((w) => {
        const mid = w.offsetTop + w.offsetHeight / 2, last = lines[lines.length - 1];
        if (!last || Math.abs(mid - last.mid) > 0.4 * fs) lines.push({ mid, top: w.offsetTop, bottom: w.offsetTop + w.offsetHeight, words: [w] });
        else { last.words.push(w); last.bottom = Math.max(last.bottom, w.offsetTop + w.offsetHeight); }
      });
      return { el, fs, lines, open: lines.map(() => null) };
    });
    // on screen at the top of the page: left plain
    tl.time(0);
    plans.forEach((p) => { const r = p.el.getBoundingClientRect(); p.plain = r.top < vh && r.bottom > 0; });
    // sample the whole timeline: the first moment each line is fully on screen
    const end = tl.duration(), step = Math.max(20, vh / 40);
    for (let t = 0; t <= end; t += step) {
      tl.time(t);
      plans.forEach((p) => {
        if (p.plain || p.open.every((o) => o !== null)) return;
        const r = p.el.getBoundingClientRect(), k = p.el.offsetHeight ? r.height / p.el.offsetHeight : 1;
        p.lines.forEach((ln, j) => {
          if (p.open[j] !== null) return;
          const top = r.top + ln.top * k, bottom = r.top + ln.bottom * k;
          if (top >= 0 && bottom + 0.6 * p.fs * k <= vh - margin) p.open[j] = t;
        });
      });
    }
    plans.forEach(({ el, lines, open, plain }) => {
      if (plain) return;
      const k = el.getBoundingClientRect().height / (el.offsetHeight || 1);
      lines.forEach((ln, j) => {
        if (open[j] === null) return;                                // never fully on screen: left plain
        const start = j && lines[j].prev != null ? Math.max(open[j], ln.prev) : open[j];
        if (j + 1 < lines.length) lines[j + 1].prev = start + (lines[j + 1].top - ln.top) * k;
        const len = Math.min(Math.max(span, minSpan), end - start);   // (never past the end of the scroll)
        if (len <= 1) return;
        gsap.set(ln.words, { y: FROM_Y, opacity: 0 });
        tl.fromTo(ln.words, { y: FROM_Y, opacity: 0 }, { y: 0, opacity: 1, ease: EASE, duration: len, immediateRender: false }, start);
      });
    });
    tl.time(now);
  };
})();
