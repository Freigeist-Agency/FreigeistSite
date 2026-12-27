// menu. Services and workshops open with their plus (and the burger on phone and
// tablet). The open bar lies over the page; the page behind keeps scrolling.
{
  const nav = document.querySelector('.nav');
  const burger = nav.querySelector('.burger');
  const toggles = [...nav.querySelectorAll('.nav-list > button')];
  const wide = matchMedia('(min-width: 1100px)');
  let open = false, seenW = innerWidth;

  const set = (isOpen, sub = null) => {
    open = isOpen;
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
    toggles.forEach(b => {
      b.setAttribute('aria-expanded', b === sub);
      b.nextElementSibling.classList.toggle('open', b === sub);
    });
  };

  burger.addEventListener('click', () => set(!open));
  toggles.forEach(b => b.addEventListener('click', () => {
    const isThis = b.getAttribute('aria-expanded') === 'true';
    // on wide screens closing a panel closes the menu; in the phone list it folds up
    set(wide.matches ? !isThis : true, isThis ? null : b);
  }));
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  // a click anywhere else only closes the menu, it does not also press what is under it
  addEventListener('click', e => {
    if (!open || nav.contains(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    set(false);
  }, true);
  addEventListener('keydown', e => {
    if (!open || e.key !== 'Escape') return;
    const from = toggles.find(b => b.getAttribute('aria-expanded') === 'true');
    set(false);
    (wide.matches ? from : burger)?.focus({ preventScroll: true });
  });
  // a phone's address bar changes only the height, which must not close the menu
  addEventListener('resize', () => { if (innerWidth !== seenW) { seenW = innerWidth; set(false); } });
}

// navbar: turns white once the page is half way down the hero. The hero height is
// cached, and a phone's address bar sliding in or out does not count as a resize.
const nav = document.querySelector('.nav');
const hero = document.querySelector('.hero');
let half, seenW, seenH;
const paintNav = () => {
  // 40px of slack on the way back, so it cannot flicker on the line
  const solid = scrollY >= (nav.classList.contains('solid') ? half - 40 : half);
  nav.classList.toggle('solid', solid);
};
const measure = () => {
  if (innerWidth === seenW && Math.abs(innerHeight - seenH) < 150) return;
  seenW = innerWidth; seenH = innerHeight;
  half = hero.offsetHeight / 2;
  paintNav();
};
measure();
addEventListener('scroll', paintNav, { passive: true });
addEventListener('resize', measure);
// no animation for the first paint, e.g. after a reload further down the page
requestAnimationFrame(() => requestAnimationFrame(() => { paintNav(); nav.classList.add('ready'); }));

// tool logos: three rows, positions taken from the Figma frame (design pixels)
const logos = [
  // file, width, height, offset inside one run of the row
  ['logo-google-ads.png', 111, 37, 0], ['logo-claude.svg', 59, 33, 145],
  ['logo-zapier.svg', 62, 33, 224], ['logo-meta.svg', 66, 27, 319],
  ['logo-figma.png', 39, 22, 421], ['logo-adobe-cc.png', 32, 16, 476],
  ['logo-pipedrive.svg', 84, 36, 529], ['logo-hubspot.png', 53, 33, 640],
];
const rows = [{ start: 24, every: 741 }, { start: -302, every: 741 }, { start: -145, every: 741 }];
const holder = document.querySelector('.logo-rows');
for (const { start, every } of rows) {
  const row = document.createElement('div'), track = document.createElement('div');
  row.className = 'logo-row';
  // enough runs on both sides that one run of travel never shows a gap
  for (let run = -2; run <= 2; run++) {
    for (const [file, w, h, x] of logos) {
      const left = start + run * every + x;
      const img = new Image();
      img.src = 'assets/' + file;
      img.alt = '';
      // centred in the row so narrow screens keep the middle of the design
      img.style.cssText = `left:calc(50% + ${left - 411} * var(--u));width:calc(${w} * var(--u));height:calc(${h} * var(--u))`;
      track.append(img);
    }
  }
  row.append(track);
  holder.append(row);
}

// partner arrows: move the three portraits round; the one in the middle shows its card
const partners = [...document.querySelectorAll('.partner')];
const places = ['is-left', 'is-mid', 'is-right'];
const order = [0, 1, 2]; // place of each portrait
function place() {
  partners.forEach((p, i) => {
    p.classList.remove(...places, 'has-bio');
    p.classList.add(places[order[i]]);
    if (order[i] === 1 && p.querySelector('figcaption')) p.classList.add('has-bio');
  });
}
document.querySelectorAll('[data-turn]').forEach(b => b.addEventListener('click', () => {
  const step = Number(b.dataset.turn);
  order.forEach((at, i) => { order[i] = (at - step + 3) % 3; });
  place();
}));
place();

// blog arrows scroll the cards where they do not all fit
const posts = document.querySelector('.posts');
document.querySelectorAll('[data-scroll]').forEach(b => b.addEventListener('click', () => {
  posts.scrollBy({ left: Number(b.dataset.scroll) * posts.firstElementChild.offsetWidth, behavior: 'smooth' });
}));

// sectors: scroll-driven. The block grows until it is as wide as the page grid,
// the labels appear, then it scrolls on with the page.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const q = s => document.querySelector('.sectors ' + s);
  const section = document.querySelector('.sectors'), body = document.querySelector('.body');
  const next = document.getElementById('services');
  const stage = q('.stage'), card = q('.card'), img = q('.card > img'), shade = q('.shade'), say = q('.say');
  const w1 = q('.w1'), w2 = q('.w2'), thin = q('.thin'), bold = q('.bold');
  const tags = [...section.querySelectorAll('.tags li')];
  const clamp = v => Math.max(0, Math.min(1, v));
  const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const mix = (a, b, t) => a + (b - a) * t;
  let m, queued, last;
  document.documentElement.classList.add('motion');

  const measure = () => {
    const W = stage.offsetWidth, H = stage.offsetHeight;
    const small = innerWidth < 1100, phone = innerWidth < 600, u = small ? .8 : Math.min(1, document.documentElement.clientWidth / 1512);
    const colL = body.getBoundingClientRect().left;
    const cw = small ? Math.min(W - 40, 868 * u) : 868 * u, ch = small ? Math.max(cw * 428 / 868, 190) : 428 * u;
    const lh = parseFloat(getComputedStyle(w1).fontSize) * 1.08;
    // where each title line sits in the large layout, and where it sat in the small block
    const middle = el => { let y = el.offsetHeight / 2; for (; el && el !== card; el = el.offsetParent) y += el.offsetTop; return y - H / 2; };
    // the large size: under the navbar, as wide as the grid (the stage itself)
    const nav = small ? 68 : 75 * u;
    const endBottom = H - (phone ? 0 : Math.min(colL, 50 * u));
    const gap = phone ? 48 : Math.min(80 * u, H * .08);
    m = {
      W, H, cw, ch, endTop: nav, endBottom, gap,
      top: section.getBoundingClientRect().top + scrollY,
      d1: -lh / 2 - middle(w1), d2: lh / 2 - middle(w2),
    };
    // the next section sits just below the image when the stage lets go
    next.style.marginTop = `${m.endBottom + gap - H}px`;
    last = null;
    paint();
  };

  const paint = () => {
    queued = false;
    const S = Math.max(-.5, Math.min(1.5, (scrollY - m.top) / m.H));
    if (S === last) return;
    last = S;
    const grow = ease((S + .35) / .95);                    // small block to grid width
    const x = (m.W - m.cw) / 2 * (1 - grow);
    const top = mix((m.H - m.ch) / 2, m.endTop, grow);
    const bottom = mix(m.H - (m.H - m.ch) / 2, m.endBottom, grow);
    const centre = (top + bottom) / 2 - m.H / 2;
    card.style.clipPath = `inset(${top}px ${x}px ${m.H - bottom}px)`;
    const fit = Math.max((m.W - 2 * x) / m.W, (bottom - top) / m.H);   // image follows the card
    img.style.transform = `translateY(${centre}px) scale(${fit * 1.12})`;
    shade.style.opacity = mix(.65, .88, grow);
    say.style.transform = `translateY(${centre}px)`;

    const open = ease((S - .1) / .65);       // the two title lines part
    w1.style.transform = `translateY(${m.d1 * (1 - open)}px)`;
    w2.style.transform = `translateY(${m.d2 * (1 - open)}px)`;
    const weight = ease((S - .3) / .3);
    thin.style.opacity = 1 - weight;
    bold.style.opacity = weight;
    for (const tag of tags) {                // labels pop in one by one
      const t = ease((S - .3 - tag.dataset.o * .06) / .25);
      tag.style.opacity = t;
      tag.style.transform = `scale(${mix(.4, 1, t)})`;
    }
  };

  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true });
  new ResizeObserver(measure).observe(body);
  addEventListener('resize', measure);
  document.fonts.ready.then(measure);
  measure();
}

