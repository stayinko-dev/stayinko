import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boardTabs,matchesBoard,normalizeCommunityCategory,renewalCategory}
  from '../dist/community-layout.js';
import {localAnswer} from '../dist/ai-ask.js';
import {phrase} from '../dist/language.js';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('community is food/places/sharing/beauty only, help removed', () => {
  assert.deepEqual(boardTabs, [['food','Food'],['places','Places'],
    ['sharing','Sharing'],['beauty','Beauty']]);
  for (const old of ['question','info','review','help_request','help_offer','help'])
    assert.equal(normalizeCommunityCategory(old), 'food', old);
  const app = read('dist/app.js');
  assert.ok(!/cat=(question|info|review|help_request|help_offer)/.test(app));
  // Help tab itself stays, and its request buttons stay in Help.
  assert.ok(app.includes("'/help': helpPage"));
  assert.ok(app.includes("/help/#verified-helpers"));
});

test('existing posts remap by kind/topic/tags, others hidden not deleted', () => {
  assert.equal(renewalCategory({post_details:{kind:'food'}}), 'food');
  assert.equal(renewalCategory({post_details:{kind:'travel'}}), 'places');
  assert.equal(renewalCategory({topic:'Sharing',post_details:{kind:'general'}}), 'sharing');
  assert.equal(renewalCategory({post_details:{kind:'beauty'}}), 'beauty');
  assert.equal(renewalCategory({tags:['restaurants'],subject:'[Sample] dinner'}), 'food');
  assert.equal(renewalCategory({subject:'[Sample] Weekend bike ride along the Han River?'}), 'places');
  assert.equal(renewalCategory({post_details:{kind:'request'},subject:'bank help'}), null);
  assert.equal(renewalCategory({post_details:{kind:'offer'},subject:'I can help'}), null);
  assert.equal(renewalCategory({subject:'[Sample] How do I get my ARC?'}), null);
  assert.ok(matchesBoard({post_details:{kind:'beauty'}}, 'beauty'));
});

test('write choices, search filter, korean labels, cache bump', () => {
  const app = read('dist/app.js');
  for (const href of ['cat=food&compose=food','cat=places&compose=travel',
    'cat=sharing&compose=sharing','cat=beauty&compose=beauty'])
    assert.ok(app.includes(href), href);
  assert.ok(app.includes("[['food',t('Food')],['places',t('Places')],['sharing',t('Sharing')],['beauty',t('Beauty')]]"));
  for (const [en,ko] of [['Food','맛집'],['Places','명소'],['Sharing','나눔'],['Beauty','뷰티']])
    assert.equal(phrase(en,'ko'), ko, en);
  assert.match(read('dist/community/index.html'), /app\.js\?v=78/);
  assert.match(read('dist/service-worker.js'), /stayinko-v94/);
});

test('AI sources only come from the four categories', () => {
  const posts = [
    {id:'f',subject:'Seoul restaurant',body:'restaurant',post_details:{kind:'food'}},
    {id:'h',subject:'Seoul restaurant help',body:'restaurant',post_details:{kind:'request'}},
    {id:'q',subject:'Seoul bank question',body:'bank account'},
  ];
  const result = localAnswer('Seoul restaurant', {posts, listings:[], helpers:[]});
  assert.deepEqual(result.source_post_ids, ['f']);
  const edge = read('supabase/functions/ai-ask/index.ts');
  assert.match(edge, /in\('category', \['food','places','sharing','beauty'\]\)/);
  assert.match(edge, /in\('renewal_category', \['food','places','sharing','beauty'\]\)/);
  const sql = read('supabase/migrations/20261231170000_community_four_categories.sql');
  assert.ok(!/delete from/i.test(sql));
  assert.match(sql, /community_four_category/);
});
