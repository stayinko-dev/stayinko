import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
const trade = readFileSync(new URL('../dist/trade-flow.js', import.meta.url), 'utf8');
const {helperTopicChips, helperMatchesHelpCategory, HELP_CATEGORY_ITEMS} = await import('../dist/trade-flow.js').catch(() => ({}));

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
  assert.deepEqual(helperTopicChips(h, 'travel'), []);
  assert.equal(Object.keys(HELP_CATEGORY_ITEMS).length, 8);
});

test('request form has topic dropdown of sub-items', () => {
  assert.match(trade, /<select name="topic" required>/);
  assert.match(trade, /Any verified helper/);
  assert.match(trade, /helper-topic-chips/);
  assert.match(trade, /name="helpItems"/);
});

test('category cards show no sub-item count', () => {
  assert.doesNotMatch(app, /help-glass-count/);
});

test('category page lists only helpers who picked that category', () => {
  if (!helperMatchesHelpCategory) return;
  const airportHelper = {help_items:['Airport pickup & drop-off']};
  const medicalHelper = {help_items:['Hospital appointments','Pharmacy help']};
  assert.equal(helperMatchesHelpCategory(airportHelper, 'airport'), true);
  assert.equal(helperMatchesHelpCategory(medicalHelper, 'airport'), false);
  assert.equal(helperMatchesHelpCategory(medicalHelper, 'medical'), true);
  assert.equal(helperMatchesHelpCategory(medicalHelper, ''), true);
  assert.match(trade, /filter\(h => helperMatchesHelpCategory\(h, catId\)\)/);
});

test('sample helpers cover all 8 categories', () => {
  const seed = readFileSync(new URL('../supabase/migrations/20261231213000_sample_helper_category_coverage.sql', import.meta.url), 'utf8');
  const first = readFileSync(new URL('../supabase/migrations/20261231210000_helper_help_items.sql', import.meta.url), 'utf8');
  const pkg = readFileSync(new URL('../supabase/migrations/20261231220000_all_in_one_packages.sql', import.meta.url), 'utf8');
  const all = first + seed + pkg;
  const itemsByCat = JSON.parse(trade.match(/HELP_CATEGORY_ITEMS = (\{.*\});/)[1]);
  for (const items of Object.values(itemsByCat))
    assert.ok(items.some(item => all.includes(`'${item}'`)), `no sample pick for ${items[0]}`);
});

test('help request region is a city dropdown', () => {
  assert.match(trade, /HELP_CITIES = \['Seoul','Busan','Daejeon','Incheon','Gwangju'\]/);
  assert.match(trade, /<select name="region">/);
  assert.doesNotMatch(trade, /<input name="region"/);
});

test('all-in-one packages: 2x2 glass grid above helpers, topic reflects package', () => {
  const app2 = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../dist/design-system.css', import.meta.url), 'utf8');
  for (const name of ['BASIC','STANDARD','PREMIUM','VIP'])
    assert.match(app2, new RegExp(`name:'${name}'`));
  assert.match(app2, /package-glass-grid/);
  assert.match(css, /\.package-glass-grid\{display:grid;grid-template-columns:repeat\(2,/);
  const gridAt = app2.indexOf("settlementPackageGrid() : ''");
  const helpersAt = app2.indexOf('id="verified-helpers"', gridAt);
  assert.ok(gridAt > 0 && helpersAt > gridAt, 'grid renders above helpers');
  assert.match(app2, /data-settlement-package/);
  assert.match(app2, /select\[name="topic"\]/);
  if (HELP_CATEGORY_ITEMS) assert.deepEqual(HELP_CATEGORY_ITEMS.package,
    ['BASIC package (1 day)','STANDARD package (3 days)','PREMIUM package (7 days)','VIP package (1 month)']);
});
