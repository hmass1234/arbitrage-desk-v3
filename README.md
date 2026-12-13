# Arbitrage Desk V3 — Cloudflare Worker build

This repository layout serves the existing static app through Cloudflare Workers Static Assets and moves the public Kalshi market-data proxy to `src/index.js`.

## Cloudflare setup
- Framework preset: None (if asked)
- Build command: leave blank
- Root directory: `/` (default)
- `wrangler.toml` configures the Worker entry point and `public/` assets.

This build does not place trades or access private exchange accounts. Market matches are candidates only; verify settlement rules, event identity, and deadlines manually.
