import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {phrase} from '../dist/language.js';

const read = path => readFile(new URL('../'+path, import.meta.url), 'utf8');

function dictionaryKeys(source, start, end) {
  const body = source.slice(source.indexOf(start), source.indexOf(end));
  const keys = [];
  for (const match of body.matchAll(/"((?:[^"\\]|\\.)*)"\s*:|'((?:[^'\\]|\\.)*)'\s*:/g)) {
    const raw = match[1] ?? match[2];
    keys.push(match[1] !== undefined ? JSON.parse('"'+raw+'"') : raw.replaceAll("\\'", "'"));
  }
  return keys;
}

test('ja and zh dictionaries cover every korean key', async () => {
  const source = await read('dist/language.js');
  const ko = dictionaryKeys(source, 'const korean = {', 'const japanese');
  const ja = new Set(dictionaryKeys(source, 'const japanese = {', 'const chinese'));
  const zh = new Set(dictionaryKeys(source, 'const chinese = {', 'const dictionaries'));
  assert.deepEqual(ko.filter(key => !ja.has(key)), []);
  assert.deepEqual(ko.filter(key => !zh.has(key)), []);
});

test('helper card text follows the selected language', () => {
  for (const text of ['No reviews yet', 'View helper profile', 'Request this helper',
    'Monday', 'Paperwork help', 'Seoul', 'Languages', '/hour']) {
    assert.notEqual(phrase(text, 'ja'), text, text);
    assert.notEqual(phrase(text, 'zh'), text, text);
    assert.notEqual(phrase(text, 'ko'), text, text);
  }
});

test('sample post translation is natural, not literal', () => {
  const body = 'Leaving in February and my warm winter coat will not fit in my suitcase. Would love to pass it to a new student arriving for spring.';
  assert.equal(phrase(body, 'ko'),
    '2월에 귀국하는데 따뜻한 겨울 코트가 캐리어에 안 들어가요. 봄에 새로 오는 학생에게 물려주고 싶어요.');
  assert.notEqual(phrase(body, 'ja'), body);
  assert.notEqual(phrase(body, 'zh'), body);
});
