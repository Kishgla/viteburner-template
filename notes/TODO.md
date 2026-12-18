# Project TODO list

## Task dashboard

```tasks
not done
path includes TODO.md
group by heading
```

## Dynamic hack scheduler update - In progress

### 1. Fix and standardize worker scripts - Implementation complete

- [x] Make `hack.js` call `ns.hack()`.
- [x] Make `weaken.js` call `ns.weaken()`.
- [x] Standardize worker arguments as `target`, `stock`, `delay`, `batchId`.
- [x] Update weaken dispatches to include the stock argument placeholder.
- [x] Run lint and syntax checks on the worker scripts.

Testing:

- [x] Run ESLint and JavaScript syntax checks on all three workers.
- [x] Run `test-scripts/worker-contract-test.js` and verify each worker waits for its requested delay, invokes its Netscript action exactly once, and forwards the stock flag correctly where applicable. ✅ 2026-10-09
- [x] Run each worker directly with a short delay as an in-game integration check.
    - [x] `weaken.js`
    - [x] `grow.js`
    - [x] `hack.js`
- [x] Confirm `hack.js`, `grow.js`, and `weaken.js` change the intended server values. ✅ 2026-10-07
- [x] Run `test-scripts/worker-args-test.js` and verify all four positional arguments retain their values and order for every worker. ✅ 2026-10-09
- [x] Start the scheduler with a tracking port, run `test-scripts/batch-order-test.js`, and verify a scheduler-created batch lands in hack, weaken-hack, grow, weaken-grow order within the reported timing tolerance. ✅ 2026-10-09
- [x] Re-audit the step 1 testing tasks and test scripts against the completed worker-script implementation; update them where necessary. ✅ 2026-10-09

### 2. Add unique batch IDs

- [x] Generate one unique ID for each HWGW batch.
- [x] Pass the same ID to all four operations in a batch.
- [x] Give prep operations identifiers that cannot collide with batch operations.
- [x] Confirm split jobs can run on multiple hosts without process-signature collisions.

Testing:

- [x] Start the scheduler with a tracking port, run `test-scripts/batch-id-test.js`, and verify scheduler-created batches use valid unique IDs, share one ID across every HWGW operation, and remain distinguishable on the same host. ✅ 2026-10-09
- [x] Run `test-scripts/batch-id-test.js` with split verification enabled in a RAM-constrained setup and verify every portion of a split operation has the same batch ID and equivalent timing arguments on multiple hosts. ✅ 2026-10-09
- [x] Put a target into each prep state, run `test-scripts/prep-id-test.js`, and verify prep IDs use the correct namespace, are shared by grow/weaken prep pairs, and cannot be mistaken for normal batch IDs. ✅ 2026-10-17
- [x] Re-audit the step 2 testing tasks and test scripts against the completed batch-ID implementation; update them where necessary. ✅ 2026-10-09

### 3. Track in-flight batches

- [x] Persist batch state between scheduler loop iterations.
- [x] Track target, batch ID, operation PIDs, worker hosts, and expected landing time.
- [x] Remove completed or expired batches from tracking.
- [x] Reconcile tracked state with `ns.isRunning()` or `ns.ps()` when necessary.
- [x] Stop relying on failed `ns.exec()` calls as accidental throttling.

Testing:

- [x] Validate each tracked batch's ID, target, expected landing time, and operation metadata against `ns.ps()`. ✅ 2026-10-17
- [x] Let a batch finish and verify its record is removed within a one-second reconciliation window. ✅ 2026-10-17
- [x] Kill one process from a multi-process batch and verify the stale PID is removed while live siblings remain tracked. ✅ 2026-10-17
- [x] Restart the scheduler while workers are active and verify their batch records are reconstructed before new work is dispatched for those targets. ✅ 2026-10-17
- [x] Run a multi-target soak test and confirm tracking stays bounded without appending another full pipeline while prior batches remain active. ✅ 2026-10-17

### 4. Enforce the pipeline limit

- [x] Count active batches separately for each target.
- [x] Schedule only enough batches to reach `PIPELINE`.
- [x] Maintain a persistent next-landing timestamp for each target.
- [x] Preserve `CHAIN_SPACER` between consecutive batch landings.
- [x] Prevent every scheduler loop from recreating a complete pipeline.

Testing:

