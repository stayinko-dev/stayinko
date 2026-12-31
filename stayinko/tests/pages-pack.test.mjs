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
  assert.match(help, /design-system\.css\?v=35/);
  assert.match(help, /brand-wordmark/);
  assert.match(index, /sk-redesign/);
  assert.match(index, /brand-wordmark/);
  assert.doesNotMatch(index, /home-intro-panel/);
  assert.match(index, /design-system\.css\?v=35/);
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

test('every shell carries the same redesign shell and asset versions (v35)', () => {
  const shells = ['index.html','help/index.html','community/index.html','my/index.html','alerts/index.html','arrival-guide/index.html','direct-messages/index.html','discover/index.html','host/index.html','host/properties/new/index.html','install/index.html','invite/index.html','login/index.html','messages/index.html','operator/index.html','operator/login/index.html','privacy/index.html','profile/index.html','property/index.html','room/index.html','signup/index.html','terms/index.html'];
  for (const shell of shells) {
    const html = read('../dist/' + shell);
    assert.match(html, /<body[^>]*class="[^"]*main-layout[^"]*sk-redesign/, shell);
    assert.match(html, /<header class="site-header">/, shell);
    assert.match(html, /style\.css\?v=65/, shell);
    assert.match(html, /design-system\.css\?v=35/, shell);
    assert.match(html, /app\.js\?v=82/, shell);
    assert.doesNotMatch(html, /data-nav="(memory|room|settings)"/, shell);
  }
  const sw = read('../dist/service-worker.js');
  const css = read('../dist/design-system.css');
  const app = read('../dist/app.js');
  assert.match(sw, /stayinko-v99/);
  assert.match(sw, /design-system\.css\?v=35/);
  // v33 pack/handoff checklist
  assert.match(css, /v33 — redesign pack/);
  assert.match(css, /\.home-intro-panel,\.discovery-rail\{display:none/);
  assert.match(css, /\.seg-toggle button\.is-active\{background:#FFFFFF/);
  assert.match(css, /label:has\(input\[type="checkbox"\]\)\{border:1px solid/);
  assert.match(css, /mark,\.fx-highlight\{background:transparent/);
  assert.match(css, /margin:-22px 12px 0/);
  assert.match(app, /redesign-hero-seoul\.svg\?v=34/);
  // v34 home fixes
  assert.match(css, /v34 — home fixes/);
  assert.match(css, /\.hero-title-line\{display:block\}/);
  assert.match(app, /hero-title-line.*Find a stay\./);
  assert.match(app, /hero-title-line.*Get settled in Korea\./);
  assert.doesNotMatch(app, /search-chips/);
  assert.doesNotMatch(app, /chipQuery/);
  assert.match(app, /recommended-caption/);
  assert.match(app, /evidence-checked stays/);
  assert.match(app, /sampleStays/);
  assert.match(app, /listing-verified/);
  assert.match(app, /listing-favorite/);
  assert.match(app, /settlement-banner-photo/);
  assert.match(app, /Explore arrival package/);
  assert.match(app, /\/help\/#settlement-package/);
  // Language picker: English default, ja/zh/ko selectable, English fallback
  const lang = read('../dist/language.js');
  assert.match(lang, /supportedLanguages = \['en','ja','zh','ko'\]/);
  assert.match(lang, /new Option\('日本語','ja'\)/);
  assert.match(lang, /new Option\('中文','zh'\)/);
  assert.match(lang, /const japanese =/);
  assert.match(lang, /const chinese =/);
  assert.match(app, /languageNames/);
});

test('home guidebook has no QR code, cards link to help', () => {
  const app = read('../dist/app.js');
  assert.ok(!app.includes('qr-guide-qr'));
  assert.ok(!app.includes('Scan the QR'));
  for (const card of ['Getting there','Door access','Wi-Fi','Contact us']) assert.ok(app.includes(card), card);
});

test('language is a circular header button with direct EN/JA/ZH/KO choice, no cycling', () => {
  const app = read('../dist/app.js');
  const lang = read('../dist/language.js');
  assert.ok(lang.includes('lang-circle'));
  assert.ok(lang.includes("codes = {en:'EN',ja:'JA',zh:'ZH',ko:'KO'}"));
  assert.ok(!app.includes("order[(order.indexOf(language)+1)"));
  assert.ok(!lang.includes("menu.append(label)"));
});
