import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {boardTabs,matchesBoard,normalizeCommunityCategory} from '../dist/community-layout.js';

test('community board: food/places/sharing/beauty, help and rooms hidden',()=>{
  assert.deepEqual(boardTabs.map(([cat])=>cat),['food','places','sharing','beauty']);
  assert.equal(normalizeCommunityCategory('housing'),null);
  assert.equal(normalizeCommunityCategory('help-wanted'),'food');
  assert.equal(normalizeCommunityCategory('question'),'food');
  assert.equal(normalizeCommunityCategory('travel'),'places');
  assert.equal(normalizeCommunityCategory(null),'food');
  assert.ok(!matchesBoard({post_details:{kind:'request'}},'food'));
  assert.ok(matchesBoard({post_details:{kind:'general'},topic:'Korea memory'},'places'));
  assert.ok(!matchesBoard({post_details:{kind:'room'}},'food'));
});

test('shell bottom Home/Help/Community/My only',()=>{
  const pages=readdirSync(new URL('../dist/',import.meta.url),{recursive:true})
    .filter(name=>String(name).endsWith('index.html'));
  let checked=0;
  for (const name of pages) {
    const html=readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');
    if (!html.includes('primary-nav')) continue;
    checked++;
    assert.ok(!html.includes('class="top-nav"'),name+' duplicate top menu');
    const bottom=html.match(/<nav class="primary-nav"[\s\S]*?<\/nav>/)[0];
    for (const label of ['Home','Help','Community','My']) assert.ok(bottom.includes('>'+label+'<'),name+' '+label);
    for (const banned of ['Explore by city','Become a Host','List your home','Browse housing','Plan your stay','Busan','My Profile','menu-panel'])
      assert.ok(!html.includes(banned),name+' still has '+banned);
  }
  assert.ok(checked>=20);
});

test('board page has four category tabs and in-list write button',()=>{
  const app=readFileSync(new URL('../dist/app.js',import.meta.url),'utf8');
  for (const cat of ['food','places','sharing','beauty'])
    assert.ok(app.includes('cat='+cat+'&compose='),cat);
  assert.match(app,/board-write/);
  assert.ok(!app.includes('data-help-view'));
  assert.ok(!app.includes('Help Wanted'));
  assert.ok(!app.includes('Help Offered'));
});

test('mobile header fits logo, language, auth links and icons in one line',()=>{
  const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
  assert.match(css,/\.header-logo,\.main-layout \.header-logo\{width:68px;flex:none\}/);
  assert.match(css,/\.header-icon\{width:30px;height:44px\}/);
  assert.match(css,/\.home-language-toggle\{font-size:\.75rem/);
  assert.match(css,/\.home-auth-link\{font-size:\.7rem/);
});

test('footer has small admin login link to existing operator login only',()=>{
  const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
  const footer=html.match(/<footer>[\s\S]*<\/footer>/)[0];
  assert.match(footer,/class="footer-admin-login" href="operator\/login">Admin login</);
  assert.ok(!html.split('<footer>')[0].includes('Admin login'));
  const lang=readFileSync(new URL('../dist/language.js',import.meta.url),'utf8');
  assert.match(lang,/'Admin login':'관리자 로그인'/);
  assert.match(lang,/footer-admin-login.*관리자 로그인.*Admin login/);
});

test('menus English by default, Korean in Korean mode; background white',()=>{
  const lang=readFileSync(new URL('../dist/language.js',import.meta.url),'utf8');
  for(const pair of ["'Home':'홈'","'Help':'도움'","'Community':'커뮤니티'","'My':'마이'",'"Food":"맛집"','"Places":"명소"','"Sharing":"나눔"','"Beauty":"뷰티"'])
    assert.ok(lang.includes(pair),pair);
  const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
  assert.match(css,/--bg:#FFFFFF/);
  // 리뉴얼 홈 히어로는 크림 그라데이션(#FFF7ED)을 의도적으로 쓴다 (PR #125).
});

test('menu appears once: no left explore menu, bottom bar aligned to content column',()=>{
  const html=readFileSync(new URL('../dist/index.html',import.meta.url),'utf8');
  assert.ok(!html.includes('Explore StayInKo'));
  const css=readFileSync(new URL('../dist/style.css',import.meta.url),'utf8');
  assert.ok(css.includes('Desktop bottom bar alignment'));
});
