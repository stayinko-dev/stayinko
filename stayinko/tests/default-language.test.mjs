import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resolveLanguage} from '../dist/language.js';

// Foreigner-facing app: first visit (no saved choice) starts in English,
// even on a Korean browser. A saved choice is always respected.
test('default language is English, saved choice wins', () => {
  assert.equal(resolveLanguage(null, 'ko-KR'), 'en');
  assert.equal(resolveLanguage(undefined, 'ko-KR'), 'en');
  assert.equal(resolveLanguage('', 'en-US'), 'en');
  assert.equal(resolveLanguage('ko', 'en-US'), 'ko');
  assert.equal(resolveLanguage('en', 'ko-KR'), 'en');
});
