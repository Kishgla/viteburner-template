---
last_mapped_commit: 0c219145be14b7dd6872cd4abbca90134b048abe
last_mapped_at: 2026-12-16
---
# External Integrations

**Analysis Date:** 2026-12-16

## APIs & External Services

**Development synchronization**
- Start Viteburner with npm run dev from `package.json`. In Bitburner Options > Remote API, connect to the displayed port. `README.md` gives 12525 as the default.
- `vite.config.ts` transforms JS and TS files under `src/` and watches script and txt extensions without the transform flag.
- The download callback in `vite.config.ts` returns null for names starting with stock-influence/ and maps other names to src/ followed by the supplied filename. Preserve this exclusion when editing the watch rules.
- No API key setting appears in `vite.config.ts` or the connection instructions in `README.md`.

**Game services**
- Use the injected NS object described in `NetscriptDefinitions.d.ts`. The stock calls in `src/Stock-trader.js` interact with the simulated market.
- `src/Stock-trader.js` queries positions, quotes, forecasts and volatility. Its startup check covers TIX access. The short trading check also checks 4S data and WSE access.
- No external HTTP service client is declared in `package.json` or detected in `src/`.

## Data Storage

**Databases**
- No database client or connection configuration detected in `package.json` or `src/`.

**File Storage**
- `src/Stock-trader.js` writes JSON instructions to `/stock-influence/<symbol>.txt` in the game. `src/dynamic-hack-scheduler.js` checks existence and reads that path. Change the writer, reader and `vite.config.ts` exclusion together if renaming it.
- `src/corp-automator.js` rewrites `corp-telemetry.txt` with retained entries and a new line. Its --reset-telemetry option clears the file.
- `src/darknet-agent.js` uses a JSON map at `/darknet-map.txt` and declares home as the map host.

**Caching**
- No external cache provider detected in `package.json` or `src/`.

## Authentication & Identity

**Auth Provider**
- No application login provider detected in `src/`. Game capabilities control feature access as illustrated by `src/Stock-trader.js`.

## Monitoring & Observability

**Error Tracking**
- No hosted error tracker detected in `package.json` or `src/`.

**Logs**
- Follow `src/Stock-trader.js` for ns.print script logs and ns.tprint terminal messages. For retained telemetry see `src/corp-automator.js`.

## CI/CD & Deployment

**Hosting**
- Bitburner runs the synchronized programs. Use the connection procedure in `README.md`.

**CI Pipeline**
- No repository CI workflow detected. `package.json` exposes only dev.

## Environment Configuration

**Required env vars**
- None documented in `README.md` or referenced by `vite.config.ts`.

**Secrets location**
- No secret store configured in `vite.config.ts` or documented in `README.md`.

## Webhooks & Callbacks

**Incoming**
- No HTTP webhook detected in `src/`. Viteburner applies the local download callback in `vite.config.ts` to incoming game files.

**Outgoing**
- No outgoing webhook detected in `src/`. File synchronization follows the watch patterns in `vite.config.ts`.

---

*Integration audit: 2026-12-16*