// service cards: the stack steps down in size, 90% at the back, 94% in the middle and
// 98% for the front card as the next section comes in. Covered cards fade to 80%.
// The sticking itself is plain CSS. Positions are measured once, not per frame.
{
  const section = document.querySelector('.services'), head = section.querySelector('.services-head');
  const cards = [...section.querySelectorAll('.service')];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let m, queued;
  const measure = () => {
    if (getComputedStyle(cards[0]).position !== 'sticky') { m = null; cards.forEach(c => { c.style.transform = c.firstElementChild.style.opacity = ''; }); return; }
    const h = cards[0].offsetHeight;
    // where each card would be without sticking
    let y = section.getBoundingClientRect().top + scrollY + parseFloat(getComputedStyle(section).paddingTop) + head.offsetHeight + parseFloat(getComputedStyle(head).marginBottom) + parseFloat(getComputedStyle(cards[0]).marginTop);
    const after = section.nextElementSibling.getBoundingClientRect().top + scrollY;
    m = { h, after, items: cards.map(c => { const s = getComputedStyle(c), item = { y, top: parseFloat(s.top) }; y += h + parseFloat(s.marginBottom); return item; }) };
    paint();
  };
  const paint = () => {
    queued = false;
    if (!m || still.matches) return;
    const clamp = v => Math.max(0, Math.min(1, v));
    // how far each card has been covered by the one after it
    const over = [0, 1].map(i => clamp((m.items[i].top + m.h - (m.items[i + 1].y - scrollY)) / (m.h - 20)));
    const coming = clamp((innerHeight - (m.after - scrollY)) / (innerHeight * .35));
    const scale = [1 - .06 * over[0] - .04 * over[1], 1 - .06 * over[1], 1 - .02 * coming];
    cards.forEach((c, i) => {
      c.style.transform = scale[i] < 1 ? `scale(${scale[i]})` : '';
      c.firstElementChild.style.opacity = i < 2 ? 1 - .2 * over[i] : 1;
    });
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(paint); } }, { passive: true });
  addEventListener('resize', measure);
  new ResizeObserver(measure).observe(document.querySelector('.body'));
  document.fonts.ready.then(measure);

  // videos load and play only while on screen
  const watch = new IntersectionObserver(seen => seen.forEach(({ target, isIntersecting }) => {
    if (isIntersecting && !still.matches) target.play().catch(() => {});
    else target.pause();
  }), { rootMargin: '200px' });
  section.querySelectorAll('video').forEach(v => watch.observe(v));
}

