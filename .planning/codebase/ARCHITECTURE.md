---
last_mapped_commit: 0c219145be14b7dd6872cd4abbca90134b048abe
last_mapped_at: 2026-12-16
---
<!-- refreshed: 2026-12-16 -->
# Architecture

**Analysis Date:** 2026-12-16

## System Overview

```text
Viteburner (vite.config.ts) → Bitburner home
                              src/automate.js
                               ├─ src/hacknet-automator.js
                               ├─ src/purchase-servers.js
                               ├─ src/gang-manager.js
                               ├─ src/Stock-trader.js → /stock-influence/*.txt
                               └─ src/dynamic-hack-scheduler.js ← stock instructions
                                     ├─ src/helpers.js → server snapshots
                                     ├─ src/hack.js, src/grow.js, src/weaken.js
                                     └─ optional port → src/test-scripts/
```

## Component Responsibilities

| Component | Responsibility | File |
|---|---|---|
| Launcher | Start independent scripts on home | `src/automate.js` |
| Scheduler | Allocate threads, time operations, reconcile live processes | `src/dynamic-hack-scheduler.js` |
| Network helpers | Discover hosts and refresh target flags | `src/helpers.js` |
| Workers | Execute one delayed action per invocation | `src/hack.js`, `src/grow.js`, `src/weaken.js` |
| Observers | Compare snapshots with live processes | `src/test-scripts/batch-tracking-helpers.js` |

## Pattern Overview

Independent Netscript processes coordinate through the game runtime.
- `src/automate.js` launches a fixed list once and reports counts.
- `src/dynamic-hack-scheduler.js` owns its own loop and singleton check.
- `src/Stock-trader.js` publishes optional instructions independently of scheduler startup.

## Layers

**Development and delivery**
- `vite.config.ts` transforms watched JS and TS under `src/` for use in Bitburner.
- `tsconfig.json` supplies editor resolution for `@ns` through `NetscriptDefinitions.d.ts`.

**Controllers**
- `src/automate.js` passes configured arguments to each entry point via `ns.exec`.
- `src/dynamic-hack-scheduler.js` imports `src/helpers.js` and schedules processes by filename.

**Execution and observation**
- `src/weaken.js` depends only on the injected Netscript object. Keep scheduling decisions in the controller.
- `src/test-scripts/batch-tracking-report.js` uses `src/test-scripts/batch-tracking-helpers.js` to inspect scheduler output.

## Data Flow

### Primary Request Path

1. `src/automate.js:13` snapshots home processes. The launcher skips matching filenames regardless of arguments and checks files and free RAM before execution at `src/automate.js:50`.
2. `src/dynamic-hack-scheduler.js:844` validates options and claims the singleton. The loop at `src/dynamic-hack-scheduler.js:872` discovers servers and evaluates access.
3. `src/dynamic-hack-scheduler.js:220` copies missing worker files from home. Dispatch at `src/dynamic-hack-scheduler.js:348` supplies host, threads and positional worker arguments.
4. `src/hack.js:16` parses flags, waits for the delay and performs one action. The scheduler tracks PIDs and hosts across iterations.
5. `src/dynamic-hack-scheduler.js:1000` passes the optional tracking port to status publication. The loop sleeps 250 ms at `src/dynamic-hack-scheduler.js:1017`.

### Stock Influence

1. `src/Stock-trader.js:189` writes JSON per symbol under `/stock-influence/`.
2. `src/dynamic-hack-scheduler.js:61` maps selected hosts to symbols and ignores missing or expired instructions after five minutes.
3. `src/dynamic-hack-scheduler.js:341` enables stock impact for grow on upward signals and hack on downward signals.

**State Management**
- `src/dynamic-hack-scheduler.js:862` keeps batch, preparation and landing maps across loop iterations. Recovery reconstructs work from live processes and defers affected targets on the initial pass at `src/dynamic-hack-scheduler.js:919`.

## Key Abstractions

- Worker invocation uses `target, stock, delay, batchId` in `src/dynamic-hack-scheduler.js:348`. Preserve unused slots in `src/weaken.js` so delay remains at index 2 and process metadata stays readable.
- Dispatch returns a status and operation records with PID, host, file, threads, operation and phase in `src/dynamic-hack-scheduler.js:354`.

## Entry Points

- Run `automate.js` from the game terminal for the five scripts listed in `src/automate.js`.
- Run `dynamic-hack-scheduler.js 20` directly for tracking on port 20 per `src/dynamic-hack-scheduler.js:5`. The launcher passes no port.
- Run independent scripts such as `src/connection-path.js` separately.

## Architectural Constraints

- **Threading** — `src/dynamic-hack-scheduler.js` allocates game threads per process and yields with `ns.sleep`. RAM can change between allocation and execution.
- **Global state** — scheduler registries are local to `main` in `src/dynamic-hack-scheduler.js`. Game files, ports and process tables provide shared state.
- **Circular imports** — none detected in the scheduler and `src/helpers.js` import chain.

## Anti-Patterns

### Assuming an existing worker is up to date

`src/dynamic-hack-scheduler.js:220` copies missing files. Existing remote copies can retain an incompatible argument contract. Verify deployed copies when changing `src/grow.js` or its siblings.

### Using the launcher to change running arguments

`src/automate.js` checks filenames only. A running scheduler keeps its original tracking settings. Use the direct entry point in `src/dynamic-hack-scheduler.js` when selecting startup options.

## Error Handling

- `src/automate.js` counts startup failures and continues to the next script.
- `src/dynamic-hack-scheduler.js:349` handles a zero PID by attempting rollback and checking survivors. Preserve the distinction between partial and failed dispatch.

## Cross-Cutting Concerns

- **Logging** — `src/automate.js` prints terminal summaries. `src/dynamic-hack-scheduler.js` suppresses automatic logs for its dashboard.
- **Validation** — `src/dynamic-hack-scheduler.js:858` accepts tracking ports 1 through 20.
- **Authentication** — application login is not applicable. Game access is evaluated per server in `src/dynamic-hack-scheduler.js`.

---

*Architecture analysis: 2026-12-16*
