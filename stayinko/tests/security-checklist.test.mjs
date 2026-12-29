import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('edge functions restrict CORS to an origin allowlist', () => {
  for (const fn of ['ai-ask', 'mcp']) {
    const src = read(`../supabase/functions/${fn}/index.ts`);
    assert.ok(!/allow-origin['"]?:\s*['"]\*['"]/i.test(src), `${fn} must not allow any origin`);
    assert.ok(src.includes('https://stayinko.github.io'), `${fn} allows the site origin`);
    assert.ok(src.includes('ALLOWED_ORIGINS'), `${fn} uses an allowlist`);
  }
});

test('dependabot covers npm and github-actions', () => {
  const yml = read('../../.github/dependabot.yml');
  assert.ok(yml.includes('package-ecosystem: "npm"'));
  assert.ok(yml.includes('directory: "/stayinko"'));
  assert.ok(yml.includes('package-ecosystem: "github-actions"'));
});

test('gitleaks workflow is read-only and redacts findings', () => {
  const yml = read('../../.github/workflows/gitleaks.yml');
  assert.ok(yml.includes('permissions:\n  contents: read'));
  assert.ok(yml.includes('--redact'));
  assert.ok(!yml.includes('pull_request_target'));
});
