// The contact form (2026-11-30): the calls to action and "book a discovery call" links open it instead of the
// visitor's email app. No form service is set up (and no keys live in the site), so "send." writes the email for
// the visitor: it opens their email app with the message filled in, to sema@freigeist.agency. Without this
// script the links stay plain email links.
//
// Look: the menu's (black panel, white words, Sunbeam accents, Arial lowercase); the heading rises in line by
// line with the "our. scope." mask (yPercent 105 -> 0, 0.9 s power4.out, 0.2 s apart). A <dialog>: Escape
// closes it, focus stays inside, and goes back to the link that opened it.
(() => {
  'use strict';
  const TO = 'sema@freigeist.agency';
  const TRIGGERS = '.ws-click, .cta-video, .cta-click, .ab-pt-call, .sv-call, .sc-click, [data-contact]';
  const CALL = '.ab-pt-call, .sv-call';                     // these say "discovery call"; the others "get started"
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!document.querySelector(TRIGGERS) || !window.HTMLDialogElement) return;

  const dlg = document.createElement('dialog');
  dlg.className = 'contact';
  dlg.setAttribute('aria-labelledby', 'contact-title');
  dlg.innerHTML = `
    <div class="ct-panel">
      <h2 class="ct-title" id="contact-title"><span class="ct-mask"><span class="ct-in ct-l1">book a</span></span><span class="ct-mask"><span class="ct-in ct-l2">discovery call.</span></span></h2>
      <p class="ct-lead">tell us a little about you and what you are building. we answer within one working day.</p>
      <form class="ct-form" novalidate>
        <label class="ct-field"><span class="ct-label">name</span><input name="name" autocomplete="name" required></label>
        <label class="ct-field"><span class="ct-label">email</span><input name="email" type="email" autocomplete="email" required></label>
        <label class="ct-field"><span class="ct-label">company <i>(optional)</i></span><input name="company" autocomplete="organization"></label>
        <fieldset class="ct-field ct-topics"><legend class="ct-label">what is it about</legend>
          <label><input type="checkbox" name="topic" value="thamani. (value)"><span>thamani. (value)</span></label>
          <label><input type="checkbox" name="topic" value="mwelekeo. (direction)"><span>mwelekeo. (direction)</span></label>
          <label><input type="checkbox" name="topic" value="uhai. (life)"><span>uhai. (life)</span></label>
          <label><input type="checkbox" name="topic" value="uongozi. (leadership)"><span>uongozi. (leadership)</span></label>
          <label><input type="checkbox" name="topic" value="not sure yet"><span>not sure yet.</span></label>
        </fieldset>
        <label class="ct-field ct-wide"><span class="ct-label">message</span><textarea name="message" rows="4" required></textarea></label>
        <p class="ct-error" role="alert" aria-live="assertive"></p>
        <button class="ct-send" type="submit">send.</button>
      </form>
      <div class="ct-done" hidden>
        <p class="ct-done-big">thank you.</p>
        <p class="ct-lead">your email app has opened with your message in it: just press send there. nothing opened? write to <a href="mailto:${TO}">${TO}</a>.</p>
      </div>
      <button class="ct-exit" type="button">exit.</button>
    </div>`;
  document.body.appendChild(dlg);

  const form = dlg.querySelector('.ct-form'), done = dlg.querySelector('.ct-done'), err = dlg.querySelector('.ct-error');
  const l1 = dlg.querySelector('.ct-l1'), l2 = dlg.querySelector('.ct-l2');
  let opener = null, kind = 'call';

  function open(from) {
    opener = from;
    kind = from && from.matches(CALL) ? 'call' : 'start';
    l1.textContent = kind === 'call' ? 'book a' : "let's";
    l2.textContent = kind === 'call' ? 'discovery call.' : 'get started.';
    form.hidden = false; done.hidden = true; err.textContent = '';
    const lenis = window.WFM && window.WFM.lenis;
    if (lenis) lenis.stop();
    document.documentElement.classList.add('contact-open');
    // FRED (the ghost cursor, ../fred.js) hides the pointer and draws himself on the page: the form opens in
    // the top layer, above him, so he comes inside it while it is open (2026-11-30: no cursor showed)
    const fred = document.querySelector('.fred'); if (fred && fred.parentNode !== dlg) dlg.appendChild(fred);
    if (dlg.open) { clearTimeout(closing); closing = 0; } else dlg.showModal();      // (reopened while sliding shut)
    dlg.classList.remove('is-closing');
    void dlg.offsetWidth;                                     // (start from the closed spot, then slide)
    dlg.classList.add('is-open');
    if (window.gsap && !reduced) {
      gsap.fromTo([l1, l2], { yPercent: 105 }, { yPercent: 0, duration: 0.9, ease: 'power4.out', stagger: 0.2, delay: 0.15 });
      gsap.fromTo(dlg.querySelectorAll('.ct-lead, .ct-field, .ct-send'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out', stagger: 0.05, delay: 0.35, clearProps: 'transform' });
    }
    setTimeout(() => { const f = form.querySelector('input'); if (f) f.focus({ preventScroll: true }); }, reduced ? 0 : 450);
  }
  // the page gets its scroll and focus back right when the panel is gone (not on the dialog's own "close"
  // event, which can come late); safe to run twice
  function cleanup() {
    if (!document.documentElement.classList.contains('contact-open')) return;
    dlg.classList.remove('is-open', 'is-closing');
    document.documentElement.classList.remove('contact-open');
    const fred = dlg.querySelector('.fred'); if (fred) document.body.appendChild(fred);
    const lenis = window.WFM && window.WFM.lenis;
    if (lenis) lenis.start();
    if (opener && opener.focus) opener.focus({ preventScroll: true });
  }
  let closing = 0;
  function close() {
    if (!dlg.open || closing) return;
    const end = () => { closing = 0; if (dlg.open) dlg.close(); cleanup(); };
    dlg.classList.add('is-closing');
    if (reduced) end(); else closing = setTimeout(end, 900);          // (the slide: v2.css --menu-time)
  }
  dlg.addEventListener('close', cleanup);
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });          // Escape: close with the slide
  dlg.querySelector('.ct-exit').addEventListener('click', close);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });         // a click outside the panel

  // the links open the form (a click with ctrl / cmd still opens the email, as a link does)
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest(TRIGGERS);
    if (!a || dlg.contains(a) || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    open(a);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const d = new FormData(form);
    const name = String(d.get('name') || '').trim(), email = String(d.get('email') || '').trim();
    const company = String(d.get('company') || '').trim(), message = String(d.get('message') || '').trim();
    const topics = d.getAll('topic');
    const missing = [!name && 'your name', !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) && 'a valid email', !message && 'a message'].filter(Boolean);
    form.querySelectorAll('[required]').forEach((f) => f.setAttribute('aria-invalid', String(
      (f.name === 'name' && !name) || (f.name === 'email' && missing.includes('a valid email')) || (f.name === 'message' && !message))));
    if (missing.length) {
      err.textContent = 'please add ' + missing.join(', ').replace(/, ([^,]*)$/, ' and $1') + '.';
      const bad = form.querySelector('[aria-invalid="true"]'); if (bad) bad.focus();
      return;
    }
    err.textContent = '';
    const subject = (kind === 'call' ? 'discovery call' : 'getting started') + ': ' + name + (company ? ' (' + company + ')' : '');
    const body = [message, '', '—', 'name: ' + name, 'email: ' + email, company && 'company: ' + company,
      topics.length && 'about: ' + topics.join(', '), 'page: ' + location.href].filter(Boolean).join('\n');
    location.href = 'mailto:' + TO + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    form.hidden = true; done.hidden = false;
    dlg.querySelector('.ct-exit').focus({ preventScroll: true });
  });
})();
