import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const css = read('../dist/design-system.css');
const app = read('../dist/app.js');
const settlement = read('../dist/settlement.js');

test('B: listing card leads with photo, price on photo, deposit badge/meta', () => {
  assert.match(css, /\.listing-price\{position:absolute/);
  assert.match(css, /\.listing-badge\{background:var\(--ws-accent\)/);
  assert.match(app, /listing-meta/);
  assert.match(app, /item\.deposit === 0 \|\| item\.noDeposit/);
  assert.match(css, /\.home-quick-chips\{flex-wrap:nowrap;overflow-x:auto/);
  assert.match(app, /aria-pressed="\$\{noDeposit\}"/);
});

test('B: property detail price block and sticky booking CTA', () => {
  assert.match(app, /property-detail/);
  assert.match(app, /property-price/);
  assert.match(app, /property-cta/);
  assert.match(app, /id="booking-request"/);
  assert.match(css, /\.property-cta\{position:sticky/);
});

test('E: settlement numbered steps with done/current and progress', () => {
  assert.match(settlement, /checklist-steps/);
  assert.match(settlement, /aria-current="step"/);
  assert.match(settlement, /checklist-percent/);
  assert.match(settlement, /checklist-stage-count/);
  assert.match(css, /\.checklist-step-dot/);
});

test('tokens kept: 12px radius, 44px tap, cache bumped', () => {
  assert.match(css, /--radius:12px/);
  assert.match(css, /--tap:44px/);
  assert.match(read('../dist/index.html'), /design-system\.css\?v=7/);
  assert.match(read('../dist/service-worker.js'), /stayinko-v68/);
});
