import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL('../'+p, import.meta.url),'utf8');
const app = read('dist/app.js'), alerts = read('dist/member-alerts.js'),
  profile = read('dist/member-profile.js'), lang = read('dist/language.js'),
  css = read('dist/design-system.css'), sw = read('dist/service-worker.js'),
  index = read('dist/index.html');
test('composer image preview with remove',()=>{
  assert.match(app,/data-media-preview/);
  assert.match(app,/renderMediaPreview/);
  assert.match(app,/createObjectURL/);
  assert.match(app,/new DataTransfer/);
});
test('notification center filter',()=>{
  assert.match(alerts,/alertFilter/);
  assert.match(alerts,/No unread notifications/);
  assert.match(alerts,/Mark all as read/);
});
test('profile completeness and city setting',()=>{
  assert.match(profile,/profileCompleteness/);
  assert.match(profile,/mountProfileCompleteness/);
  assert.match(profile,/stayinko-my-city/);
  assert.match(app,/data-my-city-setting/);
  assert.doesNotMatch(app,/data-profile-completeness/);
});
test('korean translations and cache bump',()=>{
  for (const k of ['Profile completeness','No unread notifications.','Save city'])
    assert.ok(lang.includes(k), k);
  assert.match(css,/media-preview/);
  assert.match(sw,/stayinko-v75/);
  assert.match(index,/app\.js\?v=63/);
});
