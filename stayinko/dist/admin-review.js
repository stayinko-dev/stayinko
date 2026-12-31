// Admin workbench: fast find + process. Ant Design / Sesama table patterns
// reimplemented in vanilla JS (static app, no React). Authority is enforced
// server-side (operator RPCs); this screen only renders what RPCs return.
const PAGE_SIZE = 10;
const TABS = [
  ['helpers', '헬퍼'], ['listings', '매물'], ['reports', '신고'],
  ['bookings', '예약'], ['help', '헬프 요청'],
];
// Korean labels for the raw codes the RPCs return, so the operator never
// has to read English status values to decide what to process.
const LISTING_STATUS = {draft: '임시 저장', active: '운영 중', paused: '일시 중지', closed: '종료'};
const REPORT_KIND = {post: '게시물', reply: '댓글', listing: '매물', member: '회원', message: '메시지', room: '방 글'};
const REPORT_REASON = {fake_room: '허위 방 글', prepayment: '선입금 요구', spam: '스팸',
  misleading: '허위 정보·사기', harassment: '괴롭힘', privacy: '개인정보', other: '기타'};
const REPORT_DECISION = {pending: '검토 대기', dismissed: '반려', hidden: '숨김 처리', restored: '복구됨'};
const BOOKING_STATUS = {requested: '예약 요청', pending: '대기', accepted: '수락됨',
  declined: '거절됨', cancelled: '취소됨', completed: '완료'};
const HELP_SERVICE = {airport: '공항 픽업', hospital: '병원 동행', gov: '서류 도움',
  paperwork: '서류 도움', translate: '번역', translation: '번역',
  settlement: '정착 도움', other: '기타 도움'};
const HELP_STATUS = {requested: '요청 접수', pending: '대기', open: '요청 접수',
  accepted: '접수됨', matched: '헬퍼 연결됨', in_progress: '진행 중',
  declined: '거절됨', cancelled: '취소됨', completed: '완료'};
const HELPER_CATEGORY = {airport: '공항 픽업', paperwork: '서류', hospital: '병원',
  translation: '번역', settlement: '정착', other: '기타'};
// Existing processing queues each row links into (no new screens).
const QUEUE_LINKS = {
  listings: ['/operator/?queue=reviews', '숙소 심사 큐에서 처리'],
  reports: ['/operator/?queue=reports', '신고 큐에서 처리'],
  help: ['/operator/?queue=help', '헬프 큐에서 처리'],
};
const label = (map, code, fallback) => map[code] || fallback || code || '';

