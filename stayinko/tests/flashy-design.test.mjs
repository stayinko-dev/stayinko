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
