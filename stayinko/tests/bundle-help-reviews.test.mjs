import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');

test('booking form offers bundle help checkboxes', async () => {
  const app = await read('../dist/app.js');
  assert.match(app, /bundleHelpFields\(\)/);
  assert.match(app, /bundleHelp: \[\.\.\.bookingForm\.querySelectorAll/);
});

test('requestBooking creates help_requests linked by booking_id', async () => {
  const data = await read('../dist/listing-data.js');
  assert.match(data, /createBundledHelpRequests\(client, data\.id, bundleHelp, listing\.city\)/);
});

test('mcp function is read-only with own-data guard', async () => {
  const fn = await read('../supabase/functions/mcp/index.ts');
  assert.match(fn, /my-favorites/);
  assert.match(fn, /my-bookings/);
  assert.match(fn, /auth\.getUser\(\)/);
  assert.doesNotMatch(fn, /\.insert\(|\.update\(|\.delete\(/);
});

test('my bookings mounts review flow', async () => {
  const app = await read('../dist/app.js');
  assert.match(app, /data-my-bookings/);
  assert.match(app, /mountMyBookings/);
});
