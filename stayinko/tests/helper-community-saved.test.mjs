import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('dist/app.js'), trade = read('dist/trade-flow.js'),
  lang = read('dist/language.js'), css = read('dist/design-system.css');

test('helper profile detail with review summary and request link', () => {
  assert.match(trade, /helperReviewSummary/);
  assert.match(trade, /from\('reviews'\)/);
  assert.match(trade, /data-helper-detail/);
  assert.match(trade, /View helper profile/);
  assert.match(trade, /data-request-helper/);
  assert.match(css, /\.helper-detail/);
});
test('community search keyword + category + result count', () => {
  assert.match(app, /community-search/);
  assert.match(app, /name="cat"/);
  assert.match(app, /data-community-result-count/);
  assert.match(app, /Search results/);
});
test('saved searches local save/load/delete + new count with sample label', () => {
  assert.match(app, /stayinko-saved-searches/);
  assert.match(app, /data-save-search/);
  assert.match(app, /data-delete-saved-search/);
  assert.match(app, /savedSearchMatches/);
  assert.match(app, /New stays since saved/);
  assert.match(app, /\[Sample\]/);
});
test('korean translations and cache bump', () => {
  for (const k of ['헬퍼 프로필 보기','검색 결과','저장한 검색','이 검색 저장'])
    assert.ok(lang.includes(k), k);
  assert.match(read('dist/index.html'), /app\.js\?v=71/);
  assert.match(read('dist/service-worker.js'), /stayinko-v72/);
});
