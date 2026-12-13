// Cloudflare Worker adapter for Arbitrage Desk V3.
// Serves the static app and proxies public Kalshi market data only.
const BASE = 'https://api.elections.kalshi.com/trade-api/v2';
const HEADERS = { accept: 'application/json', 'user-agent': 'ArbitrageDeskV3/0.9.13 (public market data)' };
const POLY = 'https://gateway.polymarket.us/v1';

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

async function polymarketEvents(request) {
  if (request.method !== 'GET') return reply({ error: 'Method not allowed' }, 405);
  const requested = Number(new URL(request.url).searchParams.get('offset') || 0);
  const offset = Number.isInteger(requested) && requested >= 0 ? requested : 0;
  const url = `${POLY}/events?active=true&closed=false&limit=100&offset=${offset}&orderBy=volumeNum&orderDirection=desc`;
  try {
    const data = await getJson(url);
    const events = Array.isArray(data) ? data : (Array.isArray(data.events) ? data.events : (Array.isArray(data.data) ? data.data : (data.data?.events || [])));
    if (!Array.isArray(events)) return reply({ error: 'Polymarket US returned an unexpected events response.' }, 502);
    // The parent event slug is the only safe basis for a Polymarket US event URL.
    const normalized = events.map(event => ({
      ...event,
      slug: typeof event.slug === 'string' ? event.slug : '',
      markets: Array.isArray(event.markets) ? event.markets : []
    }));
    return reply({ events: normalized, offset, source: 'events' });
  } catch (error) {
    return reply({ error: error?.name === 'TimeoutError' ? 'Polymarket US event feed timed out. Please try refreshing.' : (error?.message || 'Polymarket US event feed unavailable.') }, 502);
  }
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
    if (url.pathname === '/api/poly-events') return polymarketEvents(request);
    return env.ASSETS.fetch(request);
  }
};
