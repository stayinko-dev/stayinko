import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('my cleanup: no MCP, nothing below app version, write post label, equal bottom tabs, fonts',()=>{
 const app=read('dist/app.js'), css=read('dist/design-system.css');
 const my=app.slice(app.indexOf('function myPage()'),app.indexOf('function comingSoon()'));
 assert.ok(!my.includes('MCP connection'));
 assert.ok(my.trimEnd().endsWith('</nav>`);\n}'));
 assert.ok(app.includes("+ ${t('Write a post')}"));
 assert.ok(css.includes('.bottom-header-bar .primary-nav{grid-template-columns:repeat(4,minmax(0,1fr))!important'));
 assert.ok(css.includes('html[lang="ja"]')&&css.includes('Noto Serif TC'));
 assert.ok(my.includes('data-account-deletion')&&!my.includes('data-account-deletion hidden'));
});
