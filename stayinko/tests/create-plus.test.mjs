import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../dist/style.css', import.meta.url), 'utf8');
const lang = readFileSync(new URL('../dist/language.js', import.meta.url), 'utf8');
const home = readFileSync(new URL('../dist/index.html', import.meta.url), 'utf8');
// 부분 스냅샷에는 service-worker.js가 없을 수 있다. 전체 체크아웃에서는 검사한다.
const swUrl = new URL('../dist/service-worker.js', import.meta.url);
const sw = existsSync(swUrl) ? readFileSync(swUrl, 'utf8') : null;

test('community FAB opens the five-category write sheet', () => {
  // 옛 하단 중앙 + 버튼 대신 커뮤니티 우하단 FAB가 글쓰기를 연다.
  assert.ok(app.includes('class="renewal-fab" data-open-composer'));
  assert.ok(!app.includes('nav.insertBefore(plus'));
  for (const href of [
    '/community/?cat=question&compose=question',
    '/community/?cat=info&compose=general',
    '/community/?cat=review&compose=review',
    '/community/?cat=help_request&compose=request',
    '/community/?cat=help_offer&compose=offer',
  ]) assert.ok(app.includes(href), href);
  assert.ok(app.includes("sheet.className = 'post-editor create-sheet'"));
  // Not on operator or auth pages.
  assert.ok(app.includes("!path.startsWith('/operator')"));
  assert.ok(app.includes("!['/login','/signup'].includes(path)"));
});

test('category labels exist in Korean', () => {
  for (const pair of [
    "'Question':'질문'",
    "'Info':'정보교환'",
    "'Review':'후기'",
    "'Help request':'도움요청'",
    "'Help offer':'도움제공'",
    "'Write a post':'글쓰기'",
  ]) assert.ok(lang.includes(pair), pair);
});

test('FAB layout: 4-column nav, asset versions bumped', (t) => {
  assert.ok(css.includes('.primary-nav{grid-template-columns:repeat(4,minmax(0,1fr))!important}'));
  assert.ok(css.includes('.renewal-fab{position:fixed;right:1rem;bottom:5.5rem'));
  assert.ok(home.includes('style.css?v=60') && home.includes('app.js?v=49'));
  if (!sw) return t.skip('service-worker.js not in partial snapshot');
  assert.match(sw, /stayinko-v\d+/);
});
