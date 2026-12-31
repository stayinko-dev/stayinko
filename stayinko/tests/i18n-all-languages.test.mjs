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

test('polysemous terms follow context, not literal translation', () => {
  // 나눔(물건 나눔) vs 공유, 검증(헬퍼 본인확인 vs 숙소 확인), 정착, 보증금
  assert.equal(phrase('Memories', 'ko'), '추억');
  assert.notEqual(phrase('Share & swap', 'zh'), '分享交换');
  assert.match(phrase('Verified helpers', 'ja'), /本人確認/);
  assert.doesNotMatch(phrase('Settlement help', 'ja'), /定住/);
  assert.doesNotMatch(phrase('Deposit', 'ja'), /敷金/);
});

test('no duplicate keys and tone is consistent', async () => {
  const source = await read('dist/language.js');
  for (const [start,end] of [['const korean = {','const japanese'],['const japanese = {','const chinese'],['const chinese = {','const dictionaries']]) {
    const keys = dictionaryKeys(source, start, end);
    assert.equal(new Set(keys).size, keys.length);
  }
  assert.doesNotMatch(source, /あなた/);
  assert.doesNotMatch(source, /您/);
  assert.equal(phrase('Help','ja'), 'サポート'); // tab name kept
  assert.equal(phrase('Airport pickup help','ja'), '空港送迎');
  assert.equal(phrase('Help categories','zh'), '服务类别');
  assert.notEqual(phrase('List a room','ko'), 'List a room');
  assert.notEqual(phrase('Admin access required.','ja'), 'Admin access required.');
});