// success stories: both arrows do the same move, the top card lifts out and tucks
// under the others. "next" leaves the following story on top, "previous" the one
// before. The picture on the left belongs to the top card and cross-fades with it.
{
  const box = document.querySelector('.stories');
  const cards = [...box.querySelectorAll('.pile article')], shots = [...box.querySelectorAll('.shot img')];
  const [prev, next] = box.querySelectorAll('.arrows button');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const n = cards.length;
  let order = cards.map((_, i) => i), moving = null;    // top of the pile first
  const apply = () => order.forEach((i, d) => cards[i].style.setProperty('--d', d));
  const mark = () => {
    cards.forEach((c, i) => { c.inert = i !== order[0]; });
    shots.forEach((s, i) => s.classList.toggle('on', i === order[0]));
  };
  const shuffle = step => {
    moving?.finish();
    const top = order[0], coming = (top + step + n) % n, card = cards[top];
    const from = getComputedStyle(card).transform;
    // The hidden cards only show identical edges, so the wanted story can be slipped
    // directly under the top one without anything visibly moving.
    order = [top, coming, ...order.filter(i => i !== top && i !== coming)];
    cards.forEach((c, i) => { if (i !== top) c.style.transition = 'none'; });
    apply();
    cards.forEach(c => getComputedStyle(c).transform);
    cards.forEach(c => { c.style.transition = ''; });
    order = [...order.slice(1), top];
    card.style.transition = 'none';
    apply();
    mark();
    if (still.matches) { card.style.transition = ''; return; }
    const to = getComputedStyle(card).transform, toZ = getComputedStyle(card).zIndex;
    const out = 'translate(64%, -5%) rotate(7deg) scale(.95)';
    moving = card.animate([
      { transform: from, zIndex: 9, offset: 0 },     // above every other card on the way out
      { transform: out, zIndex: 9, offset: .48 },
      { transform: out, zIndex: toZ, offset: .5 },
      { transform: to, zIndex: toZ, offset: 1 },
    ], { duration: 750, easing: 'ease-in-out' });
    moving.onfinish = () => { card.style.transition = ''; moving = null; };
  };
  prev.addEventListener('click', () => shuffle(-1));
  next.addEventListener('click', () => shuffle(1));
  mark();
}

