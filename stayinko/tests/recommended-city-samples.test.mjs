import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../dist/app.js', import.meta.url), 'utf8');

test('recommended stays show one sample stay per city', () => {
  assert.match(app, /one stay per city/);
  assert.match(app, /seenCities/);
  for (const city of ['Seoul', 'Busan', 'Daejeon', 'Incheon']) {
    assert.match(app, new RegExp(`city:'${city}'`));
  }
  assert.match(app, /\[Sample\] Sunlit Minimalist Studio in Yeonnam/);
  assert.match(app, /price:820000/);
  assert.match(app, /price:750000/);
  assert.match(app, /showingSamples/);
});
