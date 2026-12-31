import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('live github.io is canonical and CORS-allowed, old origins kept', () => {
  const index = read('../dist/index.html');
  assert.ok(index.includes('rel="canonical" href="https://stayinko-dev.github.io/stayinko/"'));
  assert.ok(index.includes('og:url" content="https://stayinko-dev.github.io/stayinko/"'));
  assert.ok(!index.includes('stayinko.pages.dev'));
  assert.ok(read('../dist/sitemap.xml').includes('https://stayinko-dev.github.io/stayinko/help/'));
  assert.ok(read('../dist/robots.txt').includes('Sitemap: https://stayinko-dev.github.io/stayinko/sitemap.xml'));
  for (const fn of ['ai-ask', 'mcp']) {
    const src = read(`../supabase/functions/${fn}/index.ts`);
    assert.ok(src.includes('https://stayinko-dev.github.io'), fn);
    assert.ok(src.includes('https://stayinko.github.io'), fn);
    assert.ok(src.includes('http://localhost:4173'), fn);
  }
  const app = read('../dist/app.js');
  assert.ok(app.includes('href="https://stayinko-dev.github.io/stayinko/"'));
  assert.ok(app.includes('<span>stayinko-dev.github.io/stayinko</span>'));
});

test('compare up to 3 stays with table, stored locally', () => {
  const app = read('../dist/app.js');
  assert.ok(app.includes("read('stayinko-compare')"));
  assert.ok(app.includes('slice(0,3)'));
  assert.ok(app.includes('data-compare='));
  assert.ok(app.includes('compare-table'));
  for (const label of ['Monthly rent', 'Deposit', 'City', 'Stay length', 'No deposit']) {
    assert.ok(app.includes(`row('${label}'`), label);
  }
  assert.ok(app.includes('You can compare up to 3 stays.'));
});

test('recently viewed recorded on detail and shown on home', () => {
  const app = read('../dist/app.js');
  assert.ok(app.includes("save('stayinko-recent-stays'"));
  assert.ok(app.includes('recordRecentStay(item.id)'));
  assert.ok(app.includes('${recentSection()}'));
  assert.ok(app.includes("t('Recently viewed')"));
});

test('korean translations and cache versions bumped', () => {
  const lang = read('../dist/language.js');
  for (const ko of ['비교 담기', '숙소 비교', '최근 본 숙소', '월세']) assert.ok(lang.includes(ko), ko);
  assert.ok(read('../dist/index.html').includes('app.js?v=72'));
  assert.ok(read('../dist/index.html').includes('design-system.css?v=22'));
  assert.ok(read('../dist/service-worker.js').includes('stayinko-v85'));
});
