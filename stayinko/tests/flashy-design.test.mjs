import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const css = readFileSync(new URL('../dist/design-system.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
test('wabi-sabi design: big photos, one accent, no decoration', () => {
  for (const token of ['--ws-accent','home-hero-img','fx-bento','listing-media','prefers-reduced-motion'])
    assert.ok(css.includes(token), token);
  assert.ok(!css.includes('fx-aurora') && !css.includes('fx-marquee'));
  for (const token of ['home-korea-explore.webp','city-seoul.jpg','city-busan.jpg','community-life-explore.webp','fx-page-hero'])
    assert.ok(app.includes(token), token);
  assert.ok(!app.includes('hero-badges') && !app.includes('fx-marquee'));
  assert.ok(existsSync(new URL('../dist/fx.js', import.meta.url)));
});

test('7 UI criteria tokens: type/spacing/radius/contrast/affordance', () => {
  for (const token of ['--grid:16px','--radius:12px','--text-1:13px','--text-5:28px',
    '--space-1:8px','--tap:44px','--ws-muted:#6b6257','text-underline-offset'])
    assert.ok(css.includes(token), token);
  const sizes=[...css.matchAll(/font-size:([^;}]*)/g)].map(m=>m[1]);
  assert.ok(sizes.every(v=>v.startsWith('var(--text-')), sizes.join(','));
});

test('QR guidebook + selected motion effects', () => {
  for (const token of ['qr-guide','fx-highlight','fx-accordion','fx-ripple','fx-word-mask','Pretendard'])
    assert.ok(css.includes(token), token);
  for (const bad of ['glitch','scramble','particle','cursor-trail']) assert.ok(!css.includes(bad), bad);
});
