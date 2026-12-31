import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('dist/app.js'), lang = read('dist/language.js'),
  css = read('dist/design-system.css'), settlement = read('dist/settlement.js'),
  listingData = read('dist/listing-data.js');

// app.js has browser side effects, so lift the pure date helpers out by source.
function lift(source, name) {
  const start = source.indexOf(`export function ${name}(`);
  assert.notEqual(start, -1, name);
  const end = source.indexOf('\n}\n', start);
  return source.slice(start, end + 3).replace('export function', 'function');
}
const helpers = new Function(
  lift(app, 'localIso') + lift(app, 'checkoutDate') + lift(app, 'bookingDateError')
  + 'return {localIso, checkoutDate, bookingDateError};')();
const quote = new Function(
  settlement.slice(settlement.indexOf('export const BUNDLE_HELP_RATES'),
    settlement.indexOf('export function helpQuote')).replaceAll('export ', '')
  + 'return bookingQuote;')();

test('checkout is a local calendar date: no UTC day shift, month-end clamps', () => {
  assert.equal(helpers.checkoutDate('2027-01-15', 1), '2027-02-15');
  assert.equal(helpers.checkoutDate('2026-12-31', 1), '2027-01-31');
  assert.equal(helpers.checkoutDate('2027-01-31', 1), '2027-02-28');
  assert.equal(helpers.checkoutDate('2028-01-31', 1), '2028-02-29');
  assert.equal(helpers.checkoutDate('2027-02-30', 1), '');
  assert.equal(helpers.checkoutDate('2027-01-15', 1.5), '');
  assert.equal(helpers.localIso(new Date(2026, 11, 31)), '2026-12-31');
});

test('booking date validation: past, fractional/over-long months, minimum stay', () => {
  const today = new Date(2026, 11, 31);
  assert.equal(helpers.bookingDateError('', 3, 3, today), 'Choose a move-in date.');
  assert.equal(helpers.bookingDateError('2026-12-30', 3, 3, today),
    'Move-in date cannot be in the past.');
  assert.equal(helpers.bookingDateError('2026-12-31', 3, 3, today), '');
  assert.equal(helpers.bookingDateError('2027-01-10', 2, 3, today),
    'Your stay is shorter than this place's minimum stay.');
  assert.match(helpers.bookingDateError('2027-01-10', 1.5, 1, today), /whole number/);
  assert.match(helpers.bookingDateError('2027-01-10', 37, 1, today), /whole number/);
});

test('calendar rolls December into January and disables past days locally', () => {
  assert.ok(app.includes('year = first.getFullYear(); month = first.getMonth();'));
  assert.ok(app.includes('const todayIso = localIso(now);'));
  assert.ok(!app.includes("now.toISOString().slice(0, 10)"));
  assert.ok(app.includes('cal-weekday'));
  assert.ok(app.includes('min="${localIso()}"'));
});

test('quote total = rent x whole months + deposit + bundle help hours', () => {
  const q = quote({rent:450000, deposit:0, months:3,
    bundleCategories:['airport','hospital'], bundleHours:2});
  assert.equal(q.rentTotal, 1350000);
  assert.equal(q.helpTotal, (25000 + 30000) * 2);
  assert.equal(q.total, 1350000 + 110000);
  assert.equal(quote({rent:100, deposit:50, months:1.5}).months, 2);
});

test('submit writes status to its own output, guards double submit, links to my bookings', () => {
  assert.ok(app.includes("bookingForm.querySelector('[data-booking-output]')"));
  assert.ok(app.includes('data-booking-output aria-live="polite"'));
  assert.ok(app.includes('submitButton.disabled = true'));
  assert.ok(app.includes("href=\"/my/#my-bookings\""));
  assert.ok(app.includes('Choose between 0.5 and 40 hours of help.'));
  assert.ok(app.includes("t('Log in to request a booking.')"));
});

test('steps advance, favorite exposes pressed state and reverts on sync failure', () => {
  assert.ok(app.includes("step.classList.toggle('is-done'"));
  assert.ok(app.includes("step.setAttribute('aria-current', 'step')"));
  assert.ok(app.includes('aria-pressed="${read(\'stayinko-favorites\').includes(item.id)}"'));
  assert.ok(app.includes('if (synced === false)'));
  assert.ok(listingData.includes('if (!user) return null;'));
});

test('detail Korean strings, gallery selector, sticky CTA above tab bar, cache bump', () => {
  for (const s of ['"Months":"개월 수"', '"Request booking":"예약 요청"',
    "'Help':'도움'", '"View booking requests":"예약 요청 내역 보기"'])
    assert.ok(lang.includes(s), s);
  assert.ok(css.includes('.gallery-photo:first-child{grid-row:span 2}'));
  assert.ok(css.includes('bottom:calc(82px + env(safe-area-inset-bottom))'));
  assert.ok(css.includes('.property-detail .property-cta{display:none}'));
  assert.ok(read('dist/index.html').includes('app.js?v=71'));
  assert.ok(read('dist/property/index.html').includes('app.js?v=71'));
  assert.ok(read('dist/property/index.html').includes('design-system.css?v=20'));
  assert.ok(read('dist/service-worker.js').includes('stayinko-v83'));
});
