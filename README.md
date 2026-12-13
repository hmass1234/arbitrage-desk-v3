# Arbitrage Desk V3 — Cloudflare Worker build 0.9.13

This repository serves the static app through Cloudflare Workers Static Assets. The Worker proxies public Kalshi market data and Polymarket US event data. Polymarket markets are taken from each parent event's nested `markets` array, and links are built only from the parent event's verified `slug`; no market-slug fallback is used.

## Cloudflare setup
- Framework preset: None (if asked)
- Build command: leave blank
- Root directory: `/` (default)
- `wrangler.toml` configures the Worker entry point and `public/` assets.

This build does not place trades or access private exchange accounts. Market matches are candidates only; verify settlement rules, event identity, and deadlines manually.
