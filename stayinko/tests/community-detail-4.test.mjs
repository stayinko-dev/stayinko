import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boardTabs,blockedPublicContent,matchesBoard,normalizeCommunityCategory} from '../dist/community-layout.js';
import {localAnswer} from '../dist/ai-ask.js';
import {phrase} from '../dist/language.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('dist/app.js'), lang = read('dist/language.js');

test('four categories, hidden room/help posts do not match any board', () => {
  assert.deepEqual(boardTabs.map(([c])=>c),
    ['food','places','sharing','beauty']);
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
    {id:'a',subject:'Hongdae restaurant bank account',body:'restaurant near bank',post_details:{kind:'food'}},
    {id:'b',subject:'Hongdae bank room',body:'bank',renewal_hidden:true},
    {id:'sample-x',subject:'Hongdae bank sample',body:'bank'},
    {id:'c',subject:'Hongdae bank room post',body:'bank',post_details:{kind:'room'}},
  ];
  const result = localAnswer('Hongdae restaurant', {posts, listings:[], helpers:[]});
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
  assert.match(shell, /app\.js\?v=71/);
  assert.match(shell, /design-system\.css\?v=20/);
  assert.ok(!shell.includes('chatgpt.site'));
  assert.match(read('dist/design-system.css'), /renewal-fab\{bottom:calc\(5\.5rem \+ env\(safe-area-inset-bottom\)\)\}/);
  assert.match(read('dist/service-worker.js'), /stayinko-v83/);
  assert.ok(lang.includes('아직 정보 글이 없어요.'));
});

test('beta cycle: empty AI question, signed-out notice, grouped priced recommendations', () => {
  assert.match(app, /Type a question first\./);
  assert.match(app, /signedIn === false && !editing/);
  assert.match(app, /group\('Recommended stays', stayLinks\)/);
  assert.match(app, /group\('Recommended helpers', helperLinks\)/);
  assert.match(app, /monthly_rent \?\? item\.price/);
  assert.match(app, /hourly_rate_krw/);
  assert.match(app, /Need a verified helper instead\?/);
  // Community page loads stays on ask so recommendations are not empty.
  assert.match(app, /let stayListings = listings\(\)/);
});

test('beta cycle: local AI recommends only relevant stays/helpers', () => {
  const listings = [
    {id:'s1',name:'[Sample] Hongdae studio',city:'Seoul',price:500000,deposit:0},
    {id:'s2',name:'Busan house',city:'Busan',price:400000,deposit:1000000},
  ];
  const helpers = [
    {id:'h1',region:'Seoul',service:'hospital',hourly_rate_krw:30000},
    {id:'h2',region:'Busan',service:'airport',hourly_rate_krw:25000},
  ];
  const result = localAnswer('Seoul hospital no deposit', {posts:[], listings, helpers});
  assert.deepEqual(result.recommended_listings.map(item=>item.id), ['s1']);
  assert.deepEqual(result.recommended_helpers.map(item=>item.id), ['h1']);
  const none = localAnswer('quantum physics homework', {posts:[], listings, helpers});
  assert.deepEqual(none.recommended_listings, []);
  assert.deepEqual(none.recommended_helpers, []);
});
