// Operator verification screen: helper applications + listing review state.
// Authority is enforced server-side (help_operators + security definer RPCs);
// this screen only renders what the RPCs return.
export async function mountAdminReview(container, client, status) {
  status.textContent = '헬퍼 신청과 매물 검수 상태를 불러오는 중…';
  const [helpers, listings, analytics, anomalies] = await Promise.all([
    client.rpc('operator_helper_applications'),
    client.rpc('operator_listing_queue'),
    client.rpc('operator_analytics_summary'),
    client.rpc('operator_anomaly_summary'),
  ]);
  if (helpers.error || listings.error) {
    const error = helpers.error || listings.error;
    status.textContent = error.code === '42501'
      ? '관리자 권한이 필요합니다.'
      : '검증 화면을 불러오지 못했습니다.';
    return;
  }
  status.textContent = '';
  const pending = helpers.data.filter(row => !(row.verified && row.active));
  container.replaceChildren(
    heading(`헬퍼 검증 (대기 ${pending.length}명 / 전체 ${helpers.data.length}명)`),
    ...helpers.data.map(row => helperCard(row, client, status, container)),
    heading(`매물 검수 상태 (${listings.data.length}개)`),
    ...listings.data.map(listingCard),
    heading('이상 신호'),
    ...(anomalies.error
      ? [note('이상 신호를 불러오지 못했습니다.')]
      : anomalies.data.some(row => row.severity === 'warning')
        ? anomalies.data.filter(row => row.severity === 'warning')
          .map(row => note(`⚠ ${row.signal}: ${Number(row.observed).toLocaleString('ko-KR')}회 (임계 ${Number(row.threshold).toLocaleString('ko-KR')}회 초과)`))
        : [note('이상 신호 없음')]),
    heading('최근 7일 이벤트 (익명)'),
    ...(analytics.error
      ? [note('분석 집계를 불러오지 못했습니다.')]
      : analytics.data.length
        ? analytics.data.map(row => note(`${row.event_name}: ${Number(row.event_count).toLocaleString('ko-KR')}회`))
        : [note('최근 7일 이벤트가 없습니다.')]),
  );
  if (!helpers.data.length) container.append(note('헬퍼 신청이 없습니다.'));
  if (!listings.data.length) container.append(note('매물이 없습니다.'));
}

function heading(text) {
  const el = document.createElement('h2');
  el.textContent = text;
  return el;
}
function note(text) {
  const el = document.createElement('p');
  el.textContent = text;
  return el;
}
function button(label) {
  const el = document.createElement('button');
  el.className = 'button outline';
  el.type = 'button';
  el.textContent = label;
  return el;
}

function helperCard(row, client, status, container) {
  const article = document.createElement('article');
  article.className = 'card';
  const title = document.createElement('h3');
  title.textContent = `${row.display_name || '이름 없음'} · ${row.verified && row.active ? '검증 완료·표시 중' : '검증 대기'}`;
  const meta = document.createElement('p');
  meta.textContent = [
    (row.regions || []).join(', '),
    (row.languages || []).join(', '),
    (row.categories || []).join(', '),
    row.hourly_rate_krw ? `시간당 ₩${row.hourly_rate_krw.toLocaleString('ko-KR')}` : '',
  ].filter(Boolean).join(' · ');
  const bio = document.createElement('p');
  bio.textContent = row.bio || '';
  article.append(title, meta, bio);
  const approve = button('승인 (검증·표시)');
  const reject = button('반려 (비표시)');
  approve.disabled = row.verified && row.active;
  reject.disabled = !row.verified && !row.active;
  const review = async approveFlag => {
    approve.disabled = reject.disabled = true;
    const {error} = await client.rpc('operator_review_helper', {
      p_user_id: row.user_id, p_approve: approveFlag,
    });
    if (error) {
      status.textContent = error.code === '42501' ? '관리자 권한이 필요합니다.' : '처리하지 못했습니다. 다시 시도해 주세요.';
      approve.disabled = reject.disabled = false;
      return;
    }
    status.textContent = approveFlag ? '헬퍼를 승인했습니다.' : '헬퍼를 반려했습니다.';
    mountAdminReview(container, client, status);
  };
  approve.addEventListener('click', () => review(true));
  reject.addEventListener('click', () => review(false));
  const actions = document.createElement('div');
  actions.className = 'buttons';
  actions.append(approve, reject);
  article.append(actions);
  return article;
}

function listingCard(row) {
  const article = document.createElement('article');
  article.className = 'card';
  const title = document.createElement('h3');
  title.textContent = `${row.title || '제목 없음'} · ${row.status}`;
  const meta = document.createElement('p');
  meta.textContent = [
    row.city,
    row.monthly_rent ? `월 ₩${row.monthly_rent.toLocaleString('ko-KR')}` : '',
    row.deposit ? `보증금 ₩${row.deposit.toLocaleString('ko-KR')}` : '보증금 없음',
    row.published ? '공개 중' : '비공개',
    row.reviewed_at ? `검수 ${new Date(row.reviewed_at).toLocaleDateString('ko-KR')}` : '검수 전',
  ].filter(Boolean).join(' · ');
  article.append(title, meta);
  return article;
}
