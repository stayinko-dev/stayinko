// StayInKo MCP (read-only) Edge Function.
// REST:  GET /functions/v1/mcp/listings | /my-favorites | /my-bookings
// MCP:   POST /functions/v1/mcp  JSON-RPC tools/list, tools/call
// listings is public; my-* require a user JWT and return only own rows (RLS).
import {createClient} from 'jsr:@supabase/supabase-js@2';

// CORS: only the StayInKo site and local development may call from a browser.
// MCP clients are not browsers and send no Origin, so they are unaffected.
const ALLOWED_ORIGINS = new Set([
  'https://stayinko-dev.github.io',
  'https://stayinko.github.io',
  'https://stayinko.pages.dev',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
]);
function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const headers: Record<string, string> = {
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin',
  };
  if (ALLOWED_ORIGINS.has(origin)) headers['Access-Control-Allow-Origin'] = origin;
  return headers;
}
const json = (req: Request, body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers: {...corsHeaders(req), 'Content-Type': 'application/json'}});

const TOOLS = [
  {name: 'listings', description: 'List active StayInKo stays (read-only).',
   inputSchema: {type: 'object', properties: {city: {type: 'string'}, no_deposit: {type: 'boolean'}, limit: {type: 'number'}}}},
  {name: 'my-favorites', description: 'List the signed-in user\'s favorite stays (read-only).',
   inputSchema: {type: 'object', properties: {}}},
  {name: 'my-bookings', description: 'List the signed-in user\'s booking requests (read-only).',
   inputSchema: {type: 'object', properties: {}}},
];

function clientFor(req: Request) {
  const url = Deno.env.get('SUPABASE_URL')!;
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
  const auth = req.headers.get('Authorization') || '';
  return createClient(url, anon, {global: {headers: auth ? {Authorization: auth} : {}}});
}

async function runTool(req: Request, name: string, args: Record<string, unknown> = {}) {
  const client = clientFor(req);
  if (name === 'listings') {
    let q = client.from('listings')
      .select('id,title,city,neighborhood,university,monthly_rent,deposit,is_no_deposit,stay_type,min_months,created_at')
      .eq('status', 'active').order('created_at', {ascending: false})
      .limit(Math.min(Math.max(Number(args.limit) || 20, 1), 50));
    if (typeof args.city === 'string' && args.city) q = q.ilike('city', `%${args.city}%`);
    if (args.no_deposit === true) q = q.eq('is_no_deposit', true);
    const {data, error} = await q;
    if (error) throw error;
    return {listings: data ?? []};
  }
  if (name === 'my-favorites' || name === 'my-bookings') {
    const {data: {user}, error: authError} = await client.auth.getUser();
    if (authError || !user) return {error: 'unauthorized', status: 401};
    if (name === 'my-favorites') {
      const {data, error} = await client.from('favorites')
        .select('listing_id,created_at,listings(id,title,city,monthly_rent,deposit,is_no_deposit)')
        .eq('user_id', user.id).order('created_at', {ascending: false}).limit(50);
      if (error) throw error;
      return {favorites: data ?? []};
    }
    const {data, error} = await client.from('bookings')
      .select('id,listing_id,move_in,months,status,created_at,listings(title,city)')
      .eq('guest_id', user.id).order('created_at', {ascending: false}).limit(50);
    if (error) throw error;
    return {bookings: data ?? []};
  }
  return {error: 'unknown_tool', status: 404};
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, {headers: corsHeaders(req)});
  try {
    const path = new URL(req.url).pathname.replace(/\/+$/, '');
    const tail = path.split('/').pop() || '';
    if (req.method === 'GET' && ['listings', 'my-favorites', 'my-bookings'].includes(tail)) {
      const args = Object.fromEntries(new URL(req.url).searchParams);
      const result = await runTool(req, tail, {...args, no_deposit: args.no_deposit === 'true'});
      const status = typeof (result as {status?: number}).status === 'number'
        ? (result as {status: number}).status : 200;
      return json(req, result, status);
    }
    if (req.method === 'POST') {
      const body = await req.json().catch(() => null);
      if (!body || body.jsonrpc !== '2.0') return json(req, {error: 'expected JSON-RPC 2.0 or GET route'}, 400);
      if (body.method === 'tools/list') {
        return json(req, {jsonrpc: '2.0', id: body.id ?? null, result: {tools: TOOLS}});
      }
      if (body.method === 'tools/call') {
        const result = await runTool(req, body.params?.name, body.params?.arguments ?? {});
        return json(req, {jsonrpc: '2.0', id: body.id ?? null,
          result: {content: [{type: 'text', text: JSON.stringify(result)}],
                   isError: Boolean((result as {error?: string}).error)}});
      }
      if (body.method === 'initialize') {
        return json(req, {jsonrpc: '2.0', id: body.id ?? null, result: {
          protocolVersion: '2024-11-05', capabilities: {tools: {}},
          serverInfo: {name: 'stayinko-mcp', version: '1.0.0'}}});
      }
      return json(req, {jsonrpc: '2.0', id: body.id ?? null,
        error: {code: -32601, message: 'method not found'}});
    }
    return json(req, {error: 'not_found', tools: TOOLS.map(t => t.name)}, 404);
  } catch (_e) {
    return json(req, {error: 'internal_error'}, 500);
  }
});
