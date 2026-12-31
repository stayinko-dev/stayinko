import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boardTabs,matchesBoard,renewalCategory} from '../dist/community-layout.js';

test('bottom menu is Home / Help / Community / My (no center plus)',()=>{
  const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
  for (const label of ['Home','Help','Community','My'])
    assert.ok(app.includes("t('"+label+"')"),label);
  for (const nav of ['home','help','community','my'])
    assert.ok(app.includes(`data-nav="${nav}"`),nav);
  // 옛 중앙 + 버튼은 커뮤니티 우하단 FAB로 대체됐다.
  assert.ok(!app.includes('nav.insertBefore(plus'));
  assert.ok(app.includes('renewal-fab'));
  const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
  assert.ok(css.includes('.primary-nav{grid-template-columns:repeat(4,minmax(0,1fr))!important}'));
});

test('community categories are food/places/sharing/beauty; help and rooms hidden',()=>{
  assert.deepEqual(boardTabs.map(([cat])=>cat),
    ['food','places','sharing','beauty']);
  assert.equal(renewalCategory({post_details:{kind:'request'}}),null);
  assert.equal(renewalCategory({post_details:{kind:'offer'}}),null);
  assert.equal(renewalCategory({post_details:{kind:'food'}}),'food');
  assert.equal(renewalCategory({post_details:{kind:'travel'}}),'places');
  assert.equal(renewalCategory({post_details:{kind:'beauty'}}),'beauty');
  assert.ok(matchesBoard({topic:'Korea memory',post_details:{kind:'general'}},'places'));
  assert.ok(matchesBoard({topic:'Sharing',post_details:{kind:'general'}},'sharing'));
  assert.equal(renewalCategory({post_details:{kind:'room'}}),null);
  assert.equal(renewalCategory({post_details:{kind:'looking'}}),null);
  assert.ok(!matchesBoard({post_details:{kind:'room'}},'food'));
});

test('write sheet offers the four community categories',()=>{
  const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
  for (const href of ['cat=food&compose=food','cat=places&compose=travel',
    'cat=sharing&compose=sharing','cat=beauty&compose=beauty'])
    assert.ok(app.includes(href),href);
  const lang=readFileSync(new URL('../dist/language.js',import.meta.url),'utf8');
  for (const pair of ['"Food":"맛집"','"Places":"명소"',"'Sharing':'나눔'",'"Beauty":"뷰티"'])
    assert.ok(lang.includes(pair),pair);
});
