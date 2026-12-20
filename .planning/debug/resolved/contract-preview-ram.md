---
status: resolved
trigger: "Scheduled contract previews showed neither a toast nor a terminal result on a 32 GiB home."
created: 2026-12-20T02:46:30-08:00
updated: 2026-12-20T03:11:14-08:00
---

## Symptoms

The scheduler could silently skip the ten-minute preview. The player reported 6.35 GiB free after launching the scheduler and 2.9 GiB after starting the progress bar. The player requested a toast after each preview and a terminal line only for a positive solvable count.

## Evidence

- The player measured 17 GiB for `contract-solvers.js`, including 15 GiB for `codingcontract.getContract`.
- The player measured 21.25 GiB for an intermediate scheduler build. Its `mem` breakdown included a 10 GiB charge for `codingcontract.attempt`. The scheduler had a property and parameter named `attempt` and no calls to that API.
- Replaying scheduler v11 in memory reproduced seven failing tests. With 20 GiB available, a simulated 20 GiB scanner started, a 21 GiB scanner failed, and dashboard mode showed no warning. Changing the exact-fit comparison also broke the test for reclaiming all available overflow.

## Resolution

Commit `eaaefcc` contains the changes and tests. Scheduler v13 renames the dispatch field, reuses one hack analysis result and excludes the launcher's `spawn` cost from the running owner. Estimated costs are 11.25 GiB at launch and 9.25 GiB for the owner.

The preview reads types first and uses a zero-delay spawn to replace discovery with the checker. It shares the full scanner's validation and notification code and never submits an answer. Estimated peak use is 9 GiB. Startup and batch planning account for installed costs. At the deadline the scheduler can yield its own tagged XP and share jobs on home. It warns once after a persistent five-second shortage or a launch failure.

## Verification

All 123 local tests passed. The 32 GiB simulation started the scheduler, Hacknet and BitNode progress, skipped server purchases to keep preview space and used 28.8 GiB during discovery. XP resumed after the preview. Compact output matched the full scanner's preview and spent no tries.

ESLint and Prettier passed for the ten changed scripts and tests. Repository validation still reported 20 lint errors, 608 TypeScript diagnostics and 26 formatting differences, compared with 20, 613 and 27 before this work.

## Live follow-up

The player can confirm the installed RAM costs with `mem`, the running owner's allocation in Active Scripts, the toast after ten minutes and the unchanged number of tries. Those results remain unverified.
