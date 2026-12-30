import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('dist/app.js'), trade = read('dist/trade-flow.js'),
  lang = read('dist/language.js'), css = read('dist/design-system.css');

test('map view toggle, city-centre fallback pins, pin card, sample label', () => {
  assert.match(app, /view === 'map'/);
  assert.match(app, /List view/); assert.match(app, /Map view/);
  assert.match(app, /CITY_CENTERS/); assert.match(app, /listingCoords/);
  assert.match(app, /data-map-pin/); assert.match(app, /data-map-card/);
  assert.match(app, /\[Sample\]/);
  assert.doesNotMatch(app, /openstreetmap|google\.com\/maps\/embed/i);
  assert.match(css, /\.stay-map/); assert.match(css, /\.map-pin/);
});
test('booking calendar, minimum stay, checkout, date validation', () => {
  assert.match(app, /bookingCalendar/); assert.match(app, /data-cal-date/);
  assert.match(app, /checkoutDate/); assert.match(app, /bookingDateError/);
  assert.match(app, /data-min-months/); assert.match(app, /data-booking-checkout/);
  assert.match(css, /\.cal-grid/);
});
test('helper weekdays display, apply checkboxes, request date validation', () => {
  assert.match(trade, /available_weekdays/);
  assert.match(trade, /Available weekdays/);
  assert.match(trade, /helperDateError/);
  assert.match(trade, /name="availableWeekdays"/);
  assert.match(trade, /data-available-weekdays/);
});
test('migration additive + korean + cache bump', () => {
  const sql = read('supabase/migrations/20261231080000_map_calendar_helper_schedule.sql');
  assert.match(sql, /add column if not exists available_weekdays/);
  assert.match(sql, /add column if not exists latitude/);
  for (const k of ['지도 보기','입주 달력','퇴실일','가능한 요일','월요일'])
    assert.ok(lang.includes(k), k);
  assert.match(read('dist/index.html'), /app\.js\?v=60/);
  assert.match(read('dist/service-worker.js'), /stayinko-v72/);
});