export async function mountAdminReview(container, client, status, notice = '') {
  // A success notice from the previous mount must survive the remount that
  // refreshes the table, so it is passed in instead of being cleared here.
  status.textContent = notice;
  container.replaceChildren(skeleton());
  const [summary, helpers, listings, reports, bookings, help, analytics, anomalies] =
    await Promise.all([
      client.rpc('operator_admin_summary'),
      client.rpc('operator_helper_applications'),
      client.rpc('operator_listing_queue'),
      client.rpc('operator_content_reports'),
      client.rpc('operator_booking_queue'),
      client.rpc('operator_help_requests'),
      client.rpc('operator_analytics_summary'),
      client.rpc('operator_anomaly_summary'),
    ]);
  if (helpers.error || listings.error) {
    const error = helpers.error || listings.error;
    if (error.code === '42501') {
      container.replaceChildren(note('관리자 권한이 필요합니다.'));
    } else {
      const retry = btn('다시 시도', () => mountAdminReview(container, client, status));
      container.replaceChildren(
        note('관리자 화면을 불러오지 못했습니다. 다시 시도해 주세요.'), retry);
    }
    return;
  }
  // Sections that failed to load are named, never shown as zero / empty.
  const sectionErrors = {
    summary: summary.error, reports: reports.error, bookings: bookings.error,
    help: help.error, analytics: analytics.error, anomalies: anomalies.error,
  };
  const data = {
    helpers: (helpers.data || []).map(r => {
      const approved = r.verified && r.active;
      const rejected = !approved && r.review_status === 'rejected';
      return {
        id: r.user_id, title: r.display_name || '이름 없음',
        meta: [...(r.regions || []), ...(r.languages || []),
          ...(r.categories || []).map(c => label(HELPER_CATEGORY, c))].join(' · '),
        detail: [r.bio, r.hourly_rate_krw ? `시간당 ₩${fmt(r.hourly_rate_krw)}` : '',
          rejected && r.rejection_reason ? `반려 사유: ${r.rejection_reason}` : '']
          .filter(Boolean).join(' · '),
        state: approved ? 'approved' : rejected ? 'rejected' : 'pending',
        stateLabel: approved ? '검증 완료·표시 중' : rejected ? '반려됨' : '검증 대기',
        date: r.created_at, raw: r,
      };
    }),
    listings: (listings.data || []).map(r => ({
      id: r.id, title: r.title || '제목 없음',
      meta: [r.city, r.monthly_rent ? `월 ₩${fmt(r.monthly_rent)}` : '',
        r.deposit ? `보증금 ₩${fmt(r.deposit)}` : '보증금 없음'].filter(Boolean).join(' · '),
      detail: r.reviewed_at ? `검수 ${date(r.reviewed_at)}` : '검수 전',
      state: r.status === 'active' ? 'approved' : 'pending',
      stateLabel: `${label(LISTING_STATUS, r.status, '기타 상태')} · ${r.published ? '공개 중' : '비공개'}`,
      date: r.created_at, raw: r,
    })),
    reports: (reports.data || []).map(r => ({
      id: r.id,
      title: `${label(REPORT_KIND, r.kind, '신고')} · ${label(REPORT_REASON, r.reason, '기타 사유')}`,
      meta: r.priority && r.decision === 'pending' ? '우선 처리' : '',
      detail: r.decision_note || '',
      // decision is 'pending' (truthy) while waiting, not only once decided.
      state: r.decision && r.decision !== 'pending' ? 'approved' : 'pending',
      stateLabel: label(REPORT_DECISION, r.decision, '검토 대기'),
      date: r.created_at, raw: r,
    })),
    bookings: (bookings.data || []).map(r => ({
      id: r.id, title: r.listing_title || '숙소 예약',
      meta: [r.city, r.move_in ? `입주 ${r.move_in}` : '', r.months ? `${r.months}개월` : '']
        .filter(Boolean).join(' · '),
      detail: '', state: ['requested', 'pending'].includes(r.status) ? 'pending' : 'approved',
      stateLabel: label(BOOKING_STATUS, r.status, '기타 상태'), date: r.created_at, raw: r,
    })),
    help: (help.data || []).map(r => ({
      id: r.id, title: label(HELP_SERVICE, r.service, '헬프 요청'),
      meta: [r.city, r.preferred_date].filter(Boolean).join(' · '),
      detail: '', state: ['requested', 'pending', 'open'].includes(r.status) ? 'pending' : 'approved',
      stateLabel: label(HELP_STATUS, r.status, '대기'), date: r.created_at, raw: r,
    })),
  };
  const s = summary.data?.[0] || {};
  const cards = [
    ['대기 헬퍼', s.pending_helpers, 'helpers'], ['검수 매물', s.pending_listings, 'listings'],
    ['신고', s.open_reports, 'reports'], ['예약', s.open_bookings, 'bookings'],
    ['헬프 요청', s.open_help_requests, 'help'],
  ];
  const state = {tab: 'helpers', query: '', filter: 'all', sort: 'new', page: 1,
    from: '', selected: new Set(), busy: new Set(), bulkBusy: false};
  const root = el('section', 'admin-workbench');
  const cardRow = el('div', 'admin-stat-cards');
  for (const [cardLabel, count, tab] of cards) {
    const card = el('button', 'admin-stat-card'); card.type = 'button';
    // A failed summary shows '—', not a reassuring zero.
    card.append(el('strong', '', sectionErrors.summary ? '—' : String(count ?? 0)),
      el('span', '', cardLabel));
    card.addEventListener('click', () => switchTab(tab));
    cardRow.append(card);
  }
  const toolbar = el('div', 'admin-toolbar');
  const search = document.createElement('input');
  search.type = 'search'; search.placeholder = '검색 (이름·도시·내용)'; search.setAttribute('aria-label', '검색');
  search.addEventListener('input', () => { state.query = search.value.trim().toLowerCase(); state.page = 1; renderTable(); });
  const filter = select([['all', '전체 상태'], ['pending', '대기만'], ['approved', '처리됨']],
    v => { state.filter = v; state.page = 1; renderTable(); });
  const sort = select([['new', '최신순'], ['old', '오래된순'], ['title', '이름순']],
    v => { state.sort = v; state.page = 1; renderTable(); });
  const dateFilter = document.createElement('input');
  dateFilter.type = 'date'; dateFilter.setAttribute('aria-label', '날짜 이후');
  dateFilter.addEventListener('change', () => { state.from = dateFilter.value; state.page = 1; renderTable(); });
  toolbar.append(search, filter, sort, dateFilter);
  const tabRow = el('div', 'admin-tabs'); tabRow.setAttribute('role', 'tablist');
  const tableWrap = el('div', 'admin-table-wrap');
  const pager = el('div', 'admin-pager');
  const bulk = el('div', 'admin-bulk');
  const failedSections = Object.entries(sectionErrors)
    .filter(([, error]) => error).map(([key]) => ({
      summary: '통계', reports: '신고', bookings: '예약', help: '헬프 요청',
      analytics: '이용 통계', anomalies: '이상 신호',
    }[key]));
  const banner = el('div', 'admin-error-banner');
  if (failedSections.length) {
    banner.append(el('p', 'admin-error',
      `${failedSections.join(' · ')} 항목을 불러오지 못했습니다. 표시된 숫자가 실제와 다를 수 있습니다.`),
      btn('다시 시도', () => mountAdminReview(container, client, status)));
  }
  root.append(cardRow, banner, tabRow, toolbar, bulk, tableWrap, pager,
    signals(analytics, anomalies));
  container.replaceChildren(root);
  render();

  // Switching tabs or stat cards starts that queue fresh: selection, search
  // and filters from another queue must not hide rows in this one.
  function switchTab(tab) {
    state.tab = tab; state.page = 1; state.selected.clear();
    resetFilters(); render();
  }
  function resetFilters() {
    state.query = ''; state.filter = 'all'; state.from = ''; state.page = 1;
    search.value = ''; filter.value = 'all'; dateFilter.value = '';
  }
  function rows() {
    let list = data[state.tab].filter(r =>
      (state.filter === 'all' ||
        (state.filter === 'approved'
          ? ['approved', 'rejected'].includes(r.state)
          : r.state === state.filter)) &&
      (!state.query || `${r.title} ${r.meta} ${r.detail}`.toLowerCase().includes(state.query)) &&
      (!state.from || (r.date && r.date.slice(0, 10) >= state.from)));
    list.sort((a, b) => state.sort === 'title' ? a.title.localeCompare(b.title)
      : state.sort === 'old' ? String(a.date).localeCompare(String(b.date))
      : String(b.date).localeCompare(String(a.date)));
    return list;
  }
  function render() {
    tabRow.replaceChildren(...TABS.map(([key, tabLabel]) => {
      const b = el('button', key === state.tab ? 'admin-tab active' : 'admin-tab',
        `${tabLabel} ${sectionErrors[key] ? '—' : data[key].length}`); b.type = 'button';
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(key === state.tab));
      b.addEventListener('click', () => switchTab(key));
      return b;
    }));
    renderTable();
  }
  function renderTable() {
    const list = rows();
    const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    state.page = Math.min(state.page, pages);
    const pageRows = list.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
    bulk.replaceChildren();
    if (state.tab === 'helpers' && state.selected.size) {
      const chosen = data.helpers.filter(r => state.selected.has(r.id));
      // Already-approved helpers are never bulk-approve targets (and
      // already-rejected ones are not bulk-reject targets).
      const approvable = chosen.filter(r => r.state !== 'approved').length;
      const rejectable = chosen.filter(r => r.state !== 'rejected').length;
      bulk.append(
        btn(`선택 ${approvable}명 승인`, () => bulkReview(true),
          state.bulkBusy || !approvable),
        btn(`선택 ${rejectable}명 반려`, () => bulkReview(false),
          state.bulkBusy || !rejectable));
    }
    if (sectionErrors[state.tab]) {
      tableWrap.replaceChildren(
        note('이 항목을 불러오지 못했습니다. 0건이 아니라 조회 실패입니다.'),
        btn('다시 시도', () => mountAdminReview(container, client, status)));
    } else if (!pageRows.length) {
      const reset = btn('검색·필터 초기화', () => { resetFilters(); renderTable(); });
      tableWrap.replaceChildren(note('조건에 맞는 항목이 없습니다.'), reset);
    } else {
      const table = el('table', 'admin-table');
      table.innerHTML = '<thead><tr><th></th><th>항목</th><th>상태</th><th>날짜</th><th>처리</th></tr></thead>';
      const body = document.createElement('tbody');
      for (const r of pageRows) body.append(rowEl(r));
      table.append(body); tableWrap.replaceChildren(table);
    }
    pager.replaceChildren(
      btn('이전', () => { state.page--; renderTable(); }, state.page <= 1),
      el('span', '', `${state.page} / ${pages} · 총 ${list.length}건`),
      btn('다음', () => { state.page++; renderTable(); }, state.page >= pages));
  }
  function rowEl(r) {
    const tr = document.createElement('tr');
    const checkCell = document.createElement('td');
    if (state.tab === 'helpers') {
      const checkLabel = el('label', 'admin-check');
      const check = document.createElement('input'); check.type = 'checkbox';
      check.checked = state.selected.has(r.id);
      check.disabled = state.bulkBusy || state.busy.has(r.id);
      check.setAttribute('aria-label', `${r.title} 선택`);
      check.addEventListener('change', () => {
        check.checked ? state.selected.add(r.id) : state.selected.delete(r.id); renderTable();
      });
      checkLabel.append(check);
      checkCell.append(checkLabel);
    }
    const main = document.createElement('td');
    main.append(el('strong', '', r.title), el('div', 'admin-meta', r.meta),
      el('div', 'admin-meta', r.detail));
    const actions = document.createElement('td');
    if (state.tab === 'helpers') {
      const busy = state.bulkBusy || state.busy.has(r.id);
      actions.append(
        btn('승인', () => review(r, true), busy || r.state === 'approved'),
        // A brand-new pending applicant can be rejected too; only an
        // already-rejected helper has nothing left to reject.
        btn('반려', () => review(r, false), busy || r.state === 'rejected'));
    } else if (QUEUE_LINKS[state.tab]) {
      const [href, linkLabel] = QUEUE_LINKS[state.tab];
      const link = el('a', 'button outline', linkLabel);
      link.href = state.tab === 'reports'
        ? `${href}&report=${encodeURIComponent(r.id)}` : href;
      actions.append(link);
    }
    tr.append(checkCell, main, el('td', '', r.stateLabel), el('td', '', date(r.date)), actions);
    return tr;
  }
  function askReason(count) {
    const reason = window.prompt(count > 1
      ? `선택한 ${count}명을 반려하는 사유를 입력하세요. 신청자에게 그대로 표시됩니다.`
      : '반려 사유를 입력하세요. 신청자에게 그대로 표시됩니다.');
    if (reason === null) return null;
    if (!reason.trim()) {
      status.textContent = '반려 사유를 입력해야 반려할 수 있습니다.';
      return null;
    }
    return reason.trim().slice(0, 500);
  }
  async function reviewHelper(id, approveFlag, reason) {
    const {error} = await client.rpc('operator_review_helper',
      {p_user_id: id, p_approve: approveFlag, p_reason: reason});
    if (!error) return true;
    // Older DB without p_reason: still process, the reason just is not saved.
    if (['PGRST202', '42883'].includes(error.code)) {
      const retry = await client.rpc('operator_review_helper',
        {p_user_id: id, p_approve: approveFlag});
      return !retry.error;
    }
    return false;
  }
  async function review(r, approveFlag) {
    if (state.busy.has(r.id) || state.bulkBusy) return;
    const reason = approveFlag ? null : askReason(1);
    if (!approveFlag && reason === null) return;
    state.busy.add(r.id); renderTable();
    const ok = await reviewHelper(r.id, approveFlag, reason);
    state.busy.delete(r.id);
    if (!ok) {
      status.textContent = '처리하지 못했습니다. 다시 시도해 주세요.';
      renderTable(); return;
    }
    mountAdminReview(container, client, status,
      approveFlag ? '헬퍼를 승인했습니다.' : '헬퍼를 반려했습니다. 사유가 신청자에게 표시됩니다.');
  }
  async function bulkReview(approveFlag) {
    if (state.bulkBusy) return;
    const targets = data.helpers.filter(r => state.selected.has(r.id) &&
      (approveFlag ? r.state !== 'approved' : r.state !== 'rejected'));
    if (!targets.length) return;
    const reason = approveFlag ? null : askReason(targets.length);
    if (!approveFlag && reason === null) return;
    state.bulkBusy = true; renderTable();
    let done = 0; let failed = 0;
    for (const r of targets) {
      // Keep going past a failure so one bad row cannot block the rest.
      if (await reviewHelper(r.id, approveFlag, reason)) done++; else failed++;
    }
    state.bulkBusy = false;
    const verb = approveFlag ? '승인' : '반려';
    if (!done) {
      status.textContent = `선택한 ${failed}명을 ${verb}하지 못했습니다. 다시 시도해 주세요.`;
      renderTable(); return;
    }
    mountAdminReview(container, client, status, failed
      ? `${done}명을 ${verb}했고 ${failed}명은 실패했습니다. 실패한 항목은 목록에 남아 있습니다.`
      : `선택한 ${done}명을 ${verb}했습니다.`);
  }
}
function signals(analytics, anomalies) {
  const wrap = el('section', 'admin-signals');
  wrap.append(el('h2', '', '이상 신호 · 최근 7일'));
  if (anomalies.error) {
    wrap.append(el('p', 'admin-error', '이상 신호를 불러오지 못했습니다. 이상이 없다는 뜻이 아닙니다.'));
  } else if (anomalies.data?.some(r => r.severity === 'warning')) {
    for (const r of anomalies.data.filter(r => r.severity === 'warning'))
      wrap.append(note(`⚠ ${r.signal}: ${fmt(r.observed)}회 (임계 ${fmt(r.threshold)}회 초과)`));
  } else wrap.append(note('이상 신호 없음'));
  if (analytics.error) {
    wrap.append(el('p', 'admin-error', '이용 통계를 불러오지 못했습니다.'));
  } else if (analytics.data?.length) {
    wrap.append(note(analytics.data.map(r => `${r.event_name} ${fmt(r.event_count)}회`).join(' · ')));
  }
  return wrap;
}
function skeleton() {
  const wrap = el('div', 'admin-skeleton'); wrap.setAttribute('aria-busy', 'true');
  for (let i = 0; i < 5; i++) wrap.append(el('div', 'skeleton-row'));
  return wrap;
}
function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}
function note(text) { return el('p', 'admin-empty', text); }
function btn(label, onClick, disabled = false) {
  const b = el('button', 'button outline', label); b.type = 'button'; b.disabled = disabled;
  b.addEventListener('click', onClick); return b;
}
function select(options, onChange) {
  const s = document.createElement('select');
  for (const [value, label] of options) {
    const o = document.createElement('option'); o.value = value; o.textContent = label; s.append(o);
  }
  s.addEventListener('change', () => onChange(s.value)); return s;
}
function fmt(n) { return Number(n || 0).toLocaleString('ko-KR'); }
function date(v) { return v ? new Date(v).toLocaleDateString('ko-KR') : ''; }
