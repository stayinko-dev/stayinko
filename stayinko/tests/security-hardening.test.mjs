import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('storage buckets enforce size and mime limits server-side', () => {
  const sql = read('../supabase/migrations/20261230070000_security_hardening.sql');
  for (const bucket of ['community-media', 'housing-documents', 'housing-photos', 'profile-photos']) {
    assert.ok(sql.includes(`'${bucket}'`), `${bucket} limit asserted`);
  }
  assert.match(sql, /file_size_limit/);
  assert.match(sql, /allowed_mime_types/);
  assert.match(sql, /public = false/);
});

test('operator anomaly summary is operator-only and rendered in admin', () => {
  const sql = read('../supabase/migrations/20261230070000_security_hardening.sql');
  assert.match(sql, /operator_anomaly_summary/);
  assert.match(sql, /is_stayinko_operator/);
  assert.match(sql, /revoke all on function public\.operator_anomaly_summary\(\) from public, anon/);
  const admin = read('../dist/admin-review.js');
  assert.match(admin, /operator_anomaly_summary/);
  assert.match(admin, /이상 신호/);
});

test('privacy retention and incident response docs exist', () => {
  assert.match(read('../PRIVACY-RETENTION.ko.md'), /보관 기간/);
  assert.match(read('../INCIDENT-RESPONSE.ko.md'), /사고 대응/);
});