- [x] After the step 4 implementation is complete, audit the finished behavior and generate the testing tasks and test scripts needed to validate it. ✅ 2026-10-17
- [x] Run `test-scripts/pipeline-limit-test.js` and verify one target reaches but never exceeds `PIPELINE`, refills while older batch IDs remain active, and maintains at least `CHAIN_SPACER` between tracked landing times. ✅ 2026-10-20
- [x] Run `test-scripts/batch-tracking-soak-test.js` for at least five minutes with multiple viable targets and verify every target remains bounded while incremental refills occur. ✅ 2026-10-20
- [x] Restart the scheduler with active batches, then rerun `test-scripts/pipeline-limit-test.js` and verify recovered landing times seed a correctly spaced refill without exceeding `PIPELINE`. ✅ 2026-10-20

### 5. Make batch dispatch atomic

Singleton lifecycle:

- [x] Bootstrap the scheduler with an internal version marker and enforce one network-wide owner. ✅ 2026-10-20
- [x] Automatically replace older or unversioned scheduler instances without killing their active workers. ✅ 2026-10-20
- [x] Launch the current scheduler twice and verify the second launch reports the existing PID without creating another persistent owner. ✅ 2026-10-30
- [x] Increment a test copy's singleton version, launch it over the current owner, and verify the old scheduler exits while the new scheduler reconstructs its active batches. ✅ 2026-11-02

- [x] Calculate whether enough aggregate RAM exists before launching a batch.
- [x] Record the thread allocation for every operation and worker.
- [x] Distinguish complete, partial, and failed dispatches.
- [x] Avoid launching an incomplete batch where practical.
- [x] Define safe cleanup or recovery behavior after a partial launch.

Testing:

- [x] After the step 5 implementation is complete, audit the finished behavior and generate the testing tasks and test scripts needed to validate it. ✅ 2026-10-20
- [x] Run `test-scripts/atomic-dispatch-test.js` with normal available RAM and verify complete batches expose all four phase allocations and matching live workers. ✅ 2026-10-20
- [x] Run `utility-scripts/atomic-dispatch-ram-pressure.js`, then `test-scripts/atomic-dispatch-test.js 20 120000 rejection`, and verify an insufficient-RAM attempt is rejected without launching any worker for that batch ID. ✅ 2026-10-20
- [x] Force one planned `ns.exec()` to fail after at least one worker launches, then verify the attempt is classified as failed or partial and all launched workers are killed. ✅ 2026-11-02
- [x] Rerun `test-scripts/pipeline-limit-test.js` and `test-scripts/batch-order-test.js` to verify atomic planning preserves the pipeline cap, landing spacing, and HWGW completion order. ✅ 2026-11-15

### 6. Improve preparation tracking

- [x] Track prep work that is already in flight for each target.
- [x] Prevent duplicate grow and weaken prep jobs.
- [x] Wait for scheduled prep work to land before reevaluating server state.
- [x] Transition cleanly from preparation to batching.
- [x] Handle targets that fall out of their prepared state during batching.

Testing:

- [x] After the step 6 implementation is complete, audit the finished behavior and generate the testing tasks and test scripts needed to validate it. ✅ 2026-10-30
- [x] Put a target below its funding threshold, run `test-scripts/prep-tracking-test.js`, and verify one grow/weaken prep is tracked until landing before batching begins. ✅ 2026-11-15
- [x] Put a target above its security threshold, run `test-scripts/prep-tracking-test.js`, and verify one weaken prep is tracked until landing before batching begins. ✅ 2026-11-15
- [x] Restart the scheduler during prep, rerun `test-scripts/prep-tracking-test.js`, and verify the existing prep is recovered without duplicate workers. ✅ 2026-11-15
- [x] Let a batched target fall out of prep, then verify the scheduler drains its active pipeline before launching prep work. ✅ 2026-11-15

### 7. Add operational visibility

- [x] Log batch IDs, targets, landing times, and thread allocations.
- [x] Show active pipeline depth per target.
- [x] Report incomplete dispatches and failed worker launches clearly.
- [x] Add a concise status view without flooding the script log.
- [x] Document how to start, monitor, and stop the scheduler safely.

Testing:

- [x] After the step 7 implementation is complete, audit the finished behavior and generate the testing tasks and test scripts needed to validate it. ✅ 2026-10-30
- [x] Run `test-scripts/scheduler-status-test.js` and verify the snapshot exposes scheduler identity, prep state, per-target state, pipeline depth, allocations, and recent dispatch attempts. ✅ 2026-11-16
- [x] Start a prepared target with `--test-fail-exec-after=1`, run `test-scripts/atomic-dispatch-test.js 20 120000 rollback`, and verify launched workers are rolled back. Remove the test flag before normal operation. ✅ 2026-11-16
- [x] Follow the scheduler operations guide in `README.md` to start, monitor, relaunch, and stop the scheduler without leaving a duplicate owner. ✅ 2026-11-16

