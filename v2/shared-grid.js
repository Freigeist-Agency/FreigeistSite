// The live site's "(latest) creations." project grid (www.freigeist.agency home page, measured 2026-12-01 at 1440),
// shared by the v2 home page (v2.js, its featured projects) and the portfolio page (portfolio/portfolio.js).
//
// Positioning (live, in % of the screen's width, vw): two columns 48.5vw wide, 1vw from the edges and 1vw apart;
// the left column starts 10vw down, the right one 25vw; 5vw between cards. Cards come in a pattern of six:
//   left:  3/4 wide pushed right, 1/2 wide a quarter in, full width
//   right: full width, 1/2 wide a quarter in, 3/4 wide pushed left
// Each card is a 16:9 video with a label row under it (the name on the left, the industry on the right at 65%).
// Phones (no live layout to copy at that size): one column, full width, 20 of the 820 canvas from the edges.
//
// Motion (live: Webflow interaction i-3462393e / timeline t-29ae62b8): each video opens downward from a 1vw
// strip to its full height, eased sine.inOut, over 0.25 - 0.78 of the scroll from its top entering the bottom
// of the screen until it is past the top (that span is one screen plus the strip). The label row rides on the
// video's bottom edge. Here the video is uncovered with a clip path (no layout work per frame) instead of
// changing its box's height.
//
//   const g = window.v2Grid(container, { cards, names, tags });
//   const L = g.layout({ W, small, u, top });   // place everything; returns { items: [{ top, h, ... }], bottom }
//   g.progress(i, screenTop, vh)                 // 0..1 eased opening for card i with its top at screenTop
//   g.apply(i, p)                                // draw card i at that opening
(() => {
  'use strict';
  const PATTERN = [                                          // [column, width share, x share of the column]
    [0, 0.75, 0.25], [0, 0.5, 0.25], [0, 1, 0],
    [1, 1, 0], [1, 0.5, 0.25], [1, 0.75, 0],
  ];
  const ORDER = [0, 3, 1, 4, 2, 5];                          // live order down the page: left, right, left, ...
  const START = 0.25, SPAN = 0.53;
  const sine = (t) => -(Math.cos(Math.PI * t) - 1) / 2;

  window.v2Grid = function (container, { cards, names, tags }) {
    let items = [], strip = 0, labelH = 0;
    container.classList.add('is-grid');
    // the tags read as one line here ("events & music.")
    tags.forEach((t) => { if (!t.__line) { t.__line = true; t.innerHTML = t.innerHTML.replace(/<br\s*\/?>/gi, ' '); } });

    function layout({ W, small, u, top }) {
      const vw = W / 100;
      strip = vw;                                            // the strip a closed video shows (live: its 1vw padding)
      const fs = Math.max(12, 16 * u);
      // the labels' own sizes (2026-12-03: the blog's "story title." is 24, its "read length" 16; the projects' both 16),
      // read once here: the row is as tall as the name's line plus the live site's 14.4 above and below
      const fsN = names[0] ? parseFloat(getComputedStyle(names[0]).fontSize) || fs : fs;
      const fsT = tags[0] ? parseFloat(getComputedStyle(tags[0]).fontSize) || fs : fs;
      // a page can set its own gap from the image to the labels' tops (--label-gap; 2026-12-03: the blog page, 10 px),
      // with the name and the tag top-aligned; otherwise the live site's 14.4 and the tag level with the name
      const gapCss = parseFloat(getComputedStyle(container).getPropertyValue('--label-gap'));
      const lgap = isNaN(gapCss) ? 0.9 * fs : gapCss;
      labelH = lgap + fsN * 1.2 + 0.9 * fs;                  // live: 16 px text, 14.4 px above and below
      const gap = 5 * vw;
      items = [];
      if (small) {
        const m = 20 * u, w = W - 2 * m;
        let y = top;
        cards.forEach((el, i) => {
          const h = w * 9 / 16;
          items.push({ el, name: names[i], tag: tags[i], x: m, top: y, w, h });
          y += h + labelH + gap;
        });
      } else {
        const colW = (W - 3 * vw) / 2, colX = [vw, 2 * vw + colW];
        const y = [top + 10 * vw, top + 25 * vw];
        // live order: the pattern's six in turn (left, right, left, ...), each going to its column; cards 7+
        // repeat the pattern under the first six
        cards.forEach((el, i) => {
          const [col, ws, xs] = PATTERN[ORDER[i % 6]];
          const w = colW * ws, h = w * 9 / 16;
          items.push({ el, name: names[i], tag: tags[i], x: colX[col] + colW * xs, top: y[col], w, h });
          y[col] += h + labelH + gap;
        });
      }
      const lineH = fsN * 1.2;
      const tagDown = isNaN(gapCss) ? Math.max(0, (fsN - fsT) / 2) : 0;            // a smaller tag sits level with the name (Figma: 4 lower for 24 / 16)
      items.forEach((it) => {
        // a name wider than its card wraps within it (2026-12-14: the blog's long titles on tablets)
        if (it.name) { const n = it.name.style; n.whiteSpace = n.width = ''; if (it.name.offsetWidth > it.w) { n.whiteSpace = 'normal'; n.width = it.w + 'px'; } }
        // a label row too narrow for the name and the tags side by side: the tags go under the name
        it.stack = !!(it.name && it.tag && it.name.offsetWidth + it.tag.offsetWidth + 0.75 * fs > it.w);
        const s = it.el.style;
        s.left = it.x + 'px'; s.top = it.top + 'px'; s.width = it.w + 'px'; s.height = it.h + 'px';
        if (it.name) { it.name.style.left = it.x + 'px'; it.name.style.top = (it.top + it.h + lgap) + 'px'; }
        if (it.tag) { it.tag.style.left = (it.stack ? it.x : it.x + it.w) + 'px'; it.tag.style.top = (it.top + it.h + lgap + (it.stack ? Math.max(lineH, it.name.offsetHeight) : tagDown)) + 'px'; }
        it.p = -1;
      });
      const bottom = Math.max(...items.map((it) => it.top + it.h + labelH));
      return { items, bottom, strip, labelH };
    }
    // the opening for a card whose top is at screenTop on a screen vh tall (live scroll span: vh + strip)
    function progress(i, screenTop, vh) {
      const p = (vh - screenTop) / (vh + strip);
      return sine(Math.max(0, Math.min(1, (p - START) / SPAN)));
    }
    function apply(i, p) {
      const it = items[i];
      if (!it || it.p === p) return;
      it.p = p;
      const hidden = (1 - p) * (it.h - strip);
      it.el.style.clipPath = `inset(0px 0px ${hidden.toFixed(1)}px 0px)`;
      const ty = `translate3d(0,${(-hidden).toFixed(1)}px,0)`;
      if (it.name) it.name.style.transform = ty;
      if (it.tag) it.tag.style.transform = it.stack ? ty : ty + ' translateX(-100%)';
    }
    // for scroll timelines: the scroll span (relative to the moment the card's top is at the screen's bottom)
    // over which card i opens
    function span(vh) { return { from: START * (vh + strip), length: SPAN * (vh + strip) }; }
    return { layout, progress, apply, span, get items() { return items; } };
  };
})();
