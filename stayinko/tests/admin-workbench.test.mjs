import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('admin workbench: stats, tabs, search, filter, sort, paging, bulk', () => {
  const ui = read('../dist/admin-review.js');
  for (const s of ['operator_admin_summary','operator_booking_queue','operator_content_reports',
    'operator_help_requests','admin-stat-card','admin-table','PAGE_SIZE','bulkReview',
    'admin-skeleton','조건에 맞는 항목이 없습니다','type = \'date\''])
    assert.ok(ui.includes(s), s);
  assert.match(ui, /Ant Design/);
  assert.doesNotMatch(ui, /from 'react'|from "antd"/);
});

test('admin RPC migration is operator-only additive', () => {
  const sql = read('../supabase/migrations/20261231090000_operator_admin_table.sql');
  assert.match(sql, /operator_admin_summary/);
  assert.match(sql, /operator_booking_queue/);
  assert.match(sql, /is_stayinko_operator\(\)/);
  assert.match(sql, /42501/);
  assert.match(sql, /revoke all .* from public, anon/);
  assert.doesNotMatch(sql, /drop table|delete from/i);
});

test('cache versions bumped', () => {
  assert.match(read('../dist/index.html'), /design-system\.css\?v=12/);
  assert.match(read('../dist/service-worker.js'), /stayinko-v73/);
  assert.match(read('../dist/language.js'), /관리자 워크벤치/);
});
