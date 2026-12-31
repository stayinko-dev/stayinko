import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

test('operator verification is gated by help_operators RPCs', () => {
  const sql = read('../supabase/migrations/20261230050000_operator_helper_review.sql');
  assert.match(sql, /help_operators/);
  assert.match(sql, /operator_review_helper/);
  assert.match(sql, /42501/);
  const ui = read('../dist/admin-review.js');
  assert.match(ui, /operator_helper_applications/);
  assert.match(ui, /operator_listing_queue/);
  assert.match(read('../dist/help-operator.js'), /queue=verify/);
});

test('PWA precaches new modules and manifest has a PNG icon', () => {
  const sw = read('../dist/service-worker.js');
  for (const file of ['admin-review.js', 'trade-flow.js', 'design-system.css']) {
    assert.ok(sw.includes(file), file);
  }
  const manifest = JSON.parse(read('../dist/manifest.webmanifest'));
  assert.ok(manifest.icons.some(icon => icon.type === 'image/png'));
  assert.equal(manifest.display, 'standalone');
});

test('SEO uses absolute live URLs and sitemap exists', () => {
  const html = read('../dist/index.html');
  assert.match(html, /rel="canonical" href="https:\/\/stayinko-dev\.github\.io\/stayinko\/"/);
  assert.match(html, /og:image" content="https:\/\/stayinko-dev\.github\.io/);
  assert.match(read('../dist/sitemap.xml'), /stayinko-dev\.github\.io\/stayinko\/help\//);
  assert.match(read('../dist/robots.txt'), /Sitemap: https:\/\/stayinko-dev\.github\.io/);
});

test('new-screen strings have Korean translations', () => {
  const language = read('../dist/language.js');
  for (const key of ['My help requests', 'Send help request', 'Welcome to your stay', 'Verified helpers']) {
    assert.ok(language.includes(`'${key}':`) || language.includes(`"${key}":`), key);
  }
});
