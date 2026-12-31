// POST /ai/ask  (Supabase Edge Function: /functions/v1/ai-ask)
// RAG over public.posts (fallback: public.community_posts), plus recommended
// listings and helpers so an answer can convert to a paid booking/help request.
//
// Secrets (Supabase function secrets, never in code):
//   SUPABASE_URL, SUPABASE_ANON_KEY  (injected by Supabase)
//   AI_API_KEY, AI_MODEL, AI_EMBEDDING_MODEL, AI_BASE_URL (optional)
// Without AI_API_KEY the function still answers extractively from matched
// posts, so it never invents facts and never bills an AI provider by accident.
import {createClient} from 'jsr:@supabase/supabase-js@2';

// CORS: only the StayInKo site and local development may call from a browser.
// Non-browser clients send no Origin and are unaffected.
const ALLOWED_ORIGINS = new Set([
  'https://stayinko-dev.github.io',
  'https://stayinko.github.io',
  'https://stayinko.pages.dev',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);
function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get('origin') || '';
  const headers: Record<string, string> = {
    'access-control-allow-headers': 'authorization, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    'vary': 'Origin',
  };
  if (ALLOWED_ORIGINS.has(origin)) headers['access-control-allow-origin'] = origin;
  return headers;
}
const json = (request: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers: {...corsHeaders(request), 'content-type': 'application/json'}});

async function embed(text: string): Promise<number[] | null> {
  const key = Deno.env.get('AI_API_KEY');
  if (!key) return null;
  const base = Deno.env.get('AI_BASE_URL') || 'https://api.openai.com/v1';
  const response = await fetch(base + '/embeddings', {
    method: 'POST',
    headers: {authorization: 'Bearer ' + key, 'content-type': 'application/json'},
    body: JSON.stringify({model: Deno.env.get('AI_EMBEDDING_MODEL') || 'text-embedding-3-small', input: text}),
  });
  if (!response.ok) return null;
  const data = await response.json();
  return data?.data?.[0]?.embedding ?? null;
}

async function generate(question: string, sources: {subject?: string; body?: string}[]): Promise<string | null> {
  const key = Deno.env.get('AI_API_KEY');
  if (!key || !sources.length) return null;
  const base = Deno.env.get('AI_BASE_URL') || 'https://api.openai.com/v1';
  const context = sources.map((s, i) => `[${i + 1}] ${s.subject || ''}\n${s.body || ''}`).join('\n\n');
  const response = await fetch(base + '/chat/completions', {
    method: 'POST',
    headers: {authorization: 'Bearer ' + key, 'content-type': 'application/json'},
    body: JSON.stringify({
      model: Deno.env.get('AI_MODEL') || 'gpt-4o-mini',
      temperature: 0.2,
      messages: [
        {role: 'system', content: 'Answer only from the community posts below. If they do not answer, say so and suggest booking local help. Never invent prices, addresses or legal/medical advice.'},
        {role: 'user', content: `Question: ${question}\n\nPosts:\n${context}`},
      ],
    }),
  });
  if (!response.ok) return null;
  const data = await response.json();
  return data?.choices?.[0]?.message?.content ?? null;
}

