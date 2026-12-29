import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// trade-flow.js imports browser modules; extract pure helpers by stubbing
// imports is complex, so test the source contract + re-implemented rules
// mirrored from the module exports.
const src = readFileSync(new URL('../dist/trade-flow.js', import.meta.url), 'utf8');
const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
const migration = readFileSync(
  new URL('../supabase/migrations/20261230030000_trade_flow.sql', import.meta.url), 'utf8');

test('help directory + direct request wired', () => {
  assert.match(app, /data-helper-directory/);
  assert.match(app, /mountHelperDirectory/);
  assert.match(src, /from\('helper_profiles'\)/);
  assert.match(src, /eq\('verified',true\)/);
  assert.match(src, /from\('help_requests'\)\s*\n?\s*\.insert\(payload\)/);
  assert.match(src, /helper_id: helperId/);
});

test('booking approve/decline + review gate', () => {
  assert.match(src, /data-booking-status/);
  assert.match(src, /\['accepted','completed'\]\.includes\(booking\.status\)/);
  assert.match(migration, /guard_booking_status/);
  assert.match(migration, /Reviews require an approved booking/);
});

test('booking messages connected', () => {
  assert.match(src, /data-booking-message/);
  assert.match(src, /booking_id:form\.dataset\.booking/);
  assert.match(src, /eq\('booking_id', thread\.dataset\.bookingThread\)/);
});

test('housing listings sync into renewal listings', () => {
  assert.match(migration, /legacy_housing_listing_id/);
  assert.match(migration, /housing_listings_sync_listings/);
  assert.match(migration, /before delete on public\.housing_listings/);
  assert.match(migration, /reviewed_at is not null/);
});
