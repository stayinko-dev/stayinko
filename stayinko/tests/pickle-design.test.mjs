import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const css = readFileSync(new URL('../dist/design-system.css', import.meta.url), 'utf8');
const pickle = css.slice(css.indexOf('Pickle reference design'));

test('pickle tokens', () => {
  for (const token of ['#FBF8F3','#C2410C','#1E1B18','#2F5D50','#F4EFE6','#FDEBDD'])
    assert.ok(pickle.includes(token), token);
  assert.match(pickle, /width:min\(100% - 32px,1120px\)/);
  assert.match(pickle, /\.home-hero\{[^}]*height:360px[^}]*border-radius:26px/);
  assert.match(pickle, /\.listing-badge\{[^}]*background:#2F5D50/);
  assert.match(pickle, /aspect-ratio:1\.45\/1/);
  assert.match(pickle, /\.button\{[^}]*border-radius:999px/);
  assert.match(pickle, /\.primary-nav a\[aria-current\]\{background:#1E1B18/);
});

test('shells use design v23 and sw v87', () => {
  const dist = new URL('../dist/', import.meta.url);
  const htmls = readdirSync(dist, { recursive: true }).filter(f => String(f).endsWith('.html'));
  assert.ok(htmls.length >= 20);
  for (const f of htmls) {
    const t = readFileSync(new URL(f, dist), 'utf8');
    assert.ok(t.includes('design-system.css?v=23'), String(f));
  }
  const sw = readFileSync(new URL('../dist/service-worker.js', import.meta.url), 'utf8');
  assert.ok(sw.includes('stayinko-v87'));
});