// text links: wrap the words, so the hover underline runs under them only (not the
// arrow or plus next to them). Two spans: the outer one can be a flex item, the inner
// one stays inline, so the line also runs through words that wrap.
document.querySelectorAll('.nav-links a, .nav-list > button, .cols a, .contact a, .legal a, .more, .posts h3').forEach(link => {
  [...link.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()).forEach(n => {
    const [, before, words, after] = n.textContent.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const outer = document.createElement('span'), line = document.createElement('span');
    line.className = 'underline'; line.textContent = words; outer.append(line);
    n.replaceWith(before, outer, after);
  });
});

// white to black after the faq: starts as the faq begins to leave, follows the scroll
// both ways. The text turns white halfway, so it can be read the whole time.
if (window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true }); // a phone's address bar is not a resize
  const dusk = document.querySelector('.dusk'), faq = dusk.querySelector('.faq');
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    gsap.fromTo(dusk, { '--dusk': 0 }, {
      '--dusk': 1, ease: 'sine.inOut',
      scrollTrigger: { trigger: faq, start: 'bottom 85%', end: 'bottom 30%', scrub: .6 },
      onUpdate() { dusk.classList.toggle('dark', this.progress() >= .5); },
    });
    return () => dusk.classList.remove('dark');
  });
  // opening a question, or anything else that changes the page height, moves the start
  let queued;
  new ResizeObserver(() => { clearTimeout(queued); queued = setTimeout(() => ScrollTrigger.refresh(), 200); }).observe(document.querySelector('main'));
}

// the Freigeist line elements (shared-lines.js, unchanged): they draw themselves in just
// ahead of the bottom of the screen and undraw scrolling back up, on one scrubbed timeline
// as long as the page. Rebuilt only when the screen or the page changes size.
if (window.gsap && window.ScrollTrigger && window.v2BuildLines) {
  const svg = document.querySelector('.lines');
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    let tl, seen = [0, 0, 0];
    const build = () => {
      const W = svg.clientWidth, vh = svg.clientHeight, total = ScrollTrigger.maxScroll(window);
      // a phone's address bar changes the height a little: not a reason to redraw
      if (W === seen[0] && Math.abs(vh - seen[1]) < 150 && Math.abs(total - seen[2]) < 150) return;
      seen = [W, vh, total];
      if (tl) { tl.scrollTrigger.kill(); tl.kill(); }
      tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { start: 0, end: total, scrub: 0.2 } });
      window.v2BuildLines(tl, { W, vh, u: 1, small: matchMedia('(max-width: 767px)').matches, total, startScroll: 0, endScroll: total, svg });
    };
    build();
    ScrollTrigger.addEventListener('refresh', build);
    return () => { ScrollTrigger.removeEventListener('refresh', build); svg.textContent = ''; };
  });
}