const memoryBuckets = new Map<string, {windowStart: number; count: number}>();
async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('');
}
async function withinRateLimit(bucket: string, limit: number): Promise<boolean> {
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (serviceKey) {
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey);
    const {data, error} = await admin.rpc('check_ai_ask_rate_limit',
      {p_bucket: bucket, p_limit: limit});
    if (!error) return data !== false;
  }
  // Fallback when the service key / RPC is unavailable: per-instance window.
  const now = Date.now();
  const entry = memoryBuckets.get(bucket);
  if (!entry || now - entry.windowStart >= 60000) {
    memoryBuckets.set(bucket, {windowStart: now, count: 1});
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, {headers: corsHeaders(request)});
  if (request.method !== 'POST') return json(request, {error: 'POST only'}, 405);
  const body = await request.json().catch(() => null);
  const question = String(body?.question || '').trim().slice(0, 500);
  if (!question) return json(request, {error: 'question is required'}, 400);

  // Rate limit: 10/min per IP, 20/min per signed-in user.
  // Supabase edge prepends its own hops; the client is the last XFF entry.
  const ip = (request.headers.get('x-forwarded-for') || '').split(',').pop()?.trim()
    || request.headers.get('cf-connecting-ip')
    || request.headers.get('x-real-ip')
    || 'unknown';
  // Group rotating addresses: IPv4 /24, IPv6 /64.
  const subnet = ip.includes(':')
    ? ip.split(':').slice(0, 4).join(':')
    : ip.split('.').slice(0, 3).join('.');
  const authHeader = request.headers.get('Authorization') || '';
  const buckets: [string, number][] = [
    ['ip:' + await sha256Hex(subnet), 10],
    ['global', 120],
  ];
  // Only real user JWTs (with a sub claim) get a per-user bucket;
  // the publishable/anon key is shared by every visitor.
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    if (payload?.sub && payload?.role === 'authenticated') {
      buckets.push(['user:' + await sha256Hex(String(payload.sub)), 20]);
    }
  } catch { /* anonymous */ }
  for (const [bucket, limit] of buckets) {
    if (!await withinRateLimit(bucket, limit)) {
      return new Response(JSON.stringify({
        error: 'Too many questions. Please wait a minute and try again.',
        retry_after_seconds: 60,
      }), {status: 429, headers: {...corsHeaders(request), 'content-type': 'application/json', 'retry-after': '60'}});
    }
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    {global: {headers: {Authorization: request.headers.get('Authorization') || ''}}},
  );

  // 1) Vector RAG when embeddings exist; keyword fallback otherwise.
  let sources: {id: string; subject?: string; body?: string}[] = [];
  const vector = await embed(question);
  if (vector) {
    const {data} = await supabase.rpc('match_posts', {query_embedding: vector, match_count: 5});
    if (Array.isArray(data)) sources = data;
  }
  if (!sources.length) {
    const term = question.replace(/[%_]/g, ' ').split(/\s+/).filter(t => t.length > 1).slice(0, 6).join(' ');
    const {data} = await supabase.from('posts')
      .select('id,subject,body').is('deleted_at', null).eq('hidden', false)
      .in('category', ['question','tips','review','sharing'])
      .or(`subject.ilike.%${term}%,body.ilike.%${term}%`).limit(5);
    sources = data || [];
  }
  if (!sources.length) {
    const {data} = await supabase.from('community_posts')
      .select('id,subject,body')
      .eq('renewal_hidden', false).eq('moderation_hidden', false)
      .in('renewal_category', ['question','tips','review','sharing'])
      .is('deleted_at', null).limit(5);
    sources = (data || []).filter((p: {subject?: string; body?: string}) =>
      (p.subject + ' ' + p.body).toLowerCase().includes(question.toLowerCase().split(' ')[0]));
  }

  // 2) Paid-conversion recommendations: active listings + verified helpers,
  // ranked by what the question actually asks for (city, no-deposit, category).
  const q = question.toLowerCase();
  const wantsNoDeposit = /no[ -]?deposit|보증금\s*없/.test(q);
  const cityWords = ['seoul','busan','daejeon','incheon','daegu','gwangju','서울','부산','대전','인천','대구','광주'];
  const askedCities = cityWords.filter(c => q.includes(c));
  const categoryWords: Record<string, string[]> = {
    hospital: ['hospital','clinic','doctor','병원'], airport: ['airport','공항'],
    paperwork: ['arc','visa','document','paperwork','서류','외국인등록'],
    translation: ['translat','번역','통역'], settlement: ['settlement','bank','phone','정착','은행','휴대폰'],
  };
  const askedCategories = Object.keys(categoryWords).filter(k => categoryWords[k].some(w => q.includes(w)));
  const [{data: listingRows}, {data: helperRows}] = await Promise.all([
    supabase.from('listings')
      .select('id,title,city,monthly_rent,deposit,is_no_deposit,university,stay_type')
      .eq('status', 'active').limit(20),
    supabase.from('helper_profiles')
      .select('user_id,display_name,regions,categories,hourly_rate_krw,verified')
      .eq('active', true).eq('verified', true).limit(20),
  ]);
  const listings = (listingRows || [])
    .map((l: any) => ({l, score:
      (askedCities.some(c => String(l.city || '').toLowerCase().includes(c)) ? 4 : 0) +
      (wantsNoDeposit && l.is_no_deposit ? 4 : 0) +
      (l.university && q.includes(String(l.university).toLowerCase().split(' ')[0]) ? 2 : 0)}))
    .sort((a: any, b: any) => b.score - a.score || (a.l.monthly_rent ?? 0) - (b.l.monthly_rent ?? 0))
    .slice(0, 3).map((x: any) => x.l);
  const helpers = (helperRows || [])
    .map((h: any) => ({h, score:
      (askedCities.some(c => (h.regions || []).join(' ').toLowerCase().includes(c)) ? 4 : 0) +
      (askedCategories.some(c => (h.categories || []).includes(c)) ? 3 : 0)}))
    .sort((a: any, b: any) => b.score - a.score || (a.h.hourly_rate_krw ?? 0) - (b.h.hourly_rate_krw ?? 0))
    .slice(0, 3).map((x: any) => x.h);

  const answer = await generate(question, sources)
    || (sources.length
      ? sources.map(s => (s.subject || s.body || '').trim().slice(0, 240)).filter(Boolean).join('\n')
      : 'No matching community posts yet. Post your question or book local help and a helper can assist you.');

  return json(request, {
    answer,
    source_post_ids: sources.map(s => s.id),
    recommended_listings: listings || [],
    recommended_helpers: helpers || [],
  });
});