### 8. Stabilize the live scheduler dashboard

- [x] Render target status as fixed-width columns with headers for target, state, pipeline depth, prep kind, and next landing time. ✅ 2026-11-16
- [x] Keep targets in a stable order between refreshes so unchanged targets remain on the same rows. ✅ 2026-11-16
- [x] Prevent long target names, job IDs, allocation details, and failure text from wrapping or shifting dashboard columns. ✅ 2026-11-16
- [x] Move variable-length job IDs and allocation details out of the live dashboard and keep them available in snapshots or one-shot reports. ✅ 2026-11-16
- [x] Reserve a stable, bounded section for the latest failure and keep it visible until a newer failure supersedes it. ✅ 2026-11-16
- [x] Add a configurable status interval, retain a sensible readable default, and support disabling the live dashboard for event-only logging. ✅ 2026-11-16
- [x] Update the scheduler operations guide with the dashboard columns, status interval option, and event-only mode. ✅ 2026-11-16

Testing:

- [x] Exercise prep, batching, draining, recovery, RAM rejection, and rollback with short and maximum-length values; verify rows stay aligned and the latest failure remains visible until a newer failure replaces it. ✅ 2026-12-16
- [x] Test the default interval, one custom interval, invalid interval handling, and event-only mode. ✅ 2026-12-16
- [x] Run one sustained scheduler session; verify refreshes preserve target order and column positions and the tail remains bounded without log flooding. ✅ 2026-12-16

### Live scheduler configuration

- [x] Allow relaunching `dynamic-hack-scheduler.js` with new options without manually killing the current instance. Support changing `--xp`, `--share`, dashboard settings and the tracking port. Keep a single owner, preserve active batches and prep jobs, and leave the current settings intact if the new options are invalid. ✅ 2026-12-18

## Darknet agent update

### Implement file processing

See [[Darknet file processing]] for the handling rules, home inventory, local map format and recovery behavior.

- [x] Define the supported purpose and handling rules for `.cache`, `.txt`, `.lit`, `.msg`, and `.json` files. ✅ 2026-12-18
- [x] Replace the unused single-cache lookup with processing for every relevant file on the host. ✅ 2026-12-18
- [x] Parse structured files safely and preserve raw content when parsing fails. ✅ 2026-12-18
- [x] Extract authentication clues, credentials, model information, and other actionable data. ✅ 2026-12-18
- [x] Store processed-file metadata so unchanged files are not reread and logged every loop. ✅ 2026-12-18
- [x] Associate discovered information with the source host in the darknet map. ✅ 2026-12-18
- [x] Keep an inventory manager running on `home`. Archive readable files and record cache rewards and oversized file metadata. ✅ 2026-12-18
- [x] Reuse exact matches and number conflicting copies while preserving source hosts and original files. ✅ 2026-12-18
- [x] Add concise logging for new information, parse failures, and skipped files. ✅ 2026-12-18
- [x] Preserve discovered files except consumable caches. ✅ 2026-12-18
- [x] Open each cache on its host, print the reward to the terminal, show a toast and save the reward and karma change. ✅ 2026-12-18

Tested with simulated Netscript hosts via `node --test tools/darknet*.test.mjs`.

- [x] Run one table-driven file-processing test covering every supported
  extension, multiple caches, and malformed, empty, duplicate, and oversized
  inputs. Verify failures do not stop scanning or propagation. ✅ 2026-12-18
- [x] Verify unchanged files are skipped and changed files are reprocessed. ✅ 2026-12-18
- [x] Verify extracted data is attributed to the source host and survives map
  updates. ✅ 2026-12-18
- [x] Verify home startup, duplicate launches, conflicting files, replay, full ports and recovery after an interrupted save. ✅ 2026-12-18
- [x] Verify cache retries, one terminal message and toast per successful opening, reward file processing and receipt delivery after restart. ✅ 2026-12-18

### Extend the server solver