// the statement under the hero: each word brightens from half to full as you scroll, and
// dims again on the way back up. Without motion it is simply at full strength.
if (window.gsap && window.ScrollTrigger) {
  const statement = document.querySelector('.who .statement');
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const plain = statement.textContent;
    statement.textContent = '';
    const words = plain.trim().split(/\s+/).map((word, i) => {
      const span = document.createElement('span');
      span.textContent = word;
      statement.append(i ? ' ' : '', span);
      return span;
    });
    gsap.fromTo(words, { opacity: .5 }, {
      opacity: 1, ease: 'none', stagger: .5, duration: 1,
      scrollTrigger: { trigger: statement, start: 'top 85%', end: 'bottom 45%', scrub: .3 },
    });
    return () => { statement.textContent = plain; };
  });
}

// the two figures count up from zero the first time they come into view. Without motion
// they just read their final number.
if (window.gsap && window.ScrollTrigger) {
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const figures = [...document.querySelectorAll('.who .stats dt')].map(el => {
      const [, number, after] = el.textContent.match(/^(\d+)(.*)$/);
      el.textContent = '0' + after;
      return { el, end: Number(number), after, full: number + after };
    });
    const count = { p: 0 };
    gsap.to(count, {
      p: 1, duration: 2, ease: 'power2.out',
      scrollTrigger: { trigger: '.who .stats dl', start: 'top 85%', once: true },
      onUpdate() { figures.forEach(f => { f.el.textContent = Math.round(f.end * count.p) + f.after; }); },
    });
    return () => figures.forEach(f => { f.el.textContent = f.full; });
  });
}

// hero entrance, ported from the Freigeist about page (FreigeistSite v2/about/about.js): each
// piece rises out of its own mask (0.9s, power4.out, 0.2s apart) when the page loads; once
// scrolled, each slides up out of its mask (power2.in, over 15% of a screen) as its top nears
// 12% from the top, and comes back scrolling up. Here the pieces are lines and buttons.
{
  const root = document.documentElement, show = () => root.classList.remove('rise-wait');
  if (!window.gsap || !window.ScrollTrigger || !window.SplitText) show();
  else {
    gsap.registerPlugin(SplitText);
    gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
      const buttons = [...document.querySelectorAll('.hero .rise-in')];
      let split, intro, exits = [], played = 0, live = true;
      // a mask only cuts while its piece is moving: at rest the hover grow and outlines stay whole
      const clip = el => { el.parentNode.style.overflow = Math.abs(gsap.getProperty(el, 'yPercent')) < .5 ? 'visible' : 'clip'; };
      const build = lines => {
        played = intro ? intro.progress() : played;
        intro?.kill();
        exits.forEach(t => { t.scrollTrigger.kill(); t.kill(); });
        const parts = [...lines, ...buttons];
        gsap.set(parts, { yPercent: 0 });
        const tops = parts.map(p => p.parentNode.getBoundingClientRect().top + scrollY);
        gsap.set(parts, { yPercent: 130 });
        parts.forEach(clip);
        show();
        intro = gsap.timeline({ onUpdate() { if (scrollY > .05 * innerHeight) this.progress(1); parts.forEach(clip); }, onComplete: () => { played = 1; leave(); } })
          .to(parts, { yPercent: 0, duration: .9, ease: 'power4.out', stagger: .2 }, 0);
        // the way out takes over once the way in is over
        function leave() {
          exits = parts.map((p, i) => {
            const at = () => Math.max(.1 * innerHeight, tops[i] - .12 * innerHeight);
            return gsap.fromTo(p, { yPercent: 0 }, { yPercent: -130, ease: 'power2.in', immediateRender: false, onUpdate: () => clip(p),
              scrollTrigger: { start: at, end: () => at() + .15 * innerHeight, scrub: true } });
          });
        }
        if (played === 1 || scrollY > .05 * innerHeight) intro.progress(1);
        else intro.progress(played);
      };
      const start = () => {
        if (!live || split) return;
        split = SplitText.create('.hero h1, .hero-row p', { type: 'lines', mask: 'lines', autoSplit: true, linesClass: 'rise-line', onSplit: self => build(self.lines) });
      };
      // wait for the fonts, so the lines break where they finally will
      document.fonts.ready.then(start);
      setTimeout(start, 1500);
      return () => {
        live = false; intro?.kill(); exits.forEach(t => { t.scrollTrigger.kill(); t.kill(); }); split?.revert(); split = null;
        gsap.set(buttons, { clearProps: 'transform' }); buttons.forEach(b => { b.parentNode.style.overflow = ''; }); show();
      };
    });
  }
}
