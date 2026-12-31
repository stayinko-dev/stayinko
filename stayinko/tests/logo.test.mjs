import assert from 'node:assert/strict';
import {readFile, readdir} from 'node:fs/promises';
import test from 'node:test';

const read = path => readFile(new URL('../'+path, import.meta.url), 'utf8');

test('stayinko logo replaces header, favicon, app icon and OG image', async () => {
  const logo = await read('dist/assets/stayinko-logo.svg');
  assert.match(logo, /aria-label="stayinko"/);
  assert.match(logo, /data:image\/webp;base64,/);
  const css = await read('dist/design-system.css');
  assert.match(css, /stayinko-logo\.svg\?v=30/);
  assert.match(css, /\.header-logo \.brand-dot,\.header-logo \.brand-wordmark\{display:none!important\}/);
  const index = await read('dist/index.html');
  assert.match(index, /rel="icon" href="assets\/app-icon\.svg\?v=30"/);
  assert.match(index, /apple-touch-icon" href="assets\/app-icon\.svg\?v=30"/);
  assert.match(index, /og-cover\.svg\?v=30/);
  assert.match(index, /design-system\.css\?v=30/);
  const manifest = JSON.parse(await read('dist/manifest.webmanifest'));
  assert.ok(manifest.icons.every(icon => icon.src.endsWith('.svg')));
  const sw = await read('dist/service-worker.js');
  assert.match(sw, /stayinko-v94/);
  assert.match(sw, /stayinko-logo\.svg/);
});
