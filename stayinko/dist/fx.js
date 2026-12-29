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
