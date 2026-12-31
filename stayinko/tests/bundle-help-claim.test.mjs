import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// trade-flow.js imports browser modules, so test the source contract
// (same approach as trade-flow.test.mjs).
const migration = readFileSync(
  new URL('../supabase/migrations/20261231150000_bundle_help_claim.sql', import.meta.url), 'utf8');
const tradeFlow = readFileSync(new URL('../dist/trade-flow.js', import.meta.url), 'utf8');
const language = readFileSync(new URL('../dist/language.js', import.meta.url), 'utf8');

test('canClaimBundle: verified helper only, never the requester', () => {
  assert.match(tradeFlow, /export function canClaimBundle/);
  assert.match(tradeFlow, /isVerifiedHelper/);
  assert.match(tradeFlow, /!row\.helper_id/);
  assert.match(tradeFlow, /row\.status === 'requested'/);
  assert.match(tradeFlow, /row\.requester_id !== userId/);
});

test('migration: atomic claim, no self-claim, verified only', () => {
  assert.match(migration, /claim_bundle_help/);
  assert.match(migration, /hr\.helper_id is null/);
  assert.match(migration, /hr\.requester_id <> auth\.uid\(\)/);
  assert.match(migration, /is_verified_helper\(auth\.uid\(\)\)/);
  assert.match(migration, /status = 'matched'/);
  assert.match(migration, /already taken/);
  assert.match(migration, /Helper cannot be reassigned/);
});

test('migration: list hides requester, alerts verified helpers', () => {
  assert.match(migration, /list_open_bundle_help/);
  const listFn = migration.split('list_open_bundle_help')[1].split('claim_bundle_help')[0];
  assert.doesNotMatch(listFn, /hr\.requester_id,/);
  assert.match(migration, /Open settlement help request/);
  assert.match(migration, /revoke all on function public\.claim_bundle_help\(uuid\) from public, anon/);
  assert.match(migration, /revoke all on function public\.list_open_bundle_help\(\) from public, anon/);
});

test('frontend: open section with claim button and translations', () => {
  assert.match(tradeFlow, /rpc\('list_open_bundle_help'\)/);
  assert.match(tradeFlow, /rpc\('claim_bundle_help'/);
  assert.match(tradeFlow, /data-claim-bundle/);
  assert.match(tradeFlow, /Take this help request/);
  assert.match(language, /"Take this help request":"이 헬프 맡기"/);
  assert.match(language, /"Open settlement help"/);
});
