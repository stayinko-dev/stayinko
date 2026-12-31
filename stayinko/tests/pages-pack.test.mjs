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
  assert.match(help, /design-system\.css\?v=28/);
  assert.match(help, /brand-wordmark/);
  assert.match(index, /sk-redesign/);
  assert.match(index, /brand-wordmark/);
  assert.doesNotMatch(index, /home-intro-panel/);
  assert.match(index, /design-system\.css\?v=28/);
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
  // Onboarding card sits at the bottom of home, hero first.
  assert.ok(app.indexOf('class="home-hero"') < app.indexOf('data-onboarding'), 'hero before onboarding');
  assert.ok(app.indexOf('qr-guide') < app.indexOf('data-onboarding'), 'onboarding below QR guide');
  assert.equal((app.match(/data-onboarding/g) || []).length >= 1, true);
  assert.match(css, /v27 — onboarding/);
  // Settlement checklist sits at the bottom of Help, services first.
  assert.ok(app.indexOf('settlement-package') < app.indexOf('data-settlement-checklist'), 'package before checklist');
  assert.ok(app.indexOf('Verified helpers') < app.indexOf('data-settlement-checklist'), 'helpers before checklist');
  assert.doesNotMatch(app, /bottom-toolbar/);
  // v28: logo stays top; nav (incl. Home) + actions in bottom-fixed bar.
  assert.match(app, /bottom-header-bar/);
  assert.match(app, /data-nav="home"/);
  assert.match(css, /v28 — bottom-fixed header/);
  assert.match(css, /\.bottom-header-bar\{position:fixed/);
  for (const name of ['redesign-hero-seoul','redesign-room-seoul','redesign-help-street']) {
    assert.ok(existsSync(new URL(`../dist/assets/${name}.svg`, import.meta.url)), name);
  }
});
