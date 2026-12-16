# Bitburner 3.0.2 review

Reviewed 2026-12-16. Track individual scripts in [[TODO#General script review]]. The installed game's live behavior still needs verification.

## Release comparison

- [3.0.1](https://github.com/bitburner-official/bitburner-src/releases/tag/v3.0.1) changed the server return type and renamed the Darknet details method. Keep `getServerDetails()`. Existing `getServer()` callers do not depend on the optional online flag.
- [3.0.2](https://github.com/bitburner-official/bitburner-src/releases/tag/v3.0.2) introduced `hasExportGameBonus()`, changed lab depth and added migration progress. No script calls the old export bonus method, uses the lab depth field or calls the migration method.
- The local [Netscript definitions](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/ScriptEditor/NetscriptDefinitions.d.ts) matched the tag byte for byte. SHA-256 `9d7a8aaf86303b137dd3901f41806cfa00d0640ed24453df4d144c97293ef4f2`. Keep this version. The scheduler already checks synchronous `scp()` results.

## Corporation review

No 3.0.2 breaking change directly affects the corporation calls. The following issues concern how the script manages game state.

1. **Manual exports can disappear.** In `src/corp-automator.js`, `manageProductionExports` passes broad same-division and cross-division filters to `syncExportRoutes`. Existing routes within those filters can be cancelled when absent from the plan. Define which routes the script owns before adding more automation. Test with a disposable manual route.
2. **Purchase plans share the same treasury.** `applyBoostBudget` scales division plans and related export rates together. Use `--boost-budget 1e9 --cash-reserve 5e12 --telemetry` to plan at most $1 billion per ten seconds of boost orders while reserving $5 trillion. Both limits are optional. Compare `boostBudget.requested` and `boostBudget.planned` with actual spending. Prices and other orders can change. Verify outstanding orders after stopping.
3. **Missing unlocks produced repeated warnings.** The main loop now checks Office API and Warehouse API independently and rechecks after each sleep. Office care can continue without warehouse access. Warehouse telemetry waits for that unlock. Verify no repeated warning per city and that buying an unlock enables the relevant work without restarting.
4. **Timing needs live verification.** The ten-second sleep is independent of corporation phase transitions. Compare purchase and export rates over normal and bonus cycles. Check telemetry with and without Export, plus the reset flag and size limit.

## Regression checks for changed paths

- **Display** — trigger gang purchase summaries and worker low-RAM output. Launch the matrix background with logging, then reconfigure the same owner. Check the tail PID.
- **Darknet** — verify that home can reach darkweb before launching. The entry point remains darkweb. Use [probe](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/ScriptEditor/NetscriptDefinitions.d.ts) because ordinary scan omits Darknet servers. Check unavailable entry, copy failure, PID zero, duplicate launch and log array rendering.
- **Scheduler and sharing** — check failed and successful access attempts for false success messages. Confirm a failed share copy skips execution. Compare script RAM before deployment.
- **Stock trading** — check WSE only, TIX only, TIX with 4S and short eligibility separately. TIX with 4S should work without WSE. The [short purchase gate](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/NetscriptFunctions/StockMarket.ts) requires BN8 or active SF8 level 2 or higher.
- **IPvGO** — verify a new game, resume, legal coordinates, passing, scoring and opponent fallback. The API supplies a boolean grid and black/white scores. The old resignation call had no supported counterpart. Medium maps to 7×7, small to 5×5 and large to 9×9.
- **Contracts** — verify a throwing solver returns null with or without an optional logging context.

## Evidence and limits

All 51 JavaScript files passed Node syntax checks and ESLint's built-in parser with the no-undef rule. The subsequent [toolchain upgrade](../README.md#reviewing-scripts) restored full ESLint and recorded the remaining diagnostics. A temporary TypeScript probe resolved 138 distinct direct member paths from script calls against NS, including the corporation alias. It does not validate every argument, computed access, RAM cost or runtime condition.

The five worker contract cases passed. Local mocks exercised corporation unlock progression, TIX without 4S and a new IPvGO game with a single legal move. No live Bitburner session was used.