- [ ] Step 1: Capture representative `getServerDetails()` results for every known server model and authentication challenge.
- [ ] Step 2: Define a solver-result structure containing success, attempted strategy, retry eligibility, and diagnostic context.
- [ ] Step 3: Refactor authentication strategies into a registry keyed by model ID instead of expanding one switch statement.
- [ ] Step 4: Complete and validate the `ZeroLogon` strategy, including the Heartbleed clue path.
- [ ] Step 5: Complete `FreshInstall_1.0` handling for known password formats and lengths without hard-coding one unchecked attempt.
- [ ] Step 6: Feed credentials and clues discovered by file processing into applicable solver strategies.
- [ ] Step 7: Add bounded retries and backoff so unsolved servers are not attacked every scan loop.
- [ ] Step 8: Record solver attempts and outcomes in the darknet map for use by other agents.
- [ ] Step 9: Add a safe fallback for unknown models that records details without wasting authentication attempts.
- [ ] Step 10: Document how to add and test another server-model strategy.

Testing:

- [ ] Run table-driven strategy tests with captured details and clues, covering
  successful and failed authentication, Heartbleed/file clues, and unknown
  models.
- [ ] Verify retry/backoff and concurrent-agent coordination prevent duplicate
  expensive attempts.
- [ ] Run one in-game traversal test spanning multiple model types and confirm
  successful authentication permits deployment.

## Matrix terminal background

Scope: `src/lib/matrix-bg.js` and its `getopts` dependency.

### Correctness and integration

- [x] Resolve the `getops.js`/`getopts.js` filename mismatch so `matrix-bg.js` can load its parser. ✅ 2026-10-17
- [x] Preserve `rainbow: false` during option normalization so rainbow mode is genuinely off by default. ✅ 2026-10-17
- [x] Validate the original numeric values as finite integers instead of validating `Math.floor(value)`. ✅ 2026-10-17
- [x] Accept every integer color offset, normalize it modulo 360, and make validation and help text agree. ✅ 2026-10-17
- [x] Repair the mojibake by using ASCII `deg` in logs and a Unicode escape for the initial Katakana character. ✅ 2026-10-17
- [x] Replace implicit global `sprintf` calls with template literals. ✅ 2026-10-17
- [x] Use `tprint` for raw help and status text so literal percent signs are not parsed as `sprintf` placeholders. ✅ 2026-10-17
- [x] Avoid Bitburner's reserved `run -t` thread flag by using `-l, --log` for the renderer log. ✅ 2026-10-17
- [x] Make cleanup idempotent and remove only DOM elements owned by the current instance. ✅ 2026-10-17

### Relaunchable singleton

- [x] Implement a singleton controller that works across separate Bitburner script processes rather than relying on the module-local `running` variable. ✅ 2026-10-17
- [x] Store ownership and live configuration in a documented shared-window registry. ✅ 2026-10-17
- [x] Have the first instance claim ownership and continue rendering. ✅ 2026-10-17
- [x] When the script is launched again, send the newly parsed options to the active owner and exit the new process cleanly. ✅ 2026-10-17
- [x] Make the active owner consume configuration changes and update delay, hue, blur, opacity, random color, and rainbow behavior without recreating duplicate canvases. ✅ 2026-10-17
- [x] Include an instance token and PID in the registry so stale state cannot impersonate a live owner. ✅ 2026-10-17
- [x] Version the singleton protocol and automatically replace an older owner after renderer code changes. ✅ 2026-10-17
- [x] Detect a stale owner record, clear it safely, and allow a new instance to take ownership. ✅ 2026-10-17
- [x] Release singleton state during `ns.atExit()` without clearing ownership that belongs to a replacement instance. ✅ 2026-10-17
- [x] Define predictable behavior for simultaneous launches so exactly one renderer remains active. ✅ 2026-10-17
- [x] Add a `--stop` option that asks the active owner to clean up and exit without requiring a manual `kill` command. ✅ 2026-10-17

### Rendering and UI resilience

