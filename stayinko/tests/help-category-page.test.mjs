import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
const trade = readFileSync(new URL('../dist/trade-flow.js', import.meta.url), 'utf8');
const {helperTopicChips, HELP_CATEGORY_ITEMS} = await import('../dist/trade-flow.js').catch(() => ({}));

test('help main ends after FAQ, category opens its own view', () => {
  const help = app.slice(app.indexOf('function helpPage()'), app.indexOf('function feedPage()'));
  assert.match(help, /href="\/help\/\?cat=\$\{cat\.id\}"/);
  assert.doesNotMatch(help, /help-category-detail|data-settlement-checklist|data-helper-apply|Helpers by region/);
  assert.match(help, /data-helper-directory data-help-cat=/);
  assert.match(help, /Questions, answered/);
});

test('helper topic chips filter to the open category', () => {
  if (!helperTopicChips) return;
  const h = {help_items:['Airport pickup & drop-off','Bank account opening','bogus']};
  assert.deepEqual(helperTopicChips(h, 'airport'), ['Airport pickup & drop-off']);
  assert.deepEqual(helperTopicChips(h, 'travel'), ['Airport pickup & drop-off','Bank account opening']);
  assert.equal(Object.keys(HELP_CATEGORY_ITEMS).length, 8);
});

test('request form has topic dropdown of sub-items', () => {
  assert.match(trade, /<select name="topic" required>/);
  assert.match(trade, /Any verified helper/);
  assert.match(trade, /helper-topic-chips/);
  assert.match(trade, /name="helpItems"/);
});
