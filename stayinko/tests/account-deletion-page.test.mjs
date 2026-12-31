import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
const mod=readFileSync(new URL('../dist/account-deletion.js',import.meta.url),'utf8');
test('delete account goes to its own page asking the reason',()=>{
  assert.match(app,/myRow\('\/delete-account\/',icons\.lock,'Delete account'\)/);
  assert.match(app,/'\/delete-account': deleteAccountPage/);
  assert.match(app,/Why are you deleting your account\?/);
  assert.ok(existsSync(new URL('../dist/delete-account/index.html',import.meta.url)));
});
test('my page has no white request-deletion button',()=>{
  assert.doesNotMatch(app,/Request account deletion/);
  assert.doesNotMatch(app,/id="my-delete-account"/);
});
test('reason is sent to the deletion RPC and login keeps base path',()=>{
  assert.match(mod,/request_account_deletion_with_reason/);
  assert.match(mod,/withBase\('\/login\/\?next=\/delete-account\/'\)/);
});
