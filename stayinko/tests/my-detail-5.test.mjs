import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const app = read('dist/app.js');
const trade = read('dist/trade-flow.js');
const listingData = read('dist/listing-data.js');
const profile = read('dist/member-profile.js');
const badges = read('dist/unread-badges.js');
const language = read('dist/language.js');

test('bundled help is actionable in My, helper can complete', () => {
  assert.match(trade, /const standaloneHelp = help;/);
  assert.match(trade, /export function helpActions/);
  assert.match(trade, /row\.status === 'matched'\) return \['completed','cancelled'\]/);
  assert.match(trade, /row\.status === 'in_progress'\) return \['completed'\]/);
  assert.match(trade, /Linked to a booking request\./);
  assert.match(trade, /Could not update the help request/);
});

test('booking and help cards show price terms and next step', () => {
  assert.match(trade, /listings\(title,city,monthly_rent,deposit\)/);
  assert.match(trade, /bookingNextStep/);
  assert.match(trade, /helpNextStep/);
  assert.match(trade, /StayInKo does not take payment/);
  assert.match(trade, /never pay in advance/);
});

test('signed-out My shows login first, no duplicate menu rows', () => {
  const my = app.slice(app.indexOf('function myPage()'), app.indexOf('function comingSoon()'));
  assert.ok(my.indexOf('my-auth-buttons') < my.indexOf('data-profile-completeness'));
  assert.equal((my.match(/my-auth-buttons/g) || []).length, 1);
  assert.doesNotMatch(my, /'Host messages'|'Favorites'/);
  assert.match(my, /myRow\('#my-bookings',icons\.reviews,'Write a review'\)/);
  assert.ok(trade.includes('Log in to see your booking requests.'));
  assert.ok(trade.includes('<a class="button" href="/login/">'));
});

test('own stay cannot be booked, favorites sync back from server', () => {
  assert.match(listingData, /listing\.host_id === user\.id\) throw new Error\('You cannot book your own stay\.'\)/);
  assert.match(app, /This is your stay\./);
  assert.match(listingData, /export async function loadFavoriteIds/);
  assert.match(app, /loadFavoriteIds\(\)/);
  assert.match(app, /data-clear-stale-favorites/);
  assert.match(app, /closest\('#my-saved article'\)\?\.remove\(\)/);
});

test('booking messages clear the unread badge when opened', () => {
  assert.match(trade, /from\('messages'\)\.update\(\{read_at:new Date\(\)\.toISOString\(\)\}\)/);
  assert.match(trade, /refreshUnreadBadges\(client\)/);
  assert.match(badges, /messages:bookingUnread \|\| 0/);
});

test('double clicks and empty inputs are guarded in My trade cards', () => {
  assert.match(trade, /querySelectorAll\('\[data-booking-status\]'\)\.forEach\(b => \{ b\.disabled = true; \}\)/);
  assert.match(trade, /querySelectorAll\('\[data-help-status\]'\)\.forEach\(b => \{ b\.disabled = true; \}\)/);
  assert.match(trade, /Write a message first\./);
  assert.match(profile, /Enter a city first\./);
  assert.match(profile, /Complete your profile to sync your city/);
});

test('host dashboard shows review next step and host-only trade sections', () => {
  assert.match(app, /Waiting for review\. Guests cannot see it yet/);
  assert.match(app, /mountTradeCenter\(hostTrade,\{sections:\['host','help'\]\}\)/);
  assert.match(read('dist/service-worker.js'), /stayinko-v83/);
  assert.match(app, /my-row-value">v83</);
});

test('my-scope korean strings exist, dictionary has no duplicates', () => {
  for (const text of ['In progress','Decline help request','You cannot book your own stay.',
    'Enter a city first.','Some saved stays are no longer available.']) {
    assert.ok(language.includes('"'+text+'"'), text);
  }
  const body = language.slice(language.indexOf('const korean = {'), language.indexOf('\n};'));
  const keys = [...body.matchAll(/"((?:[^"\\]|\\.)*)"\s*:|'((?:[^'\\]|\\.)*)'\s*:/g)]
    .map(m => m[1] ?? m[2]);
  assert.deepEqual(keys.filter((k,i) => keys.indexOf(k) !== i), []);
});
