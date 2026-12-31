import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../dist/design-system.css', import.meta.url), 'utf8');
const trade = readFileSync(new URL('../dist/trade-flow.js', import.meta.url), 'utf8');
const language = readFileSync(new URL('../dist/language.js', import.meta.url), 'utf8');

test('help page has 8 glass categories in a 4x2 grid', () => {
  for (const title of ['AIRPORT & ARRIVAL','VISA & GOVERNMENT','MEDICAL & HEALTHCARE',
    'HOUSING & LIVING','CAMPUS & STUDENT LIFE','DAILY LIFE & LOCAL HELP',
    'TRAVEL & EXPERIENCE','ALL-IN-ONE PACKAGE'])
    assert.ok(app.includes(title), title);
  assert.ok(app.includes('help-glass-grid'));
  assert.ok(css.includes('grid-template-columns:repeat(4,minmax(0,1fr))'));
  assert.ok(css.includes('backdrop-filter:blur(14px)'));
});

test('selecting a category shows sub-items linked to the helper request preset', () => {
  assert.ok(app.includes('selectedCat.items.map'));
  assert.ok(app.includes('#verified-helpers'));
  assert.ok(trade.includes('helpPresetFromSearch'));
  assert.ok(trade.includes("package:'settlement'"));
});

test('category items are translated ko/ja/zh', () => {
  assert.ok(language.includes('공항 픽업 및 샌딩'));
  assert.ok(language.includes('空港送迎'));
  assert.ok(language.includes('机场接送'));
  assert.ok(language.includes('전담 HELPER 배정'));
});
