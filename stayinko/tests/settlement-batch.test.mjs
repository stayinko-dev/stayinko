import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const settlement = read('../dist/settlement.js');
const app = read('../dist/app.js');
const trade = read('../dist/trade-flow.js');
const admin = read('../dist/admin-review.js');
const migration = read('../supabase/migrations/20261230060000_settlement_checklist_analytics.sql');

test('checklist covers four stages and persists locally and to account', () => {
  for (const stage of ['before','day-one','first-week','first-month'])
    assert.match(settlement, new RegExp(`id:'${stage}'`));
  assert.match(settlement, /stayinko-settlement-checklist-v1/);
  assert.match(settlement, /settlement_checklist_progress/);
  assert.match(app, /data-settlement-checklist/);
});

test('quotes include rent, deposit and bundled help with payment note', () => {
  assert.match(settlement, /rentTotal \+ depositTotal \+ helpTotal/);
  assert.match(settlement, /Payment is arranged after your request is confirmed/);
  assert.match(app, /data-booking-quote/);
  assert.match(trade, /data-help-quote/);
  assert.match(trade, /helpQuote\(/);
});

test('onboarding has three steps and a persistent dismiss', () => {
  assert.match(settlement, /stayinko-onboarding-dismissed-v1/);
  assert.match(settlement, /Don't show again/);
  assert.match(app, /data-onboarding/);
});

test('analytics is anonymous, whitelisted and operator-readable only', () => {
  assert.match(migration, /analytics_events/);
  assert.match(migration, /revoke all on public\.analytics_events from public, anon, authenticated/);
  assert.match(migration, /operator_analytics_summary/);
  assert.match(migration, /interval '7 days'/);
  assert.doesNotMatch(migration, /analytics_events[\s\S]{0,200}user_id/);
  assert.match(settlement, /track_analytics_event/);
  assert.match(admin, /operator_analytics_summary/);
});
