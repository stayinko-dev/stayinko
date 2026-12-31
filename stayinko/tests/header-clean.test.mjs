import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const dist=new URL('../dist/',import.meta.url);
const htmlFiles=[];
const walk=dir=>{for(const e of readdirSync(dir,{withFileTypes:true})){const p=new URL(e.name+(e.isDirectory()?'/':''),dir);if(e.isDirectory())walk(p);else if(e.name.endsWith('.html'))htmlFiles.push(p);}};
walk(dist);

test('top header has logo, bell, login, signup and no hamburger',()=>{
  let checked=0;
  for(const file of htmlFiles){
    if(file.pathname.includes('/operator/')) continue;
    const html=readFileSync(file,'utf8');
    if(!html.includes('header-actions')) continue;
    checked++;
    const actions=html.match(/<div class="header-actions">.*?<\/div>/s)[0];
    assert.equal((actions.match(/header-icon/g)||[]).length,1,file.pathname);
    assert.ok(actions.includes('popovertarget="notifications-panel"'));
    assert.ok(!actions.includes('header-account-panel'));
    assert.ok(!actions.includes('Search')&&!actions.includes('Messages'));
    assert.ok(actions.includes('data-header-auth')&&actions.includes('header-login')&&actions.includes('header-signup'));
    assert.ok(actions.indexOf('notifications-panel')<actions.indexOf('data-header-auth'));
    assert.ok(!html.includes('header-account-panel'));
  }
  assert.ok(checked>=19);
  const app=readFileSync(new URL('app.js',dist),'utf8');
  assert.ok(app.includes('guest.hidden = signedIn'));
  assert.ok(app.includes('topAuth.hidden = signedIn'));
  assert.ok(!app.includes('bar.append(actions)'));
  assert.ok(app.includes('client.auth.signOut()'));
  assert.ok(!app.includes('showInHeader:true'));
  const css=readFileSync(new URL('style.css',dist),'utf8');
  assert.ok(css.includes('.menu-links[hidden]{display:none}'));
});
