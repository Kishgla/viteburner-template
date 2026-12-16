---
last_mapped_commit: 0c219145be14b7dd6872cd4abbca90134b048abe
last_mapped_at: 2026-12-16
---
# Codebase Concerns

**Analysis Date:** 2026-12-16

## Tech Debt

**Scheduler responsibilities**
- `src/dynamic-hack-scheduler.js` combines singleton ownership, process recovery, scheduling, XP work and status publication. The SINGLETON_VERSION comment couples deployment behavior to manual version changes.
- A scheduling change can affect restart behavior. Keep process observation separate from pure calculations and check replacement behavior with `src/test-scripts/batch-tracking-restart-test.js`.

## Known Bugs

**High priority — missing market capability check**
- `src/Stock-trader.js:211` checks TIX access at startup. The unconditional forecast query at `src/Stock-trader.js:45` requires 4S Market Data TIX access according to `NetscriptDefinitions.d.ts:1777`.
- With TIX alone the loop can repeatedly report errors every ten seconds. The check in the short trading code occurs too late.
- Use a game profile with 4S access as a workaround. Check the capability before reading the portfolio and explain the missing prerequisite once.

**High priority — stale cash balance**
- `src/Stock-trader.js:224` snapshots cash once per cycle. The purchase checks at lines 246 and 266 reuse that amount across symbols.
- Multiple individually affordable orders can collectively breach the configured reserve. Position sizing at line 80 caps shares by portfolio value and symbol limits without updating the cash snapshot.
- Refresh available cash before each order and include commission. Verify the second order is skipped when only the first fits above the reserve.

## Security Considerations

**Scope of in-game process termination**
- `src/global-killall.js` visits reachable game hosts including home and calls killall for each. Unrelated game automations can stop.
- Exception logging records errors but provides no scope preview. Add a preview mode and an explicit host selection option for targeted maintenance.

## Performance Bottlenecks

**Repeated process enumeration**
- `src/dynamic-hack-scheduler.js:418` and `src/dynamic-hack-scheduler.js:480` independently enumerate processes per worker for batch and prep reconciliation.
- Cost grows with worker and process counts. Profile both passes using `src/test-scripts/batch-tracking-soak-test.js`. Share a snapshot only when no intervening operation changes the process set.
- No timing measurements are established by this static review.

## Fragile Areas

**Stock instruction delivery**
- `src/Stock-trader.js:164` records the new direction before file delivery. The write failure handler at line 191 logs the failure without undoing the state change.
- A subsequent request for the same direction skips delivery. A successful instruction also expires after five minutes in `src/dynamic-hack-scheduler.js:85`.
- Record delivery only after success. Decide whether continued influence requires renewal and test repeated requests across expiration.
- `src/dynamic-hack-scheduler.js:83` subtracts the timestamp without validating it. Missing timestamps produce NaN and bypass the age comparison. Validate timestamp, direction and symbol before consuming an instruction.

## Scaling Limits

**Stock mapping coverage**
- `src/dynamic-hack-scheduler.js:61` maps six game hosts to symbols. Every other host returns null before reading a file.
- Keep a single validated mapping for supported symbols and exercise unmapped targets. Check the exclusion in `vite.config.ts` if changing the instruction folder.

## Dependencies at Risk

**TypeScript and lint parser compatibility**
- `package-lock.json` pairs TypeScript 7.0.2 with @typescript-eslint/parser 5.55.0. `.eslintrc` uses project-aware parsing against `tsconfig.json`.
- `package.json` has no lint command to verify the combination. Compatibility is unverified. Exercise the installed parser against `vite.config.ts` before relying on lint results and update parser and plugin together if needed.

## Missing Critical Features

**Automated verification entry point**
- `package.json` exposes only dev. The in-game checks in `src/test-scripts/` require a game runtime.
- This leaves no npm command for repeatable checks of pure logic such as order sizing and instruction validation in `src/Stock-trader.js` and `src/dynamic-hack-scheduler.js`.

## Test Coverage Gaps

- **High** — No dedicated trader checks detected in `src/test-scripts/`. Exercise missing 4S access and multiple eligible orders against a limited balance in `src/Stock-trader.js`.
- **High** — Cover failed writes, missing timestamps, malformed JSON and expiration across `src/Stock-trader.js` and `src/dynamic-hack-scheduler.js`. Silent fallback can mask a broken handoff.
- **Medium** — Verify host selection in `src/global-killall.js` using a recording NS substitute so tests cannot terminate running game scripts.

---

*Concerns audit: 2026-12-16*
