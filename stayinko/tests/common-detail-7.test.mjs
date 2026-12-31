import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const LIVE = 'https://stayinko-dev.github.io/stayinko';

test('all shells share one cache version set and no stale domains', () => {
  const dist = new URL('../dist/', import.meta.url);
  const shells = [];
  const walk = dir => {
    for (const e of readdirSync(dir,{withFileTypes:true})) {
      if (e.isDirectory()) walk(new URL(e.name+'/',dir));
      else if (e.name === 'index.html') shells.push(new URL(e.name,dir));
    }
  };
  walk(dist);
  const versions = new Set();
  for (const shell of shells) {
    const html = readFileSync(shell,'utf8');
    assert.doesNotMatch(html,/stayinko\.pages\.dev|chatgpt\.site/,shell.pathname);
    const m = html.match(/style\.css\?v=(\d+).*design-system\.css\?v=(\d+).*app\.js\?v=(\d+)/s);
    if (m) versions.add(m.slice(1).join('/'));
  }
  assert.equal(versions.size,1,[...versions].join(','));
});

test('SEO, sitemap, robots and QR all point at the live site', () => {
  for (const p of ['../dist/index.html','../dist/sitemap.xml','../dist/robots.txt','../dist/app.js']) {
    assert.doesNotMatch(read(p),/stayinko\.pages\.dev|chatgpt\.site/,p);
  }
  assert.ok(read('../dist/sitemap.xml').includes(LIVE+'/help/'));
  assert.ok(read('../dist/robots.txt').includes('Sitemap: '+LIVE+'/sitemap.xml'));
  assert.ok(read('../dist/help/index.html').includes('rel="canonical" href="'+LIVE+'/help/"'));
  assert.ok(read('../dist/community/index.html').includes('rel="canonical" href="'+LIVE+'/community/"'));
});

test('private shells are noindex without canonical', () => {
  for (const page of ['my','login','signup','alerts','messages','profile','direct-messages','host']) {
    const html = read(`../dist/${page}/index.html`);
    assert.match(html,/name="robots" content="noindex"/,page);
    assert.doesNotMatch(html,/rel="canonical"/,page);
  }
});

test('edge functions allow the live origin', () => {
  for (const fn of ['ai-ask','mcp']) {
    assert.ok(read(`../supabase/functions/${fn}/index.ts`).includes("'https://stayinko-dev.github.io'"),fn);
  }
});

test('service worker precaches fx.js and cache version is bumped', () => {
  const sw = read('../dist/service-worker.js');
  assert.ok(sw.includes("'/fx.js'"));
  assert.match(sw,/CACHE_VERSION = 'stayinko-v85'/);
});

test('badge anchors to its tab and header icons keep 44px targets', () => {
  const css = read('../dist/design-system.css');
  assert.match(css,/\.primary-nav a\{position:relative\}/);
  assert.match(css,/@media\(max-width:640px\)\{\.header-icon\{width:44px;height:44px\}\}/);
});

test('drawer/lightbox share dialog focus handling, dropdown Escape refocuses', () => {
  const app = read('../dist/app.js');
  assert.ok(app.includes('openDialog(document.getElementById(opener.dataset.openDialog), opener)'));
  assert.ok(app.includes('openDialog(box, photo)'));
  assert.ok(app.includes("menu.querySelector('summary')?.focus()"));
  assert.ok(app.includes("tabPath[item.dataset.nav] === path ? 'page' : 'location'"));
});
