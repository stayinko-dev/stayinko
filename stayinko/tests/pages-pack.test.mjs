import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('pages pack fully applied on every shell', () => {
  const index = read('../dist/index.html');
  const css = read('../dist/design-system.css');
  const app = read('../dist/app.js');
  const help = read('../dist/help/index.html');
  assert.match(help, /sk-redesign/);
  assert.match(help, /design-system\.css\?v=26/);
  assert.match(help, /brand-wordmark/);
  assert.match(index, /sk-redesign/);
  assert.match(index, /brand-wordmark/);
  assert.doesNotMatch(index, /home-intro-panel/);
  assert.match(index, /design-system\.css\?v=26/);
  assert.match(css, /body\.sk-redesign header\.site-header/);
  assert.match(css, /\.home-filter-bar/);
  assert.match(css, /v25 — pages pack full apply/);
  assert.match(css, /--sk-accent:#c2410c/);
  assert.match(css, /\.seg-toggle a\.is-active/);
  assert.match(app, /hero-actions/);
  assert.match(app, /search-card/);
  assert.match(app, /seg-toggle/);
  assert.doesNotMatch(app, /home-quick-chips/);
  assert.doesNotMatch(app, /fx-highlight/);
  assert.match(app, /redesign-hero-seoul\.svg/);
  assert.match(app, /redesign-room-seoul\.svg/);
  assert.match(app, /redesign-help-street\.svg/);
  assert.match(app, /home-filter-bar/);
  assert.doesNotMatch(app, /bottom-toolbar/);
  for (const name of ['redesign-hero-seoul','redesign-room-seoul','redesign-help-street']) {
    assert.ok(existsSync(new URL(`../dist/assets/${name}.svg`, import.meta.url)), name);
  }
});
