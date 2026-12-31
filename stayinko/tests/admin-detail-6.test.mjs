import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const ui = read('../dist/admin-review.js');
const trade = read('../dist/trade-flow.js');
const sql = read('../supabase/migrations/20261231100000_helper_rejection_reason.sql');

test('new pending helper can be rejected, with a reason', () => {
  assert.doesNotMatch(ui, /state === 'pending' && !r\.raw\.verified/);
  assert.match(ui, /busy \|\| r\.state === 'rejected'/);
  assert.match(ui, /askReason/);
  assert.match(ui, /p_reason: reason/);
  assert.match(ui, /반려 사유: \$\{r\.rejection_reason\}/);
});

test('rejection reason migration is additive and operator-only', () => {
  assert.match(sql, /add column if not exists review_status/);
  assert.match(sql, /add column if not exists rejection_reason/);
  assert.match(sql, /p_reason text default null/);
  assert.match(sql, /review_status = case when p_approve then 'approved' else 'rejected' end/);
  assert.match(sql, /revoke all on function public\.operator_review_helper\(uuid, boolean, text\)\s*\n?\s*from public, anon/);
  assert.match(sql, /revoke all on function public\.operator_helper_applications\(\) from public, anon/);
  assert.doesNotMatch(sql, /drop table|delete from/i);
  // Reapplying (editing own profile after rejection) returns to pending.
  assert.match(sql, /old\.review_status = 'rejected'/);
  assert.match(sql, /new\.review_status := 'pending'/);
});

test('applicant sees rejection reason and reapply guidance', () => {
  assert.match(trade, /profile\.review_status === 'rejected'/);
  assert.match(trade, /return 'rejected'/);
  assert.match(trade, /Your helper application was not approved\./);
  assert.match(trade, /submit the form again to reapply/);
  assert.match(trade, /Reapply as a helper/);
  assert.match(read('../dist/language.js'), /헬퍼 재신청하기/);
});

test('pending reports are pending, not processed', () => {
  assert.match(ui, /r\.decision && r\.decision !== 'pending' \? 'approved' : 'pending'/);
  assert.match(ui, /pending: '검토 대기'/);
});

test('success notice survives remount; double clicks are locked', () => {
  assert.match(ui, /mountAdminReview\(container, client, status, notice = ''\)/);
  assert.match(ui, /status\.textContent = notice/);
  assert.match(ui, /state\.busy\.has\(r\.id\)/);
  assert.match(ui, /state\.bulkBusy/);
  // Bulk keeps going past failures and reports both counts.
  assert.match(ui, /if \(await reviewHelper\(r\.id, approveFlag, reason\)\) done\+\+; else failed\+\+/);
  assert.match(ui, /명은 실패했습니다/);
});

test('RPC errors are shown as failures, never as zero or all-clear', () => {
  assert.match(ui, /sectionErrors/);
  assert.match(ui, /sectionErrors\.summary \? '—'/);
  assert.match(ui, /0건이 아니라 조회 실패입니다/);
  assert.match(ui, /이상 신호를 불러오지 못했습니다\. 이상이 없다는 뜻이 아닙니다/);
  assert.match(ui, /이용 통계를 불러오지 못했습니다/);
});

test('rows link into the existing processing queues', () => {
  assert.match(ui, /\/operator\/\?queue=reviews/);
  assert.match(ui, /\/operator\/\?queue=reports/);
  assert.match(ui, /&report=\$\{encodeURIComponent\(r\.id\)\}/);
  assert.match(ui, /\/operator\/\?queue=help/);
});

test('empty state resets filters; tab switch and sort reset paging', () => {
  assert.match(ui, /검색·필터 초기화/);
  assert.match(ui, /function switchTab/);
  assert.match(ui, /state\.selected\.clear\(\);\s*\n\s*resetFilters\(\)/);
  assert.match(ui, /v => \{ state\.sort = v; state\.page = 1;/);
});

test('status codes are shown with Korean labels', () => {
  for (const s of ['임시 저장', '허위 방 글', '선입금 요구', '숨김 처리',
    '예약 요청', '공항 픽업', '헬퍼 연결됨', '검증 대기', '반려됨'])
    assert.ok(ui.includes(s), s);
});

test('checkbox touch target is 44px; bulk approve skips approved helpers', () => {
  const css = read('../dist/design-system.css');
  assert.match(css, /\.admin-check\{[^}]*min-width:44px;min-height:44px/);
  assert.match(ui, /approvable = chosen\.filter\(r => r\.state !== 'approved'\)/);
  assert.match(ui, /approveFlag \? r\.state !== 'approved' : r\.state !== 'rejected'/);
});

test('cache versions bumped', () => {
  assert.match(read('../dist/index.html'), /design-system\.css\?v=21/);
  assert.match(read('../dist/operator/index.html'), /design-system\.css\?v=21/);
  assert.match(read('../dist/service-worker.js'), /stayinko-v84/);
});
