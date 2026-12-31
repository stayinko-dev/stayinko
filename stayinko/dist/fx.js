// Flashy redesign effects: reveal-on-scroll, count-up, spotlight tracking.
// Aceternity/Magic UI recreation in vanilla JS. Respects reduced motion.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
function countUp(el) {
  const target = Number(el.dataset.count) || 0;
  if (reduced || !target) { el.textContent = target; return; }
  const start = performance.now(), dur = 1100;
  const tick = now => {
    const p = Math.min(1, (now - start) / dur);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting) {
    e.target.classList.add('fx-in');
    e.target.querySelectorAll?.('[data-count]').forEach(countUp);
    if (e.target.matches?.('[data-count]')) countUp(e.target);
    io.unobserve(e.target);
  }
}, { threshold: .12 }) : null;
function scan(root = document) {
  root.querySelectorAll('.fx-reveal:not(.fx-in),[data-count]').forEach(el => {
    if (io && !reduced) io.observe(el);
    else { el.classList.add('fx-in'); if (el.dataset.count) countUp(el); }
  });
  root.querySelectorAll('.hero-stats').forEach(el => io && !reduced ? io.observe(el) : el.querySelectorAll('[data-count]').forEach(countUp));
}
scan();
new MutationObserver(() => scan()).observe(document.body, { childList: true, subtree: true });
if (matchMedia('(hover:hover) and (pointer:fine)').matches) {
  addEventListener('pointermove', e => {
    const card = e.target.closest?.('.card,.post-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty('--fx-x', ((e.clientX - r.left) / r.width * 100) + '%');
    card.style.setProperty('--fx-y', ((e.clientY - r.top) / r.height * 100) + '%');
  }, { passive: true });
}

// Stagger text: hero title words rise one by one (Seijaku order).
function staggerTitles(root = document) {
  root.querySelectorAll('.board-home-title:not([data-staggered])').forEach(el => {
    el.dataset.staggered = '1';
    if (reduced) return;
    // Keep .hero-title-line blocks intact so the hero title stays two lines
    // ("Find a stay." / "Get settled in Korea.") in every language.
    const lines = el.querySelectorAll(':scope > .hero-title-line');
    const targets = lines.length ? [...lines] : [el];
    let i = 0;
    targets.forEach(target => {
      const words = target.textContent.trim().split(/\s+/).filter(Boolean);
      target.textContent = '';
      words.forEach(word => {
        const mask = document.createElement('span'); mask.className = 'fx-word-mask';
        const inner = document.createElement('span'); inner.className = 'fx-word';
        inner.style.transitionDelay = (i++ * 90) + 'ms';
        inner.textContent = word;
        mask.append(inner); target.append(mask, document.createTextNode(' '));
      });
    });
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('fx-words-in')));
  });
}
staggerTitles();
new MutationObserver(() => staggerTitles()).observe(document.body, { childList: true, subtree: true });

// Ripple: only on real buttons.
if (!reduced) addEventListener('pointerdown', e => {
  const btn = e.target.closest?.('.button');
  if (!btn) return;
  const r = btn.getBoundingClientRect();
  const ripple = document.createElement('span');
  ripple.className = 'fx-ripple';
  const size = Math.max(r.width, r.height);
  ripple.style.width = ripple.style.height = size + 'px';
  ripple.style.left = (e.clientX - r.left - size / 2) + 'px';
  ripple.style.top = (e.clientY - r.top - size / 2) + 'px';
  btn.append(ripple);
  setTimeout(() => ripple.remove(), 650);
}, { passive: true });
