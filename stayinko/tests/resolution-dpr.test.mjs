import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { withBaseSrcset } from '../dist/base-path.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const dist = new URL('../dist/', import.meta.url);

function htmlFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) return htmlFiles(url);
    return entry.name.endsWith('.html') ? [url] : [];
  });
}

test('resolution: srcset variants exist and are smaller than originals', () => {
  const variants = [
    'redesign-hero-seoul-480.svg', 'redesign-hero-seoul-768.svg',
    'redesign-room-seoul-480.svg', 'redesign-room-seoul-768.svg',
    'redesign-help-street-360.svg', 'redesign-help-street-540.svg',
    'generated-neighborhood-480.svg', 'generated-neighborhood-800.svg',
    'home-korea-explore-500.svg', 'home-korea-explore-1000.svg',
    'community-life-explore-500.svg', 'community-life-explore-1000.svg',
    'city-seoul-320.svg', 'city-seoul-480.svg',
    'city-busan-320.svg', 'city-busan-480.svg',
    'stayinko-logo-296.svg', 'stayinko-logo-444.svg',
  ];
  for (const file of variants) {
    const url = new URL('assets/' + file, dist);
    assert.ok(existsSync(url), file);
    assert.match(readFileSync(url, 'utf8'), /^<svg[^>]+width="\d+"/, file);
  }
  const heroSmall = statSync(new URL('assets/redesign-hero-seoul-480.svg', dist)).size;
  const heroFull = statSync(new URL('assets/redesign-hero-seoul.svg', dist)).size;
  assert.ok(heroSmall < heroFull / 3, 'phone hero variant is much smaller');
});

test('resolution: app renders srcset/sizes for known local images', () => {
  const app = read('../dist/app.js');
  assert.match(app, /responsiveVariants/);
  assert.match(app, /function srcsetAttrs/);
  assert.match(app, /srcsetAttrs\('\/assets\/redesign-hero-seoul\.svg','100vw'\)/);
  assert.match(app, /fetchpriority="high"/);
});

test('resolution: srcset keeps the deploy base path (no 404 photos)', () => {
  // GitHub Pages 하위 경로에서는 srcset 후보에도 /stayinko/가 붙어야 한다.
  assert.equal(
    withBaseSrcset('/assets/redesign-hero-seoul-480.svg 480w, /assets/redesign-hero-seoul.svg 1152w', '/stayinko'),
    '/stayinko/assets/redesign-hero-seoul-480.svg 480w, /stayinko/assets/redesign-hero-seoul.svg 1152w',
  );
  assert.equal(withBaseSrcset('/stayinko/assets/a.svg 480w', '/stayinko'), '/stayinko/assets/a.svg 480w');
  assert.equal(withBaseSrcset('assets/a.svg 480w', '/stayinko'), 'assets/a.svg 480w');
  assert.equal(withBaseSrcset('/assets/a.svg 480w', ''), '/assets/a.svg 480w');
  const app = read('../dist/app.js');
  assert.match(app, /const dir = withBase\(clean\.slice/);
  const basePath = read('../dist/base-path.js');
  assert.match(basePath, /img\[srcset\]/);
  assert.match(basePath, /link\[imagesrcset\]/);
});

test('resolution: every page has cover viewport and PNG apple icon', () => {
  for (const url of htmlFiles(dist)) {
    const html = readFileSync(url, 'utf8');
    assert.match(html, /name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"/, url.pathname);
    assert.doesNotMatch(html, /user-scalable=no|maximum-scale/, url.pathname);
  }
  const index = read('../dist/index.html');
  assert.match(index, /apple-touch-icon" sizes="180x180" href="assets\/app-icon-192\.png"/);
  assert.match(index, /rel="preload" as="image"[^>]+imagesrcset=/);
});

test('resolution: manifest icons and retina CSS', () => {
  const manifest = JSON.parse(read('../dist/manifest.webmanifest'));
  assert.deepEqual(manifest.icons.map(icon => icon.sizes), ['192x192', '512x512', '512x512']);
  assert.equal(manifest.icons[0].type, 'image/png');
  const css = read('../dist/design-system.css');
  assert.match(css, /-webkit-font-smoothing:antialiased/);
  assert.match(css, /image-set\(url\("assets\/stayinko-logo-296\.svg"\) 1x/);
  assert.match(css, /@media \(min-resolution:2dppx\)/);
  const style = read('../dist/style.css');
  assert.match(style, /image-set\(url\('assets\/home-korea-explore-500\.svg'\) 1x/);
});
