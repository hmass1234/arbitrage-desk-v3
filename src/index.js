// Cloudflare Worker adapter for Arbitrage Desk V3.
// Serves the static app and proxies public Kalshi market data only.
const BASE = 'https://api.elections.kalshi.com/trade-api/v2';
const HEADERS = { accept: 'application/json', 'user-agent': 'ArbitrageDeskV3/0.9.12 (public market data)' };

async function getJson(url) {
  const response = await fetch(url, { method: 'GET', headers: HEADERS, signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Kalshi returned HTTP ${response.status}`);
  return response.json();
}
function reply(payload, status = 200) {
  return new Response(JSON.stringify(payload), { status, headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'public, max-age=10, s-maxage=10',
    'access-control-allow-origin': '*'
  }});
}
async function kalshi(request) {
  if (request.method !== 'GET') return reply({ error: 'Method not allowed' }, 405);
  const cursor = new URL(request.url).searchParams.get('cursor');
  const cursorPart = cursor ? `&cursor=${encodeURIComponent(cursor)}` : '';
  try {
    try {
      const eventsData = await getJson(`${BASE}/events?status=open&with_nested_markets=true&limit=200${cursorPart}`);
      if (Array.isArray(eventsData.events)) return reply({ ...eventsData, source: 'events' });
    } catch (_) { /* Fall back to open markets. */ }
    const marketsData = await getJson(`${BASE}/markets?status=open&limit=200${cursorPart}`);
    if (Array.isArray(marketsData.markets)) return reply({ ...marketsData, source: 'markets' });
    return reply({ error: 'Kalshi returned an unexpected response format.' }, 502);
  } catch (error) {
    return reply({ error: error?.name === 'TimeoutError' ? 'Kalshi request timed out. Please try refreshing.' : (error?.message || 'Kalshi market feed unavailable.') }, 502);
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/kalshi') return kalshi(request);
    return env.ASSETS.fetch(request);
  }
};
