// Admin workbench: fast find + process. Ant Design / Sesama table patterns
// reimplemented in vanilla JS (static app, no React). Authority is enforced
// server-side (operator RPCs); this screen only renders what RPCs return.
const PAGE_SIZE = 10;
const TABS = [
  ['helpers', '헬퍼'], ['listings', '매물'], ['reports', '신고'],
  ['bookings', '예약'], ['help', '헬프 요청'],
];

export async function mountAdminReview(container, client, status) {
  status.textContent = '';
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
    container.replaceChildren(note(error.code === '42501'
      ? '관리자 권한이 필요합니다.' : '관리자 화면을 불러오지 못했습니다.'));
    return;
  }
  const data = {
    helpers: (helpers.data || []).map(r => ({
      id: r.user_id, title: r.display_name || '이름 없음',
      meta: [...(r.regions || []), ...(r.languages || []), ...(r.categories || [])].join(' · '),
      detail: [r.bio, r.hourly_rate_krw ? `시간당 ₩${fmt(r.hourly_rate_krw)}` : ''].filter(Boolean).join(' · '),
      state: r.verified && r.active ? 'approved' : 'pending',
      stateLabel: r.verified && r.active ? '검증 완료·표시 중' : '검증 대기',
      date: r.created_at, raw: r,
    })),
    listings: (listings.data || []).map(r => ({
      id: r.id, title: r.title || '제목 없음',
      meta: [r.city, r.monthly_rent ? `월 ₩${fmt(r.monthly_rent)}` : '',
        r.deposit ? `보증금 ₩${fmt(r.deposit)}` : '보증금 없음'].filter(Boolean).join(' · '),
      detail: r.reviewed_at ? `검수 ${date(r.reviewed_at)}` : '검수 전',
      state: r.status === 'active' ? 'approved' : 'pending',
      stateLabel: `${r.status} · ${r.published ? '공개 중' : '비공개'}`,
      date: r.created_at, raw: r,
    })),
    reports: (reports.data || []).map(r => ({
      id: r.id, title: `${r.kind || '신고'} · ${r.reason || ''}`,
      meta: r.priority ? '우선 처리' : '', detail: r.decision_note || '',
      state: r.decision ? 'approved' : 'pending',
      stateLabel: r.decision || '대기', date: r.created_at, raw: r,
    })),
    bookings: (bookings.data || []).map(r => ({
      id: r.id, title: r.listing_title || '숙소 예약',
      meta: [r.city, r.move_in ? `입주 ${r.move_in}` : '', r.months ? `${r.months}개월` : '']
        .filter(Boolean).join(' · '),
      detail: '', state: ['requested', 'pending'].includes(r.status) ? 'pending' : 'approved',
      stateLabel: r.status, date: r.created_at, raw: r,
    })),
    help: (help.data || []).map(r => ({
      id: r.id, title: r.service || '헬프 요청',
      meta: [r.city, r.preferred_date].filter(Boolean).join(' · '),
      detail: '', state: ['requested', 'pending', 'open'].includes(r.status) ? 'pending' : 'approved',
      stateLabel: r.status || '대기', date: r.created_at, raw: r,
    })),
  };
  const s = summary.data?.[0] || {};
  const cards = [
    ['대기 헬퍼', s.pending_helpers, 'helpers'], ['검수 매물', s.pending_listings, 'listings'],
    ['신고', s.open_reports, 'reports'], ['예약', s.open_bookings, 'bookings'],
    ['헬프 요청', s.open_help_requests, 'help'],
  ];
  const state = {tab: 'helpers', query: '', filter: 'all', sort: 'new', page: 1, selected: new Set()};
  const root = el('section', 'admin-workbench');
  const cardRow = el('div', 'admin-stat-cards');
  for (const [label, count, tab] of cards) {
    const card = el('button', 'admin-stat-card'); card.type = 'button';
    card.append(el('strong', '', String(count ?? 0)), el('span', '', label));
    card.addEventListener('click', () => { state.tab = tab; state.page = 1; render(); });
    cardRow.append(card);
  }
  const toolbar = el('div', 'admin-toolbar');
  const search = document.createElement('input');
  search.type = 'search'; search.placeholder = '검색 (이름·도시·내용)'; search.setAttribute('aria-label', '검색');
  search.addEventListener('input', () => { state.query = search.value.trim().toLowerCase(); state.page = 1; renderTable(); });
  const filter = select([['all', '전체 상태'], ['pending', '대기만'], ['approved', '처리됨']],
    v => { state.filter = v; state.page = 1; renderTable(); });
  const sort = select([['new', '최신순'], ['old', '오래된순'], ['title', '이름순']],
    v => { state.sort = v; renderTable(); });
  const dateFilter = document.createElement('input');
  dateFilter.type = 'date'; dateFilter.setAttribute('aria-label', '날짜 이후');
  dateFilter.addEventListener('change', () => { state.from = dateFilter.value; state.page = 1; renderTable(); });
  toolbar.append(search, filter, sort, dateFilter);
  const tabRow = el('div', 'admin-tabs'); tabRow.setAttribute('role', 'tablist');
  const tableWrap = el('div', 'admin-table-wrap');
  const pager = el('div', 'admin-pager');
  const bulk = el('div', 'admin-bulk');
  root.append(cardRow, tabRow, toolbar, bulk, tableWrap, pager,
    signals(analytics, anomalies));
  container.replaceChildren(root);
  render();

  function rows() {
    let list = data[state.tab].filter(r =>
      (state.filter === 'all' || r.state === state.filter) &&
      (!state.query || `${r.title} ${r.meta} ${r.detail}`.toLowerCase().includes(state.query)) &&
      (!state.from || (r.date && r.date.slice(0, 10) >= state.from)));
    list.sort((a, b) => state.sort === 'title' ? a.title.localeCompare(b.title)
      : state.sort === 'old' ? String(a.date).localeCompare(String(b.date))
      : String(b.date).localeCompare(String(a.date)));
    return list;
  }
  function render() {
    tabRow.replaceChildren(...TABS.map(([key, label]) => {
      const b = el('button', key === state.tab ? 'admin-tab active' : 'admin-tab',
        `${label} ${data[key].length}`); b.type = 'button';
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', String(key === state.tab));
      b.addEventListener('click', () => { state.tab = key; state.page = 1; state.selected.clear(); render(); });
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
      const approve = btn(`선택 ${state.selected.size}명 승인`, () => bulkReview(true));
      const reject = btn('선택 반려', () => bulkReview(false));
      bulk.append(approve, reject);
    }
    if (!pageRows.length) {
      tableWrap.replaceChildren(note('조건에 맞는 항목이 없습니다.'));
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
      const check = document.createElement('input'); check.type = 'checkbox';
      check.checked = state.selected.has(r.id); check.setAttribute('aria-label', '선택');
      check.addEventListener('change', () => {
        check.checked ? state.selected.add(r.id) : state.selected.delete(r.id); renderTable();
      });
      checkCell.append(check);
    }
    const main = document.createElement('td');
    main.append(el('strong', '', r.title), el('div', 'admin-meta', r.meta),
      el('div', 'admin-meta', r.detail));
    const actions = document.createElement('td');
    if (state.tab === 'helpers') {
      actions.append(btn('승인', () => review(r, true), r.state === 'approved'),
        btn('반려', () => review(r, false), r.state === 'pending' && !r.raw.verified && !r.raw.active));
    }
    tr.append(checkCell, main, el('td', '', r.stateLabel), el('td', '', date(r.date)), actions);
    return tr;
  }
  async function review(r, approveFlag) {
    const {error} = await client.rpc('operator_review_helper',
      {p_user_id: r.id, p_approve: approveFlag});
    if (error) { status.textContent = '처리하지 못했습니다. 다시 시도해 주세요.'; return; }
    status.textContent = approveFlag ? '헬퍼를 승인했습니다.' : '헬퍼를 반려했습니다.';
    mountAdminReview(container, client, status);
  }
  async function bulkReview(approveFlag) {
    for (const id of state.selected) {
      const {error} = await client.rpc('operator_review_helper',
        {p_user_id: id, p_approve: approveFlag});
      if (error) { status.textContent = '일부 항목을 처리하지 못했습니다.'; return; }
    }
    status.textContent = approveFlag ? '선택한 헬퍼를 승인했습니다.' : '선택한 헬퍼를 반려했습니다.';
    mountAdminReview(container, client, status);
  }
}
function signals(analytics, anomalies) {
  const wrap = el('section', 'admin-signals');
  wrap.append(el('h2', '', '이상 신호 · 최근 7일'));
  if (!anomalies.error && anomalies.data?.some(r => r.severity === 'warning')) {
    for (const r of anomalies.data.filter(r => r.severity === 'warning'))
      wrap.append(note(`⚠ ${r.signal}: ${fmt(r.observed)}회 (임계 ${fmt(r.threshold)}회 초과)`));
  } else wrap.append(note('이상 신호 없음'));
  if (!analytics.error && analytics.data?.length)
    wrap.append(note(analytics.data.map(r => `${r.event_name} ${fmt(r.event_count)}회`).join(' · ')));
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
