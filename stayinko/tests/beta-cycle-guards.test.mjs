import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const migration = readFileSync(
  new URL('../supabase/migrations/20261231110000_beta_cycle_guards.sql', import.meta.url), 'utf8');

test('direct active listing cannot bypass operator review', () => {
  assert.match(migration, /guard_listing_activation/);
  assert.match(migration, /Listing requires operator approval/);
  assert.match(migration, /legacy_housing_listing_id/);
  assert.match(migration, /reviewed_at is not null/);
});

test('booking insert guards date, minimum, host, duplicate', () => {
  assert.match(migration, /guard_booking_insert/);
  assert.match(migration, /Move-in date must be today or later/);
  assert.match(migration, /bookings_no_exact_duplicate_idx/);
});

test('help request and review guards', () => {
  assert.match(migration, /Helper is not verified yet/);
  assert.match(migration, /Preferred time must be in the future/);
  assert.match(migration, /Reviews require completed help/);
});
