// The brand guidelines' line elements, shared by every v2 page (moved out of v2.js on 2026-11-27 so
// the services page draws exactly the same lines). Each page calls window.v2BuildLines(tl, options)
// from its own build, with its own scrolled timeline. Unchanged code otherwise.
(() => {
  'use strict';
  // Thin lines in the background of the white sections (under every video, box and word; first
  // in the stage), as in the brand guidelines: long diagonals that bounce
  // off the screen's sides and big arcs. They are laid out along the whole scroll (y = scroll
  // position), so a line simply runs on from one section into the next and is never cut at a
  // section's edge; the layer shows the slice of that long strip at the current scroll (its
  // viewBox moves with the scroll). Each line draws itself in just ahead of the bottom of the
  // screen as you scroll down, and undraws scrolling back up. They start once the hero video has
  // shrunk away, step aside while the statement video fills the screen, and end under the
  // closing video. Built once per build; per frame only attributes change, nothing is measured.
  const SVGNS = 'http://www.w3.org/2000/svg';
  // Each line moves at its own speed (2026-11-22, "more dynamic"): a line with speed s sits in a
  // strip that slides s pixels per pixel scrolled, so some drift slower than the page and some
  // run faster, and they slide past one another. Each line's drawing is timed to its own speed,
  // so its tip still sits 85% down the screen, every line starts drawing as the hero video starts
  // to shrink (startScroll), and every line's far end stays under the rising footer.
  // svg: draw into another layer than the page's .lines (the services page's black section, 2026-11-27)
  window.v2BuildLines = function buildLines(tl, { W, vh, u, small, total, startScroll, endScroll, hideFrom, hideTo, svg, enterY }) {
    const linesSvg = svg || document.querySelector('.lines');
    if (!linesSvg) return;
    linesSvg.textContent = '';
    // every line sits in one group with an id, so a page can show them a second time elsewhere with
    // <use href="#v2-lines"> (the services page shows them over its black band, 2026-11-27)
    const all = document.createElementNS(SVGNS, 'g');
    if (!svg) all.id = 'v2-lines';
    linesSvg.appendChild(all);
    linesSvg.setAttribute('viewBox', `0 0 ${W} ${vh}`);
    // (2026-12-15) the lines are faint on the light page; a second copy that only lights up dark backgrounds
    // (screen) keeps them as visible as before over the black sections. It shows the same lines (<use>).
    let darkSvg = null;
    if (!svg) {
      darkSvg = linesSvg.nextElementSibling && linesSvg.nextElementSibling.classList.contains('lines-dark') ? linesSvg.nextElementSibling : null;
      if (!darkSvg) {
        darkSvg = document.createElementNS(SVGNS, 'svg');
        darkSvg.setAttribute('class', 'lines lines-dark');
        darkSvg.setAttribute('aria-hidden', 'true');
        darkSvg.setAttribute('preserveAspectRatio', 'none');
        const use = document.createElementNS(SVGNS, 'use');
        use.setAttribute('href', '#v2-lines');
        darkSvg.appendChild(use);
        linesSvg.after(darkSvg);
      }
    }
    const layers = darkSvg ? [linesSvg, darkSvg] : linesSvg;
    gsap.set(layers, { opacity: 1 });
    const lead = 0.85 * vh;                      // the drawn tip sits 85% down the screen
    // enterY (2026-11-27, the services page's black section): the lines that start at startScroll
    // enter at this height instead of at the tip's; their tip then runs down to its usual height
    // CATCH times as fast as the page scrolls, and from there on draws as usual
    const enter = enterY == null ? lead : Math.min(lead, Math.max(0, enterY));
    const CATCH = 3;
    const T1 = (lead - enter) / CATCH;           // scroll it takes the tip to get down to lead
    const groups = [];                           // [group, speed]
    // d is in the line's own strip (y = s x scroll + screen y); start / end are scroll positions
    const add = (d, len, start, end, s, L1 = 0, t1 = 0) => {
      const g = document.createElementNS(SVGNS, 'g');
      const p = document.createElementNS(SVGNS, 'path');
      p.setAttribute('d', d);
      p.style.strokeDasharray = `${len} ${len + 4}`;
      p.style.strokeDashoffset = String(len + 2);                    // nothing drawn yet (no cap dot)
      g.appendChild(p);
      all.appendChild(g);
      groups.push([g, s]);
      // nothing may run past the end of the scroll: the timeline would grow longer than the
      // scroll and every animation would drift ahead of it. A line still drawing at the end
      // (under the footer by then) stops where it has got to.
      const stop = Math.min(end, total);
      if (stop <= start) return;                 // starts after the end: never seen
      // drawn length at scroll t: L1 over the first t1 (the entry), then evenly to len at end
      const at = (t) => (t <= start + t1 ? (t1 ? L1 * (t - start) / t1 : 0) : L1 + (len - L1) * (t - start - t1) / Math.max(1e-6, end - start - t1));
      if (t1 > 0) {
        const e1 = Math.min(start + t1, stop);
        tl.fromTo(p, { strokeDashoffset: len + 2 }, { strokeDashoffset: len + 2 - at(e1), duration: e1 - start, immediateRender: false }, start);
        if (stop > e1) tl.fromTo(p, { strokeDashoffset: len + 2 - at(e1) }, { strokeDashoffset: len + 2 - at(stop), duration: stop - e1, immediateRender: false }, e1);
      } else {
        const offsetAtStop = (len + 2) * (1 - (stop - start) / (end - start));
        tl.fromTo(p, { strokeDashoffset: len + 2 }, { strokeDashoffset: offsetAtStop, duration: stop - start, immediateRender: false }, start);
      }
    };
    // diagonals at a fixed slant, bouncing from side to side down to the end. No line starts or
    // turns on the page (2026-11-22): each starts just beyond a side of the screen and bounces
    // just beyond the sides, so only lines passing through are ever seen.
    const OUT = 30;                              // px beyond the screen's sides
    const bounce = (goingRight, rise, s) => {    // rise: strip length it takes to cross the screen once
      const span = W + 2 * OUT, m = span / rise; // sideways per unit down
      const from = s * startScroll + enter, to = s * endScroll + 1.5 * vh;
      let x = goingRight ? -OUT : W + OUT, y = from, dir = goingRight ? 1 : -1, d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      while (y < to) {                           // the last stretch also runs on to a side, so the
        const toWall = dir > 0 ? W + OUT - x : x + OUT;               // line ends off the page too
        const dy = toWall / m;
        x += dir * dy * m; y += dy; d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
        dir = -dir;
      }
      const k = Math.sqrt(1 + m * m);                                 // length per unit down (fixed slant)
      const len = (y - from) * k;
      add(d, len, startScroll, (y - lead) / s, s, k * ((lead - enter) + s * T1), T1);
    };
    bounce(true, (small ? 1.7 : 1.5) * vh, 0.75);                    // drifts behind the page
    bounce(false, (small ? 3.1 : 2.6) * vh, 1.3);                    // runs ahead of it
    // arcs: big circles centred beyond a side of the screen, alternating sides, one every ~2.4
    // screens of scroll, each at its own speed; only the half facing into the screen is drawn
    const R = small ? 1.15 * W : 0.95 * Math.max(W, vh);
    const ARC_SPEEDS = [0.6, 1.15, 0.85, 1.4, 1];
    for (let S = startScroll, k = 0; S < endScroll; S += 2.4 * vh, k++) {   // S: scroll where it starts
      const s = ARC_SPEEDS[k % ARC_SPEEDS.length];
      const first = k === 0, top = s * S + (first ? enter : lead), cy = top + R;
      const left = k % 2 === 0, cx = left ? -0.35 * W : 1.35 * W;
      const d = `M${cx.toFixed(1)} ${top.toFixed(1)}A${R.toFixed(1)} ${R.toFixed(1)} 0 0 ${left ? 1 : 0} ${cx.toFixed(1)} ${(cy + R).toFixed(1)}`;
      // on a half circle the length to a depth v below its top is R acos(1 - v / R)
      const v1 = first ? Math.min(2 * R, (lead - enter) + s * T1) : 0;
      add(d, Math.PI * R, S, (cy + R - lead) / s, s, first ? R * Math.acos(1 - v1 / R) : 0, first ? T1 : 0);
    }
    // the layer shows the slice at the current scroll; each line's strip is shifted so it slides
    // at its own speed (screen y = strip y - s x scroll). Steps aside over the full-screen video.
    const view = { y: 0 };
    const place = () => {
      const vb = `0 ${view.y.toFixed(1)} ${W} ${vh}`;
      linesSvg.setAttribute('viewBox', vb);
      if (darkSvg) darkSvg.setAttribute('viewBox', vb);
      groups.forEach(([g, s]) => g.setAttribute('transform', `translate(0 ${((1 - s) * view.y).toFixed(1)})`));
    };
    tl.fromTo(view, { y: 0 }, { y: total, duration: total, onUpdate: place }, 0);
    // a page with nothing to step aside for leaves hideFrom out (the services page)
    if (hideFrom != null) tl.to(layers, { opacity: 0, duration: 150 * u }, hideFrom)
      .to(layers, { opacity: 1, duration: 150 * u, immediateRender: false }, hideTo);
  };
})();
