import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boardTabs,blockedPublicContent,matchesBoard,normalizeCommunityCategory} from '../dist/community-layout.js';
import {localAnswer} from '../dist/ai-ask.js';
import {phrase} from '../dist/language.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('dist/app.js'), lang = read('dist/language.js');

test('five categories, hidden room posts do not match any board', () => {
  assert.deepEqual(boardTabs.map(([c])=>c),
    ['question','info','review','help_request','help_offer']);
  assert.equal(normalizeCommunityCategory('room'), null);
  for (const [cat] of boardTabs) {
    assert.equal(matchesBoard({post_details:{kind:'room'}}, cat), false);
    assert.equal(matchesBoard({renewal_hidden:true,renewal_category:cat}, cat), false);
  }
  assert.match(app, /linkedPost && !post\.owned && \(post\.renewal_hidden/);
  assert.match(app, /function quotedPost\(post\) \{\s+if \(!post \|\| post\.renewal_hidden/);
});

test('search count hides on detail/loading and marks more pages', () => {
  assert.match(app, /!linkedPost && !linkedListing && !communityLoading/);
  assert.match(app, /sorted\.length\}\$\{feedHasMore \? '\+' : ''\}/);
  assert.match(app, /catSelect\.value !== category/);
});

test('board row like/share have a status target (no post-card crash)', () => {
  assert.match(app, /closest\('\.post-card, \.board-row'\)/);
  assert.ok(!app.includes("closest('.post-card').querySelector"));
  const row = app.slice(app.indexOf('function communityBoardRow'), app.indexOf('function communityEmptyState'));
  assert.match(row, /data-reaction-status/);
});

test('contact and prepayment blocking, warnings pass', () => {
  assert.equal(blockedPublicContent('call 010-1234-5678'), 'contact');
  assert.equal(blockedPublicContent('카톡 아이디 abc123'), 'contact');
  assert.equal(blockedPublicContent('선입금 먼저 보내주세요'), 'prepayment');
  assert.equal(blockedPublicContent('Never send a deposit before seeing the room'), null);
  assert.equal(blockedPublicContent('How much is the deposit?'), null);
});

test('AI local fallback excludes hidden/sample/room posts', () => {
  const posts = [
    {id:'a',subject:'Hongdae bank account',body:'open a bank account'},
    {id:'b',subject:'Hongdae bank room',body:'bank',renewal_hidden:true},
    {id:'sample-x',subject:'Hongdae bank sample',body:'bank'},
    {id:'c',subject:'Hongdae bank room post',body:'bank',post_details:{kind:'room'}},
  ];
  const result = localAnswer('Hongdae bank', {posts, listings:[], helpers:[]});
  assert.deepEqual(result.source_post_ids, ['a']);
  const ai = read('dist/ai-ask.js');
  assert.match(ai, /response\.status === 429/);
  assert.match(app, /Too many questions\. Please wait a minute/);
  assert.match(app, /source_post_ids/);
  assert.match(app, /askButton\.disabled = true/);
  const edge = read('supabase/functions/ai-ask/index.ts');
  assert.match(edge, /eq\('renewal_hidden', false\)\.eq\('moderation_hidden', false\)/);
});

test('korean strings, shell alignment, FAB safe-area, cache bump', () => {
  for (const key of ['No info posts yet.','No help offers yet.','Browse stays',
    'Too many questions. Please wait a minute and try again.','Source posts'])
    assert.notEqual(phrase(key,'ko'), key, key);
  const shell = read('dist/community/index.html');
  assert.match(shell, /app\.js\?v=69/);
  assert.match(shell, /design-system\.css\?v=20/);
  assert.ok(!shell.includes('chatgpt.site'));
  assert.match(read('dist/design-system.css'), /renewal-fab\{bottom:calc\(5\.5rem \+ env\(safe-area-inset-bottom\)\)\}/);
  assert.match(read('dist/service-worker.js'), /stayinko-v81/);
  assert.ok(lang.includes('아직 정보 글이 없어요.'));
});
