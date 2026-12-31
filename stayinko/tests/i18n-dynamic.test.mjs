import assert from 'node:assert/strict';
import fs from 'node:fs';
import {phrase} from '../dist/language.js';
import {curatedTranslation} from '../dist/post-translation.js';
// helper card dynamic fields
for (const lang of ['ko','ja','zh']) {
  for (const key of ['No reviews yet','View helper profile','Languages','Help categories','Hourly rate','Available weekdays','Monday','Airport pickup help','Seoul','en','ko','Request this helper','Sample Helper Mina'])
    assert.notEqual(phrase(key,lang),key,`${lang} missing ${key}`);
  assert.ok(phrase('Sample profile for preview only. I help new students in Seoul with ARC, bank account, SIM card and first-week settlement.',lang).length>10);
  assert.notEqual(phrase('[Sample] Winter coat swap before leaving Korea',lang),'[Sample] Winter coat swap before leaving Korea');
}
assert.equal(curatedTranslation('Leaving in February and my warm winter coat will not fit in my suitcase. Would love to pass it to a new student arriving for spring.','ko'),'2월에 귀국하는데 따뜻한 겨울 코트가 캐리어에 안 들어가요. 봄에 새로 오는 학생에게 물려주고 싶어요.');
// every t('...') key in dist modules has ko/ja/zh
const dir=new URL('../dist/',import.meta.url);
const keys=new Set();
for (const f of fs.readdirSync(dir).filter(f=>f.endsWith('.js'))) {
  const s=fs.readFileSync(new URL(f,dir),'utf8');
  for (const m of s.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'\s*\)/g)) keys.add(m[1].replace(/\\'/g,"'"));
  for (const m of s.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"\s*\)/g)) keys.add(m[1].replace(/\\"/g,'"'));
}
for (const lang of ['ko','ja','zh'])
  for (const k of keys) if (/[A-Za-z]/.test(k)) assert.notEqual(phrase(k,lang),k,`${lang} missing t-key: ${k}`);
console.log('i18n-dynamic ok',keys.size);
