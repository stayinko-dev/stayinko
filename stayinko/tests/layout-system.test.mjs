import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const app = read('../dist/app.js');
const css = read('../dist/design-system.css');

test('photo patterns mapped to home sections', () => {
  assert.ok(app.includes('fx-bento layout-span-left'));
  assert.ok(app.includes("listingCards(items,false,'recent')"));
  assert.ok(app.includes('home-block recommended-block'));
  assert.ok(css.includes('.fx-bento.layout-span-left .fx-tile:first-child'));
  assert.ok(css.includes('grid-row:1/4'));
  assert.ok(css.includes('.grid.listing-recent'));
  assert.ok(css.includes('grid-template-columns:112px minmax(0,1fr)'));
  assert.ok(css.includes('.qr-guide-grid{grid-template-columns:repeat(2,minmax(0,1fr))'));
});

test('alignment tokens unify gaps, heights, media ratio', () => {
  for (const token of ['--layout-gap:16px','--section-gap:32px','--card-media-ratio:4/3',
    'align-items:stretch','height:100%','-webkit-line-clamp:2'])
    assert.ok(css.includes(token), token);
  assert.ok(css.includes('.fx-bento.layout-span-left .fx-tile:nth-child(3){transform:none}'));
  assert.ok(css.includes('.bottom-toolbar'));
});

test('cache versions bumped', () => {
  assert.ok(read('../dist/index.html').includes('app.js?v=65'));
  assert.ok(read('../dist/index.html').includes('design-system.css?v=16'));
  assert.ok(read('../dist/service-worker.js').includes('stayinko-v77'));
});