- [x] Give every rain drop an independent hue selected from a range around the configured base hue. ✅ 2026-10-17
- [x] Move rainbow color cycling from a canvas-wide CSS filter into per-drop rendering while retaining each drop's independent color phase. ✅ 2026-10-17
- [x] Add a live-configurable `--spread` option from 0-360 degrees, including a zero-width single-color mode. ✅ 2026-10-17
- [x] Establish an isolated stacking context and transparent terminal layer so the canvas renders behind terminal content. ✅ 2026-10-17
- [x] Size the canvas from the current terminal container instead of `window.screen`. ✅ 2026-10-17
- [x] Recalculate canvas dimensions and column count when the window or terminal layout changes. ✅ 2026-10-17
- [x] Replace the fixed 256-column count and hard-coded vertical reset value with values derived from canvas dimensions and character size. ✅ 2026-10-17
- [x] Preserve blur while rainbow hue animation is active. ✅ 2026-10-17
- [x] Set an explicit font, font size, text baseline, and device-pixel-ratio strategy for consistent rendering. ✅ 2026-10-17
- [x] Pause or reduce drawing work while the terminal is hidden, and resume when it becomes visible. ✅ 2026-10-17
- [x] Add `--no-pause` to keep the canvas mounted and drawing when the browser tab is hidden or navigation removes the terminal node. ✅ 2026-10-18
- [x] Add `-i`/`--init-color` so the first drop in each newly created column uses a fixed hue before reverting to normal color behavior on reset. ✅ 2026-10-18
- [x] Handle a missing or replaced terminal DOM node without leaving a stale canvas behind. ✅ 2026-10-17
- [x] Restore any terminal attributes or styles changed by the script during cleanup. ✅ 2026-10-17
- [x] Observe new terminal output and assign status colors to drops born during `ERROR:`, `FAIL:`, `WARN:`, `WARNING:`, `INFO:`, and `PASS:` windows, retaining each color until that drop resets. ✅ 2026-10-20

### Maintainability and user experience

- [x] Separate option parsing, validation, rendering, DOM lifecycle, and singleton messaging into focused functions. ✅ 2026-10-17
- [x] Derive aliases, defaults, and parser types from one option-definition source. ✅ 2026-10-17
- [x] Document that direct DOM access depends on Bitburner UI internals and may require maintenance after game updates. ✅ 2026-10-17
- [x] Add concise startup, live-reconfiguration, stop, and recovery messages without logging every animation frame. ✅ 2026-10-17
- [x] Document example commands for default, fixed-color, random-color, rainbow, reconfiguration, and stop behavior in `--help`. ✅ 2026-10-17

Testing:

- [x] Run lint and syntax checks on `matrix-bg.js` and `getops.js`. ✅ 2026-10-17
- [x] Run `--help`; verify every short and long option, accepted range, default, example, and terminal-DOM warning is accurate. ✅ 2026-10-17
- [x] Run with `-l` and `--log`; verify Bitburner accepts both forms and opens the persistent owner's log without creating another renderer. ✅ 2026-10-17
- [x] Launch with no arguments; verify the canvas is behind the terminal, the log reports rainbow off, and the default values are delay 33, hue 0, opacity 25, blur 0, and spread 0. ✅ 2026-10-17
- [x] Test `-b N` and `--blur N`; verify both apply the same blur value. ✅ 2026-10-17
- [x] Test `-c DEG` and `--color DEG`; verify both apply the same hue offset. ✅ 2026-10-17
- [x] Test `-d MS` and `--delay MS`; verify both apply the same frame delay. ✅ 2026-10-17
- [x] Test `-o PCT` and `--opacity PCT`; verify both apply the same opacity. ✅ 2026-10-17
- [x] Test `-R SEC` and `--rainbow SEC`; verify both apply the same rainbow duration. ✅ 2026-10-17
- [x] Test `-S DEG` and `--spread DEG`; verify both apply the same color range. ✅ 2026-10-17
- [x] Test `--rainbow` with no duration and verify it uses 10 seconds; then test explicit durations of 1 and 100 seconds. ✅ 2026-10-17
- [x] Verify invalid numeric input is rejected: empty values, decimals, `NaN`, `Infinity`, booleans, and values just outside each documented range. ✅ 2026-10-17
- [x] Verify negative and greater-than-359 color offsets wrap correctly, including `--color -120`, `--color 360`, and `--color 480`. ✅ 2026-10-17
- [x] Verify unexpected positional arguments and unknown flags print a useful error and help text without creating a canvas. ✅ 2026-10-17
- [x] Verify `--random` selects a valid hue and overrides an accompanying `--color` value. ✅ 2026-10-17
- [x] Verify simultaneous drops use visibly different hues and a respawned drop receives a new hue. ✅ 2026-10-17
- [x] Compare `--spread 0`, `--spread 60`, `--spread 120`, and `--spread 360`; verify zero is single-color and larger values increase variety. ✅ 2026-10-17
- [x] Run with `--rainbow 10`; verify drops retain separate color phases, complete a cycle in about ten seconds, and preserve the configured blur. ✅ 2026-10-17
- [x] Relaunch with different color, spread, delay, opacity, blur, and rainbow values; verify the original PID applies all changes without adding another persistent process, canvas, or stylesheet. ✅ 2026-10-17
- [x] Launch multiple configurations nearly simultaneously; verify exactly one renderer owns the shared registry and remains active. ✅ 2026-10-17
- [x] Start an older protocol version or inject stale ownership state, then relaunch and verify the incompatible or stale owner is replaced safely. ✅ 2026-10-17
- [x] Use `--stop`; verify the owner exits and removes its canvas, stylesheet, container marker, observer, and shared registry state. ✅ 2026-10-17
- [x] Resize the game window horizontally and vertically; verify canvas pixels remain sharp, dimensions track the terminal, and columns are added or removed without gaps. ✅ 2026-10-17
- [x] Change browser zoom or move between displays with different scaling; verify device-pixel-ratio resizing keeps text sharp and correctly sized. ✅ 2026-10-17
- [x] Navigate away from the terminal; verify drawing pauses and its canvas detaches, then return and verify a single correctly sized canvas reattaches and rendering resumes. ✅ 2026-10-17
- [x] Leave the browser tab hidden for at least one minute; verify animation work remains paused and resumes without a burst or duplicated renderer. ✅ 2026-10-17
- [x] Test normal `--stop`, manual PID kill, script error, stale-owner recovery, and terminal DOM replacement; verify each path leaves no unintended DOM markers or elements. ✅ 2026-10-17
- [x] Run a 30-minute soak test while resizing, navigating, and live-reconfiguring; verify bounded memory usage, one owner, one canvas, and no repeated log noise. ✅ 2026-10-17
- [x] Smoke-test against the current Bitburner release and record the terminal selector and wrapper hierarchy observed during the test. ✅ 2026-10-17
- [ ] Test both `-i` and `--init-color` in one run with spread and rainbow;
  verify the initial sweep uses the requested hue, later drops use the normal
  palette, and a status flash takes priority for newly created columns.
