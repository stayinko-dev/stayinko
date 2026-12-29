import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('helper application stays pending until verified', async () => {
  const trade = await read('../dist/trade-flow.js');
  assert.match(trade, /mountHelperApply/);
  assert.match(trade, /verified: Boolean\(existing\?\.verified\)/);
  assert.match(trade, /pending verification/);
  const migration = await read('../supabase/migrations/20261230040000_helper_apply_alerts_ratelimit.sql');
  assert.match(migration, /guard_helper_profile_verification/);
  assert.match(migration, /\(active and verified\) or user_id = auth\.uid\(\)/);
});

test('booking, help and message events create alerts; My tab badge sums unread', async () => {
  const migration = await read('../supabase/migrations/20261230040000_helper_apply_alerts_ratelimit.sql');
  for (const kind of ['booking_requested','booking_status','help_requested','help_status']) {
    assert.match(migration, new RegExp(kind));
  }
  assert.match(migration, /after insert on public\.messages/);
  const badges = await read('../dist/unread-badges.js');
  assert.match(badges, /a\[data-nav="my"\]/);
  assert.match(badges, /lastCounts\.alerts \+ lastCounts\.messages/);
  assert.match(badges, /from\('messages'\)/);
});

test('ai-ask rate limits per IP and user with 429', async () => {
  const fn = await read('../supabase/functions/ai-ask/index.ts');
  assert.match(fn, /check_ai_ask_rate_limit/);
  assert.match(fn, /status: 429/);
  assert.match(fn, /retry-after/);
  const migration = await read('../supabase/migrations/20261230040000_helper_apply_alerts_ratelimit.sql');
  assert.match(migration, /ai_ask_rate_limits/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /grant execute .* to service_role/);
});

test('home filters sort and long-stay excludes short stays', async () => {
  const app = await read('../dist/app.js');
  assert.match(app, /stayType === 'short' \? item\.shortStay : !item\.shortStay/);
  assert.match(app, /priceAsc/);
  assert.match(app, /priceDesc/);
  assert.match(app, /Sort stays/);
  assert.match(app, /data-helper-apply/);
});
