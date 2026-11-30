// The home page's logo block morph (v2.js: "the hero's logo block -> the navbar's left element", Figma frame 12 ->
// Nav 63:394), shared by the other v2 pages (2026-11-30, so they open, and the loader lands, exactly as the home
// page does): the block starts as the hero's big block (491 x 208, the icon cut into its bottom, 10 in from the
// screen's left edge, as in Figma frame 12) and turns into the navbar's slim block (491 x 50) as you scroll. The
// two outlines have the same commands, number for number, so the morph eases every number from one to the
// other; the block also moves from its hero spot to the screen's edge.
//
//   const logo = window.v2Logo();        once
//   logo.measure();                      in every build, before anything moves
//   logo.attach(tl, { u, vh, oy });      in every build: the morph over the home page's distance on that timeline
//   logo.set(t)                          or drive it yourself (0 = hero block, 1 = navbar)
(() => {
  'use strict';
  const HERO = 'M491 208H448.104L441.155 134.898L441.038 133.659L440.148 132.817L409.156 103.453L407.622 102L405.464 102.531L334.31 120.054L332.509 120.497L331.418 122.361L281.288 208H0V0H491V208ZM435.134 136.571C435.397 143.294 436.674 175.895 437.933 208H303.137L338.59 128.284C342.442 127.288 401.727 111.961 405.418 111.007C408.339 113.52 433.424 135.101 435.134 136.571ZM401.146 186.235L424.997 176.767V158.743L401.146 186.235ZM351.983 169.43L389.901 185.004L358.173 147.415L351.983 169.43Z';
  const NAV = 'M491 50H62.6738L60.5615 28.0742L60.5254 27.6943L60.249 27.4365L50.6318 18.4453L50.1553 18L49.4854 18.1631L27.4043 23.5283L26.8457 23.6641L26.5068 24.2354L11.2227 50H0V0H491V50ZM58.6934 28.5869C58.7739 30.6143 59.1595 40.3198 59.5439 50H17.9385L28.7334 26.0488C29.9322 25.743 48.3271 21.0498 49.4717 20.7578C50.3781 21.5273 58.1634 28.137 58.6934 28.5869ZM48.1455 43.7949L55.5469 40.8955V35.376L48.1455 43.7949ZM32.8896 38.6484L44.6562 43.418L34.8105 31.9072L32.8896 38.6484Z';
  const NUM = /-?\d*\.?\d+(?:e-?\d+)?/g;
  let api = null;
  window.v2Logo = function () {
    if (api) return api;
    const svg = document.querySelector('.logo-block');
    const path = svg && svg.querySelector('path');
    if (!path) return (api = { measure() {}, attach() {}, set() {}, redraw() {}, atTop: () => false });
    const a = HERO.match(NUM).map(Number), b = NAV.match(NUM).map(Number), parts = HERO.split(NUM);
    svg.classList.add('is-morph');                                // (the CSS puts it at the hero spot)
    let t = 0, last = -1, left = 0;
    const draw = () => {
      if (t === last) return;
      last = t;
      let d = parts[0];
      for (let i = 0; i < a.length; i++) d += +(a[i] + (b[i] - a[i]) * t).toFixed(3) + parts[i + 1];
      path.setAttribute('d', d);
      svg.setAttribute('viewBox', '0 0 491 ' + (208 + (50 - 208) * t).toFixed(3));
      svg.style.transform = t ? 'translateX(' + (-left * t).toFixed(2) + 'px)' : '';
    };
    draw();
    const state = { t: 0 };
    api = {
      measure() { svg.style.transform = ''; svg.style.width = ''; left = svg.getBoundingClientRect().left; last = -1; draw(); },
      set(v) { t = Math.max(0, Math.min(1, v)); draw(); },
      redraw() { last = -1; draw(); },
      atTop: () => t < 0.02,                                     // (still the hero block, give or take a pixel)
      // the home page's distance: until its "we" has risen into place (frame 12 -> 23)
      attach(tl, { u, vh, oy }) {
        const d = Math.max(1, Math.max(oy + 1100 * u, vh + 20 * u) - (oy + 799 * u));
        state.t = 0;
        tl.fromTo(state, { t: 0 }, { t: 1, duration: d, immediateRender: false, onUpdate: () => api.set(state.t) }, 0);
        api.set(Math.min(1, tl.time() / d));
      },
    };
    return api;
  };
})();