- [ ] Compare one `--no-pause` run with the default while navigating away and
  hiding/restoring the tab; verify continuous rendering versus clean pause and
  resume without duplicate renderers.
- [ ] Trigger `INFO`/`PASS`, `WARN`/`WARNING`, and `ERROR`/`FAIL` pairs; verify
  each alias pair maps to the same expected color and only newly born drops are
  affected until reset.
- [ ] Trigger overlapping severities in rainbow mode; verify the highest active
  severity wins, status drops remain fixed, and ordinary drops keep cycling.
- [ ] Navigate away and rerender the terminal after a status flash; verify the
  observer reconnects once and does not replay historical status messages.

## IPvGO

- [ ] Improve gameplay strategy and automation in `playGo.js`.
  - [ ] Evaluate legal moves using board position, liberties and nearby chains.
  - [ ] Identify opportunities to capture opposing chains and defend threatened friendly chains.
  - [ ] Estimate territory control and prioritize moves that secure points in the endgame.
  - [ ] Choose opponents based on the desired faction bonus and past performance.
  - [ ] Decide when to pass based on the score, remaining useful moves and whether the opponent passed.
  - [ ] Track wins, losses and win rates by opponent and board size to compare strategies.
  - [ ] Add automated regression tests using fixed board positions for captures, defense, legal moves and passing.

## General script review

For each script, review correctness, argument handling, error handling, RAM usage,
logging, infinite-loop pacing, interactions with other scripts, and stale or
duplicated behavior.

### Bitburner 3.0.2 review ? 2026-12-16

See [[Bitburner 3.0.2 review]] for the release comparison, corporate findings and test results. Paths below are relative to `src/`. The earlier 3.0.0 checklist is historical.

