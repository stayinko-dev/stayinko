import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const app = read('../dist/app.js');
const lang = read('../dist/language.js');
const css = read('../dist/design-system.css');

test('duplicate quick-filter chips removed; search card filters remain', () => {
  assert.ok(!app.includes('search-chips'));
  assert.ok(!app.includes('chipQuery'));
  assert.ok(app.includes('name="maxPrice"'));
  assert.ok(app.includes('name="stayType"'));
  assert.ok(app.includes('name="noDeposit"'));
  assert.ok(app.includes("'keyword','city','maxPrice','stayType','university','noDeposit','view'"));
  assert.ok(css.includes('.renewal-home>.renewal-filters.search-card input'));
  assert.ok(css.includes('width:100%;min-width:0;max-width:100%'));
});

test('invalid home filter params do not empty the list', () => {
  assert.ok(app.includes('maxPriceValue > 0 ? maxPriceValue : null'));
  assert.ok(app.includes("['short','long'].includes(params.get('stayType'))"));
});

test('empty state offers clear filters only when filtered', () => {
  assert.ok(app.includes("hasFilters ? `<div class=\"empty-actions\">"));
  assert.ok(app.includes("t('Clear filters')"));
});

test('map pins expose pressed state and exact coords skip approximate note', () => {
  assert.ok(app.includes('aria-pressed="false"'));
  assert.ok(app.includes("pin.setAttribute('aria-pressed', String(pin === mapPin))"));
  assert.ok(app.includes('listingCoords(item,index).approximate ?'));
});

test('home Korean strings and city names are translated', () => {
  for (const s of ['"Seoul":"서울"','"Busan":"부산"','"Coastal stays":"바다 근처 숙소"',
    '"Stays near universities":"대학교 근처 숙소"'])
    assert.ok(lang.includes(s), s);
  assert.ok(app.includes('cities.map(city => [city, t(city)])'));
});

test('compare remove meets tap target; cache versions bumped', () => {
  assert.ok(css.includes('.compare-remove{min-height:var(--tap);min-width:var(--tap)'));
  assert.ok(read('../dist/index.html').includes('app.js?v=71'));
  assert.ok(read('../dist/index.html').includes('design-system.css?v=20'));
  assert.ok(read('../dist/service-worker.js').includes('stayinko-v83'));
});
