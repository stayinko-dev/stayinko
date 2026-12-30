import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const app = read('../dist/app.js');
const css = read('../dist/design-system.css');
const lang = read('../dist/language.js');

test('sticky toolbar with sort dropdown and filter drawer', () => {
  for (const token of ['sticky-toolbar', 'data-sort-dropdown', 'filter-dialog', 'data-open-dialog']) assert.ok(app.includes(token), token);
  assert.ok(css.includes('.sticky-toolbar{position:sticky'));
  assert.ok(css.includes('dialog.ui-drawer'));
});

test('carousel scroll snap for recommended and recent stays', () => {
  assert.ok(app.includes('listingCards(found.slice(0, 12), true)'));
  assert.ok(app.includes('listing-carousel'));
  assert.ok(css.includes('scroll-snap-type:x mandatory'));
  assert.ok(css.includes('scroll-snap-align:start'));
});

test('compare drawer, photo lightbox, desktop split detail', () => {
  for (const token of ['compare-dialog', 'data-lightbox', 'property-split', 'property-booking']) assert.ok(app.includes(token), token);
  assert.ok(css.includes('@media(min-width:1024px)'));
  assert.ok(css.includes('dialog.lightbox'));
});

test('toast wired to compare, favorite and copy; weak glass only', () => {
  for (const token of ['Added to comparison.', 'Saved to favorites.', "stayinkoToast?.(t('Link copied.'))", 'stayinko-toast']) assert.ok(app.includes(token), token);
  assert.ok(css.includes('backdrop-filter:blur(12px)'));
  assert.ok(!css.includes('.parallax'));
  assert.ok(css.includes('prefers-reduced-motion'));
});

test('korean translations and cache versions bumped', () => {
  for (const ko of ['필터', '비교 보기', '비교에 담았어요.', '사진 크게 보기']) assert.ok(lang.includes(ko), ko);
  assert.ok(read('../dist/index.html').includes('app.js?v=59'));
  assert.ok(read('../dist/index.html').includes('design-system.css?v=10'));
  assert.ok(read('../dist/service-worker.js').includes('stayinko-v71'));
});
