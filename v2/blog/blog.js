// Blog posts (2026-12-03, Figma 268:2): the "other stories" row. The page itself (scrolling, footer, lines, the
// running text's line reveal) is the case studies' engine (../portfolio/case-study.js).
// The row: the stories stand side by side, the one in front at 205 (phones: 20), 20 px apart, running off
// both edges, with no ends (a story leaving on the left comes back on the right). "click for more." under it moves
// it on by one; each story is a link to its post.
(() => {
  'use strict';
  // the post's paragraphs rise in line by line as on the case studies (../shared-reveal.js; case-study.js, loaded
  // after this file, sets the motion up)
  if (window.v2SplitLines) window.v2SplitLines('.bp-body > p');
  const track = document.querySelector('.bp-track');
  if (!track) return;
  // (2026-12-14) with only a few stories the row repeats them, so it still fills the screen; the repeats are for the
  // eye and the mouse only (hidden from screen readers and the keyboard)
  const bpOwn = [...track.querySelectorAll('.bp-card')];
  for (let n = bpOwn.length; n && n < 6; n += bpOwn.length) bpOwn.forEach((c) => {
    const d = c.cloneNode(true);
    d.setAttribute('aria-hidden', 'true');
    d.querySelectorAll('a').forEach((a) => { a.tabIndex = -1; });
    track.appendChild(d);
  });
  const cards = [...track.querySelectorAll('.bp-card')];
  const N = cards.length;
  const more = document.querySelector('.bp-more');
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;width:calc(1000 * var(--au));height:0';
  document.body.appendChild(probe);
  let off = 0, to = 0;
  function render() {
    const small = matchMedia('(max-width: 767px)').matches;
    const au = probe.offsetWidth / 1000;                              // (read on a click or resize, never per scroll frame)
    const W = track.clientWidth;
    // (2026-12-03, the cofounder: 20 px between the stories at every size)
    const cardW = (small ? 600 : 361) * au;
    const x0 = (small ? 20 : 205) * au, pitch = cardW + 20;
    cards.forEach((c, i) => {
      let s = (((i - off) % N) + N) % N;
      if (s > N - 2) s -= N;                                          // one slot left of the front story
      const x = x0 + s * pitch;
      c.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      c.style.visibility = x > W + pitch || x < -2 * pitch ? 'hidden' : '';
    });
  }
  function next() {
    to += 1;
    const o = { v: off };
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!window.gsap || reduced) { off = to; render(); return; }
    gsap.to(o, { v: to, duration: 0.9, ease: 'power3.inOut', overwrite: true,
      onUpdate: () => { off = o.v; render(); }, onComplete: () => { off = to; render(); } });
  }
  if (more) more.addEventListener('click', next);
  render();
  let rz;
  addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(render, 100); });
})();
