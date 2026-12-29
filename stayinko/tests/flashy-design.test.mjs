import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
const css = readFileSync(new URL('../dist/design-system.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
test('flashy redesign: aurora hero, marquee, bento, images', () => {
  for (const token of ['fx-aurora','fx-marquee','fx-bento','home-hero-img','listing-price','prefers-reduced-motion'])
    assert.ok(css.includes(token), token);
  for (const token of ['home-korea-explore.webp','city-seoul.jpg','city-busan.jpg','community-life-explore.webp','fx-page-hero','data-count'])
    assert.ok(app.includes(token), token);
  assert.ok(existsSync(new URL('../dist/fx.js', import.meta.url)));
  assert.ok(app.includes("import './fx.js'"));
});
