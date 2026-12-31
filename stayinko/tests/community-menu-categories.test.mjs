import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boardTabs,boardGuides,renewalCategories,renewalCategory,
  normalizeCommunityCategory,matchesBoard} from '../dist/community-layout.js';

test('community menu: all/questions/life tips/stay reviews/share & swap', () => {
  assert.deepEqual(boardTabs, [['all','All'],['question','Questions'],
    ['tips','Life tips'],['review','Stay reviews'],['sharing','Share & swap']]);
  assert.deepEqual(renewalCategories, ['question','tips','review','sharing']);
  assert.equal(boardGuides.all, undefined);
  assert.match(boardGuides.question, /questions about life in Korea/);
  assert.match(boardGuides.tips, /beauty, hospital, restaurant/);
  assert.match(boardGuides.review, /Recommend a stay/);
  assert.match(boardGuides.sharing, /no longer need/);
});

test('old food/places/beauty map to life tips, sharing to share & swap', () => {
  assert.equal(renewalCategory({post_details:{kind:'food'}}), 'tips');
  assert.equal(renewalCategory({post_details:{kind:'beauty'}}), 'tips');
  assert.equal(renewalCategory({post_details:{kind:'travel'}}), 'tips');
  assert.equal(renewalCategory({renewal_category:'places'}), 'tips');
  assert.equal(renewalCategory({topic:'Sharing',post_details:{kind:'general'}}), 'sharing');
  assert.equal(renewalCategory({topic:'Review',post_details:{kind:'general'}}), 'review');
  assert.equal(renewalCategory({post_details:{kind:'question'}}), 'question');
  assert.equal(renewalCategory({post_details:{kind:'offer'}}), null);
  assert.equal(renewalCategory({post_details:{kind:'room'}}), null);
  assert.ok(matchesBoard({post_details:{kind:'food'}}, 'all'));
  assert.ok(!matchesBoard({post_details:{kind:'offer'}}, 'all'));
  assert.equal(normalizeCommunityCategory('food'), 'tips');
  assert.equal(normalizeCommunityCategory(null), 'all');
});

test('app, language, ai-ask and migration use the new menu', () => {
  const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
  const lang = readFileSync(new URL('../dist/language.js', import.meta.url), 'utf8');
  const edge = readFileSync(new URL('../supabase/functions/ai-ask/index.ts', import.meta.url), 'utf8');
  const migration = readFileSync(new URL(
    '../supabase/migrations/20261231203000_community_menu_categories.sql', import.meta.url), 'utf8');
  assert.ok(app.includes('board-guide'));
  assert.ok(app.includes("[['all',t('All')],['question',t('Questions')]"));
  assert.ok(lang.includes('한국생활 중 궁금증을 해결하세요'));
  assert.ok(lang.includes('필요 없는 물건은 서로 나눠보세요'));
  assert.match(edge, /in\('category', \['question','tips','review','sharing'\]\)/);
  assert.match(migration, /\[Sample\] Quiet studio/);
  assert.match(migration, /community_menu_category/);
});
