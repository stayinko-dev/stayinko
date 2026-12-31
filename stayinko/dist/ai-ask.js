// AI 질문하기: Supabase Edge Function POST /functions/v1/ai-ask 를 호출한다.
// 정적 호스팅(Cloudflare Pages)에는 POST /ai/ask 서버 라우트가 없어서,
// 배포 시 /ai/ask 를 이 함수로 프록시하거나 함수 URL을 그대로 쓴다.
// 함수가 없거나 실패하면 로컬에 불러온 글·숙소·헬퍼로 키워드 폴백을 한다.
import {withBase} from './base-path.js';
import {renewalCategory} from './community-layout.js';

export async function askAi(question, {posts = [], listings = [], helpers = []} = {}) {
  const q = String(question || '').trim().slice(0, 500);
  if (!q) throw new Error('Question is required.');
  try {
    const config = await fetch(withBase('/auth-config.json'), {cache:'no-store'}).then(r => r.json());
    if (config?.url && config?.publishableKey) {
      const {createDataClient} = await import('./auth.js');
      const client = await createDataClient();
      const {data} = client ? await client.auth.getSession() : {data:null};
      const token = data?.session?.access_token;
      const response = await fetch(new URL('/functions/v1/ai-ask', config.url), {
        method:'POST',
        headers:{'content-type':'application/json', apikey:config.publishableKey,
          ...(token ? {authorization:'Bearer ' + token} : {})},
        body:JSON.stringify({question:q}),
        signal:AbortSignal.timeout(20000),
      });
      if (response.status === 429) {
        // 레이트리밋은 로컬 폴백으로 숨기지 않고 그대로 안내한다.
        throw new Error('Too many questions. Please wait a minute and try again.');
      }
      if (response.ok) {
        const result = await response.json();
        if (result && typeof result.answer === 'string') return result;
      }
    }
  } catch (error) {
    if (error?.message === 'Too many questions. Please wait a minute and try again.') throw error;
    /* fall through to local keyword search */
  }
  return localAnswer(q, {posts, listings, helpers});
}

export function localAnswer(question, {posts = [], listings = [], helpers = []} = {}) {
  const terms = String(question).toLowerCase().split(/[^a-z0-9가-힣]+/).filter(t => t.length > 1);
  const score = text => terms.reduce((sum, term) =>
    sum + (String(text || '').toLowerCase().includes(term) ? 1 : 0), 0);
  const matched = posts
    // 숨긴 방 글·운영 숨김·샘플 글은 근거로 새지 않는다.
    .filter(post => !post.renewal_hidden && !post.moderation_hidden
      && renewalCategory(post)
      && !['room','looking'].includes(post.post_details?.kind)
      && !['Looking for a room','Offering a room'].includes(post.topic)
      && !String(post.id || '').startsWith('sample-'))
    .map(post => ({post, score:score([post.subject, post.body, post.topic, post.region].join(' '))}))
    .filter(item => item.score > 0).sort((a,b) => b.score - a.score).slice(0, 5);
  const answer = matched.length
    ? matched.map(({post}) => (post.subject || post.body || '').trim().slice(0, 240)).filter(Boolean).join('\n')
    : 'No matching community posts yet. Post your question or book local help and a helper can assist you.';
  // 관련 없는 숙소·헬퍼를 추천으로 밀지 않는다. 질문과 맞는 것만 보여준다.
  const wantsNoDeposit = /no[ -]?deposit|보증금\s*없/.test(String(question).toLowerCase());
  const stayScore = item => score([item.name,item.title,item.city,item.university,item.station,item.description].join(' '))
    + (wantsNoDeposit && (item.is_no_deposit || Number(item.deposit) === 0) ? 2 : 0);
  const helperScore = helper => score([helper.region,[].concat(helper.regions || []).join(' '),
    helper.service,[].concat(helper.categories || []).join(' ')].join(' '));
  return {
    answer,
    source_post_ids: matched.map(({post}) => post.id),
    recommended_listings: listings.map(item => ({item, score:stayScore(item)}))
      .filter(entry => entry.score > 0).sort((a,b) => b.score - a.score).slice(0, 3)
      .map(({item}) => ({
        id:item.id, name:item.name || item.title, city:item.city,
        price:item.price ?? item.monthly_rent,
        deposit:item.deposit, is_no_deposit:item.is_no_deposit || Number(item.deposit) === 0,
        university:item.university || null,
      })),
    recommended_helpers: helpers.map(helper => ({helper, score:helperScore(helper)}))
      .filter(entry => entry.score > 0).sort((a,b) => b.score - a.score).slice(0, 3)
      .map(({helper}) => helper),
  };
}
