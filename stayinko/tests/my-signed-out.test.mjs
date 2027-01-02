import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL('../'+path, import.meta.url), 'utf8');

test('signed-out My shows login/signup guidance instead of account controls', async () => {
  const app = await read('dist/app.js');
  const my = app.slice(app.indexOf('function myPage()'), app.indexOf('function deleteAccountPage()'));
  // Account controls render only after sign-in is confirmed (not while unknown).
  assert.match(my, /const isMember = signedIn === true;/);
  assert.match(my, /const memberMenu = !isMember \? guestGuide :/);
  assert.match(my, /Log in to see your activities/);
  assert.match(my, /link\('\/login\/',t\('Log in'\)\)/);
  assert.match(my, /link\('\/signup\/',t\('Create account'\),'outline'\)/);
  // Edit profile / change password / delete account live inside memberMenu.
  const member = my.slice(my.indexOf('const memberMenu'), my.indexOf('const privacyMenu'));
  for (const label of ['Edit profile','Change password','Delete account','Blocked members']) {
    if (label === 'Blocked members') continue;
    assert.equal(member.includes(label), true, label);
  }
  const privacy = my.slice(my.indexOf('const privacyMenu'), my.indexOf('return section'));
  assert.match(privacy, /!isMember \? '' :/);
  assert.equal(privacy.includes('Blocked members'), true);
  // Header edit-profile link is member-only too.
  assert.match(my, /isMember \? `<a class="my-edit-profile"/);
});

test('delete-account form stays hidden until a session is confirmed', async () => {
  const app = await read('dist/app.js');
  const mod = await read('dist/account-deletion.js');
  assert.match(app, /data-delete-account-form hidden/);
  assert.match(mod, /form\.hidden = false;/);
  assert.ok(mod.indexOf("location.assign(withBase('/login/?next=/delete-account/'))")
    < mod.indexOf('form.hidden = false;'));
});