- [x] Verify the local definitions against the official 3.0.2 tag and inventory all 51 scripts.
- [x] Run syntax, undefined-name and direct API member checks. Confirm the five worker argument contracts.
- [x] Review `corp-automator.js` for unlocks, export ownership, purchasing and telemetry.
- [x] Verify launcher PID reporting and correct the stale `scp` assumption. The 3.0.2 signature returns a boolean.
- [x] Restore full ESLint by aligning TypeScript and TypeScript-ESLint versions. See the [validation baseline](../README.md#review-baseline-on-2026-12-16).
- [ ] Decide which manual export routes the corporation automator may replace.
- [x] Add optional shared boost purchase limits to `corp-automator.js`. Run `node --test tools/corp-budget.test.mjs` to check proportional allocation.
- [ ] Verify `--boost-budget` and `--cash-reserve` in game across normal and bonus cycles. Compare telemetry with actual purchases and check for persistent orders after shutdown.
- [ ] Check stock cash reserves across multiple orders in a single tick.
- [ ] Review individual opener results in `helpers.js` when only some operations succeed.

### Per-script verification

For each file, review the criteria above and record findings. Check compatibility only after verifying signatures, return values, RAM, normal and failure paths, logging, startup and shutdown in 3.0.2. Exercise libraries through their callers. Use the specific scenarios in [[Bitburner 3.0.2 review]].

#### Top-level scripts

- [ ] Code review - `Stock-trader.js`
- [ ] Bitburner 3.0.2 compatibility - `Stock-trader.js`
- [ ] Code review - `automate.js`
- [ ] Bitburner 3.0.2 compatibility - `automate.js`
- [ ] Code review - `buyBack.js`
- [ ] Bitburner 3.0.2 compatibility - `buyBack.js`
- [ ] Code review - `check_karma.js`
- [ ] Bitburner 3.0.2 compatibility - `check_karma.js`
- [ ] Code review - `connection-path.js`
- [ ] Bitburner 3.0.2 compatibility - `connection-path.js`
- [ ] Code review - `contract-solvers.js`
- [ ] Bitburner 3.0.2 compatibility - `contract-solvers.js`
- [x] Code review - `corp-automator.js`
- [ ] Bitburner 3.0.2 compatibility - `corp-automator.js`
- [ ] Code review - `custom-stats.js`
- [ ] Bitburner 3.0.2 compatibility - `custom-stats.js`
- [ ] Code review - `darknet-agent.js`
- [ ] Bitburner 3.0.2 compatibility - `darknet-agent.js`
- [ ] Code review - `dynamic-hack-scheduler.js`
- [ ] Bitburner 3.0.2 compatibility - `dynamic-hack-scheduler.js`
- [ ] Code review - `gang-manager.js`
- [ ] Bitburner 3.0.2 compatibility - `gang-manager.js`
- [ ] Code review - `global-killall.js`
- [ ] Bitburner 3.0.2 compatibility - `global-killall.js`
- [ ] Code review - `grow.js`
- [ ] Bitburner 3.0.2 compatibility - `grow.js`
- [ ] Code review - `hack.js`
- [ ] Bitburner 3.0.2 compatibility - `hack.js`
- [ ] Code review - `hacknet-automator.js`
- [ ] Bitburner 3.0.2 compatibility - `hacknet-automator.js`
- [ ] Code review - `helpers.js`
- [ ] Bitburner 3.0.2 compatibility - `helpers.js`
- [ ] Code review - `joesguns-xp.js`
- [ ] Bitburner 3.0.2 compatibility - `joesguns-xp.js`
- [ ] Code review - `message-test.js`
- [ ] Bitburner 3.0.2 compatibility - `message-test.js`
- [ ] Code review - `playGo.js`
- [ ] Bitburner 3.0.2 compatibility - `playGo.js`
- [ ] Code review - `purchase-servers.js`
- [ ] Bitburner 3.0.2 compatibility - `purchase-servers.js`
- [ ] Code review - `share.js`
- [ ] Bitburner 3.0.2 compatibility - `share.js`
- [ ] Code review - `shareRam.js`
- [ ] Bitburner 3.0.2 compatibility - `shareRam.js`
- [ ] Code review - `template.js`
- [ ] Bitburner 3.0.2 compatibility - `template.js`
- [ ] Code review - `weaken.js`
- [ ] Bitburner 3.0.2 compatibility - `weaken.js`

#### lib

- [ ] Code review - `lib/getopts.js`
- [ ] Bitburner 3.0.2 compatibility - `lib/getopts.js`
- [ ] Code review - `lib/matrix-bg.js`
- [ ] Bitburner 3.0.2 compatibility - `lib/matrix-bg.js`

#### utility-scripts

- [ ] Code review - `utility-scripts/atomic-dispatch-ram-pressure.js`
- [ ] Bitburner 3.0.2 compatibility - `utility-scripts/atomic-dispatch-ram-pressure.js`
- [ ] Code review - `utility-scripts/joeguns-weaken.js`
- [ ] Bitburner 3.0.2 compatibility - `utility-scripts/joeguns-weaken.js`
- [ ] Code review - `utility-scripts/prep-state-setup.js`
- [ ] Bitburner 3.0.2 compatibility - `utility-scripts/prep-state-setup.js`
- [ ] Code review - `utility-scripts/ram-pressure-worker.js`
- [ ] Bitburner 3.0.2 compatibility - `utility-scripts/ram-pressure-worker.js`

#### test-scripts

- [ ] Code review - `test-scripts/ANSI-tail-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/ANSI-tail-test.js`
- [ ] Code review - `test-scripts/atomic-dispatch-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/atomic-dispatch-test.js`
- [ ] Code review - `test-scripts/batch-id-report.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/batch-id-report.js`
- [ ] Code review - `test-scripts/batch-id-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/batch-id-test.js`
- [ ] Code review - `test-scripts/batch-order-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/batch-order-test.js`
- [ ] Code review - `test-scripts/batch-tracking-helpers.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/batch-tracking-helpers.js`
- [ ] Code review - `test-scripts/batch-tracking-lifecycle-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/batch-tracking-lifecycle-test.js`
- [ ] Code review - `test-scripts/batch-tracking-repair-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/batch-tracking-repair-test.js`
- [ ] Code review - `test-scripts/batch-tracking-report.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/batch-tracking-report.js`
- [ ] Code review - `test-scripts/batch-tracking-restart-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/batch-tracking-restart-test.js`
- [ ] Code review - `test-scripts/batch-tracking-soak-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/batch-tracking-soak-test.js`
- [ ] Code review - `test-scripts/bg-status-flash-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/bg-status-flash-test.js`
- [ ] Code review - `test-scripts/part-7-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/part-7-test.js`
- [ ] Code review - `test-scripts/pipeline-limit-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/pipeline-limit-test.js`
- [ ] Code review - `test-scripts/prep-id-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/prep-id-test.js`
- [ ] Code review - `test-scripts/prep-tracking-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/prep-tracking-test.js`
- [ ] Code review - `test-scripts/scheduler-status-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/scheduler-status-test.js`
- [ ] Code review - `test-scripts/wait-for-batch-id.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/wait-for-batch-id.js`
- [ ] Code review - `test-scripts/worker-args-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/worker-args-test.js`
- [ ] Code review - `test-scripts/worker-contract-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/worker-contract-test.js`
- [ ] Code review - `test-scripts/worker-test.js`
- [ ] Bitburner 3.0.2 compatibility - `test-scripts/worker-test.js`

## Historical record ? 3.0.0

Open checks moved to the 3.0.2 review. The completed items below describe the November baseline.

### Bitburner 3.0.0 compatibility review criteria

- [x] Compare every Netscript API call with the Bitburner 3.0.0 definitions. ✅ 2026-11-19
- [x] Check changed method signatures, option objects, return values, and async behavior. ✅ 2026-11-19
- [x] Check renamed, removed, deprecated, or newly singularity-gated APIs. ✅ 2026-11-19
- [x] Verify script paths, imports, `scp`, and remote `exec` behavior. ✅ 2026-11-19
- [x] Verify all worker argument positions and process-identity assumptions. ✅ 2026-11-19
- [x] Check RAM-cost-sensitive APIs and ensure scripts have enough host RAM. ✅ 2026-11-19
- [x] Run ESLint and syntax validation across all scripts. ✅ 2026-11-19

- [x] Record any required migration changes before implementing them. ✅ 2026-11-19

### Bitburner 3.0.0 compatibility updates

Keep the tasks in this section limited to changes required by Bitburner 3.0.0.
General correctness and maintainability recommendations belong in the existing
review sections above.

Static review baseline (2026-11-19):

- [x] Inventory all 51 JavaScript files under `src`, including library, utility,
  and test scripts.
- [x] Compare repository API usage with the official v3.0.0 release notes and
  `v3.0.0` `NetscriptDefinitions.d.ts`.
- [x] Run `node --check` on all 51 JavaScript files; all passed.
- [x] Run a compatibility-focused ESLint pass with the built-in parser after
  the project TypeScript-ESLint configuration failed to load. It found three
  pre-existing undefined-name errors, recorded under General script review.


Review evidence:

- [x] All relative imports resolve to files in `src`; root-relative script
  constants used by `run`, `exec`, `scp`, and `getScriptRam` match repository
  paths.
- [x] All scheduler worker launches use the shared positional contract
  `target`, `stock`, `delay`, `batchId`. PID+host tracking is used after launch,
  and the batch ID preserves process-signature uniqueness when equivalent jobs
  share a host. The deterministic worker contract test passed all five cases.
- [x] Remote production dispatchers calculate worker RAM and limit threads to
  available host RAM before `exec`. Dispatch failures return PID 0 and are
  either rolled back or reported. The game accounts for the v3.0.0 per-method
  Hacknet RAM costs through each script's calculated total RAM.
