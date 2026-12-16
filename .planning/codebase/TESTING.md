---
last_mapped_commit: 0c219145be14b7dd6872cd4abbca90134b048abe
last_mapped_at: 2026-12-16
---
# Testing Patterns

**Analysis Date:** 2026-12-16

## Test Framework

**Runner**
- Bitburner executes Netscript main functions. No packaged runner or test script appears in `package.json`.
- Run `npm run dev` on the development machine for Viteburner synchronization. The watch patterns in `vite.config.ts` include JavaScript under `src/test-scripts/`.

**Assertion Library**
- `src/test-scripts/worker-contract-test.js` evaluates Boolean conditions and prints PASS or FAIL with ns.tprint. Read the summary because normal script completion can include failures.

**Run Commands**

Run in the Bitburner terminal on home with synced files. The isolated contract check needs no scheduler.

```text
run test-scripts/worker-contract-test.js
```

For live checks, use an active scheduler publishing on port 20. Starting `src/dynamic-hack-scheduler.js` schedules real game actions and can replace a different scheduler version. Start it only when needed.

```text
run dynamic-hack-scheduler.js 20
run test-scripts/batch-tracking-report.js 20
run test-scripts/batch-tracking-lifecycle-test.js
```

## Test File Organization

- Put executable checks under `src/test-scripts/` with a descriptive -test.js suffix like `src/test-scripts/batch-order-test.js`.
- Keep reusable readers in `src/test-scripts/batch-tracking-helpers.js` and diagnostic output in `src/test-scripts/batch-tracking-report.js`.
- `src/message-test.js` sits outside the main test directory.

## Test Structure

The case loop in `src/test-scripts/worker-contract-test.js` creates fresh state for each worker invocation.

```js
const calls = [];
await test.worker(makeNs(test.stock, calls));
const sleepCalls = calls.filter((call) => call.name === 'sleep');
const actionCalls = calls.filter((call) => call.name === test.action);
```

- Verify one delay, one action, their order, the target and applicable stock option. The summary counts failures across five cases in `src/test-scripts/worker-contract-test.js`.
- No global setup or teardown appears in `package.json`. Live checks have individual side effects. `src/test-scripts/batch-tracking-restart-test.js` restarts the scheduler with its original arguments.

## Mocking

- Use a hand-built ns object like makeNs in `src/test-scripts/worker-contract-test.js`. Supply flags and record calls through async methods.

```js
flags: () => ({ _: args, debug: false }),
sleep: async (delay) => { calls.push({ name: 'sleep', delay }); },
```

- Keep the actual worker main functions from `src/hack.js`, `src/grow.js` and `src/weaken.js` under test.
- Use live processes and port data for lifecycle checks in `src/test-scripts/batch-tracking-lifecycle-test.js`.

## Fixtures and Factories

- `src/test-scripts/worker-contract-test.js` constructs positional arguments inline. DELAY is 25 milliseconds and BATCH_ID identifies the test.

```js
const args = ['n00dles', stock, DELAY, BATCH_ID];
```

- The live fixture in `src/test-scripts/batch-tracking-lifecycle-test.js` is the first matching tracked batch. An omitted target accepts any batch.

## Coverage

- No coverage threshold, reporting command, test watch mode or aggregate suite command appears in `package.json`. Viteburner file watching in `vite.config.ts` handles synchronization.

## Test Types

- **Unit** — `src/test-scripts/worker-contract-test.js` isolates argument handling without modifying game servers.
- **Integration** — `src/test-scripts/batch-tracking-lifecycle-test.js` compares process lifetimes against snapshot removal.
- **End-to-end** — `src/test-scripts/batch-tracking-restart-test.js` checks recovery during active work. No separate browser framework appears in `package.json`.

## Common Patterns

**Async Testing**

Use the shared predicate waiter from `src/test-scripts/batch-tracking-helpers.js`. The lifecycle check in `src/test-scripts/batch-tracking-lifecycle-test.js` uses a 120,000 ms default timeout per stage, 25 ms process polling and 1,000 ms maximum removal lag.

```js
const first = await waitForSnapshot(ns, port, (snapshot) => batchesForTarget(snapshot, target).length > 0, timeout);
```

**Error Testing**

`src/test-scripts/batch-tracking-lifecycle-test.js` distinguishes absent batches from stalled workers and delayed removal. Check port selection and active batch availability when the first stage fails.

```js
if (!first) {
  ns.tprint('FAIL: timed out waiting for a tracked batch.');
  return;
}
```

---

*Testing analysis: 2026-12-16*
