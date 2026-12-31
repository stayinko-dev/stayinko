import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const app = read('dist/app.js'), lang = read('dist/language.js'),
  css = read('dist/design-system.css'), settlement = read('dist/settlement.js'),
  trade = read('dist/trade-flow.js');

// settlement.js/trade-flow.js import browser modules; lift pure helpers.
function lift(source, name) {
  const start = source.indexOf(`export function ${name}(`);
  assert.notEqual(start, -1, name);
  const end = source.indexOf('\n}\n', start);
  return source.slice(start, end + 3).replace('export function', 'function');
}
const checklist = new Function(
  settlement.slice(settlement.indexOf('export const CHECKLIST_STAGES'),
    settlement.indexOf('const CHECKLIST_STORAGE_KEY')).replaceAll('export ', '')
  + lift(settlement, 'mergeChecklistProgress')
  + lift(settlement, 'checklistProgress')
  + 'return {CHECKLIST_STAGES, CHECKLIST_KEYS, mergeChecklistProgress, checklistProgress};')();
const tradeHelpers = new Function(
  lift(trade, 'helperDateError') + lift(trade, 'helperReviewSummary')
  + 'return {helperDateError, helperReviewSummary};')();

test('checklist is 4 stages / 14 items and progress counts done only', () => {
  assert.equal(checklist.CHECKLIST_STAGES.length, 4);
  assert.equal(checklist.CHECKLIST_KEYS.length, 14);
  assert.deepEqual(checklist.checklistProgress({}), {done: 0, total: 14, percent: 0});
  const all = Object.fromEntries(checklist.CHECKLIST_KEYS.map(k => [k, true]));
  assert.deepEqual(checklist.checklistProgress(all), {done: 14, total: 14, percent: 100});
});

test('checklist sync: account row wins, logged-out checks upload', () => {
  // Unchecked on another device (row done=false) must not resurrect locally.
  const merged = checklist.mergeChecklistProgress(
    {arc: true, 'sim-card': true},
    [{item_key: 'arc', done: false}, {item_key: 'bank-account', done: true}]);
  assert.equal(merged.state.arc, false);
  assert.equal(merged.state['bank-account'], true);
  // No account row yet: keep the device check and upload it.
  assert.deepEqual(merged.upload, ['sim-card']);
  assert.ok(settlement.includes('mergeChecklistProgress(state, data || [])'));
});

test('category and package links preselect the composer service', () => {
  assert.ok(app.includes("{paperwork:'gov',translation:'translate'}[params.get('service')]"));
  assert.ok(app.includes("['settlement','Arrival settlement package']"));
  assert.ok(app.includes('service=settlement'));
  for (const id of ['hospital', 'airport', 'gov', 'translate'])
    assert.ok(app.includes(`'${id}'`), id);
});

test('direct help form: own status output, hours default, guards, restore', () => {
  assert.ok(trade.includes("form.querySelector('[data-help-status-output]')"));
  assert.ok(trade.includes('data-help-status-output></output>'));
  assert.ok(!trade.includes("const output = form.querySelector('output');\n    if (!user)"));
  assert.ok(trade.includes('name="hours" type="number" min="0.5" max="40" step="0.5" value="2" required'));
  assert.ok(trade.includes('if (sendingHelp) return;'));
  assert.ok(trade.includes('form.elements.helperId.value = keep.helperId;'));
  assert.ok(trade.includes('data-help-login-notice'));
  assert.ok(trade.includes("t('This is your helper profile.')"));
  assert.ok(trade.includes('button.dataset.helperCategory'));
  assert.ok(trade.includes('form.elements.preferredAt.min ='));
});

test('past date and unavailable weekday are rejected; reviews summarize latest 3', () => {
  const now = new Date(2026, 11, 31, 10, 0); // Thursday
  assert.match(tradeHelpers.helperDateError('2026-12-30T10:00', [], now), /past/);
  assert.match(tradeHelpers.helperDateError('2027-01-01T10:00', [1, 2], now), /weekday/);
  assert.equal(tradeHelpers.helperDateError('2027-01-01T10:00', [5], now), '');
  const reviews = [1, 2, 3, 4].map(n => ({
    helper_id: 'h1', rating: n, body: 'r' + n,
    created_at: '2026-12-0' + n}));
  reviews.push({helper_id: 'h2', rating: 5, body: 'x', created_at: '2026-12-09'});
  const summary = tradeHelpers.helperReviewSummary(reviews, 'h1');
  assert.equal(summary.count, 4);
  assert.equal(summary.average, 2.5);
  assert.deepEqual(summary.latest.map(r => r.body), ['r4', 'r3', 'r2']);
});

test('helper apply: category required, rate floor, result survives remount', () => {
  assert.ok(trade.includes("t('Choose at least one category.')"));
  assert.ok(trade.includes('name="hourlyRate" type="number" min="1000"'));
  assert.ok(trade.includes("box.querySelector('[data-helper-apply] output')"));
  assert.ok(trade.includes('verified: Boolean(existing?.verified)'));
  assert.ok(trade.includes("t('No verified helpers in this region yet.')"));
});

test('help Korean strings, weekday labels, cache bump, help shell aligned', () => {
  for (const s of ['"Other help":"기타 도움"', '"Matched":"연결됨"',
    '"No verified helpers in this region yet.":"이 지역에는 아직 검증된 헬퍼가 없어요."',
    '"This is your helper profile.":"본인의 헬퍼 프로필이에요."',
    '"Choose at least one category.":"카테고리를 하나 이상 선택해 주세요."'])
    assert.ok(lang.includes(s), s);
  assert.ok(trade.includes('statusLabel(booking.status)'));
  assert.ok(css.includes('.weekday-chip{margin:2px 2px 2px 0;min-height:0'));
  const helpShell = read('dist/help/index.html');
  assert.ok(helpShell.includes('app.js?v=71'));
  assert.ok(helpShell.includes('design-system.css?v=20'));
  assert.ok(helpShell.includes('og:title" content="Help · StayInKo"'));
  assert.ok(!helpShell.includes('chatgpt.site'));
  assert.ok(read('dist/index.html').includes('app.js?v=71'));
  assert.ok(read('dist/property/index.html').includes('app.js?v=71'));
  assert.ok(read('dist/service-worker.js').includes('stayinko-v83'));
});
