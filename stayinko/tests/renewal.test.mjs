import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {boardTabs,matchesBoard,normalizeCommunityCategory,postTags,renewalCategory}
  from '../dist/community-layout.js';
import {localAnswer} from '../dist/ai-ask.js';

test('renewal community has exactly five categories, rooms hidden', () => {
  assert.deepEqual(boardTabs.map(([cat]) => cat),
    ['question','info','review','help_request','help_offer']);
  assert.equal(renewalCategory({post_details:{kind:'room'}}), null);
  assert.equal(renewalCategory({post_details:{kind:'looking'}}), null);
  assert.equal(normalizeCommunityCategory('room'), null);
  assert.equal(normalizeCommunityCategory('needhelp'), 'help_request');
  assert.equal(normalizeCommunityCategory('offer'), 'help_offer');
  assert.equal(renewalCategory({post_details:{kind:'question'}}), 'question');
  assert.equal(renewalCategory({post_details:{kind:'food'}}), 'info');
  assert.deepEqual(postTags({post_details:{kind:'food'}}), ['restaurants']);
  assert.deepEqual(postTags({post_details:{kind:'language'}}), ['language-exchange']);
  assert.ok(matchesBoard({post_details:{kind:'request'}}, 'help_request'));
  assert.ok(!matchesBoard({post_details:{kind:'room'}}, 'info'));
  assert.equal(renewalCategory({renewal_category:'info', renewal_hidden:true}), null);
  assert.equal(renewalCategory({renewal_category:'help_offer'}), 'help_offer');
  assert.ok(matchesBoard({renewal_category:'question'}, 'question'));
});

test('renewal bottom nav is home/help/community/my with community FAB and AI bar', () => {
  const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
  for (const nav of ['home','help','community','my'])
    assert.ok(app.includes(`data-nav="${nav}"`), nav);
  assert.ok(app.includes("'/help': helpPage"));
  assert.ok(app.includes('data-ai-ask'));
  assert.ok(app.includes('renewal-fab'));
  assert.ok(app.includes('Arrival settlement package'));
  assert.ok(app.includes('Host mode'));
  assert.ok(app.includes('MCP connection'));
  assert.ok(app.includes('id="my-bookings"'));
  assert.ok(app.includes("post.renewal_category === 'help_offer'"));
});

test('ai local fallback returns the contracted shape', () => {
  const result = localAnswer('hospital in Seoul', {
    posts:[{id:'p1', subject:'Hospital in Seoul', body:'Clinic list'}],
    listings:[{id:'l1', name:'Stay', city:'Seoul', price:500000, deposit:0}],
    helpers:[{id:'h1'}],
  });
  assert.deepEqual(Object.keys(result),
    ['answer','source_post_ids','recommended_listings','recommended_helpers']);
  assert.deepEqual(result.source_post_ids, ['p1']);
  assert.equal(result.recommended_listings[0].is_no_deposit, true);
});

test('renewal migration is additive with RLS and generated is_no_deposit', () => {
  const sql = readFileSync(new URL(
    '../supabase/migrations/20261229233000_renewal_core.sql', import.meta.url), 'utf8');
  for (const table of ['users','helper_profiles','listings','favorites','bookings',
    'messages','help_requests','posts','comments','post_embeddings','reviews'])
    assert.ok(sql.includes(`public.${table}`), table);
  assert.ok(sql.includes('is_no_deposit boolean generated always as (deposit = 0) stored'));
  assert.ok(sql.includes('booking_id uuid references public.bookings(id)'));
  assert.ok(sql.includes("status = 'active' or host_id = auth.uid()"));
  assert.ok(sql.includes('deleted_at is null and not hidden'));
  assert.ok(!/drop table/i.test(sql));
});
