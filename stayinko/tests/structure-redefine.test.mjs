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

test('community categories are the renewal five; old kinds map in, rooms hidden',()=>{
  assert.deepEqual(boardTabs.map(([cat])=>cat),
    ['question','info','review','help_request','help_offer']);
  assert.equal(renewalCategory({post_details:{kind:'question'}}),'question');
  assert.equal(renewalCategory({post_details:{kind:'request'}}),'help_request');
  assert.equal(renewalCategory({post_details:{kind:'offer'}}),'help_offer');
  assert.equal(renewalCategory({post_details:{kind:'review'}}),'review');
  // 언어교환·맛집·나눔·메모리 등 옛 종류는 정보교환으로 읽힌다.
  for (const kind of ['language','food','sharing','general'])
    assert.equal(renewalCategory({post_details:{kind}}),'info',kind);
  assert.ok(matchesBoard({topic:'Korea memory',post_details:{kind:'general'}},'info'));
  // 방 글은 커뮤니티에 섞이지 않는다.
  assert.equal(renewalCategory({post_details:{kind:'room'}}),null);
  assert.equal(renewalCategory({post_details:{kind:'looking'}}),null);
  assert.ok(!matchesBoard({post_details:{kind:'room'}},'info'));
});

test('write sheet offers the five renewal categories',()=>{
  const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
  for (const href of ['cat=question&compose=question','cat=info&compose=general',
    'cat=review&compose=review','cat=help_request&compose=request',
    'cat=help_offer&compose=offer']) assert.ok(app.includes(href),href);
  const lang=readFileSync(new URL('../dist/language.js',import.meta.url),'utf8');
  for (const pair of ["'Home':'홈'","'Help':'도움'","'Community':'커뮤니티'","'My':'마이'",
    "'Question':'질문'","'Info':'정보교환'","'Review':'후기'",
    "'Help request':'도움요청'","'Help offer':'도움제공'"])
    assert.ok(lang.includes(pair),pair);
});
