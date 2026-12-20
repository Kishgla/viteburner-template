---
status: resolved
trigger: "I just noticed that joesguns has a hacking level requirement of 10 but the dynamic hack scheduler ignores that and uses up extra RAM when that level requirement is not met."
created: 2026-12-20T05:46:43-08:00
updated: 2026-12-20T05:54:00-08:00
---

## Reproduction

With root access, spare RAM, `--xp` and a level 10 requirement on `joesguns`, the simulated v13 scheduler launched 40 XP threads at hacking level 9. Regular batches correctly waited. In a separate run with sharing enabled, raising the requirement above the player's level left tagged XP jobs running.

## Resolution

The spare XP path checked only root access when launching and only the configured flag when keeping jobs. Scheduler v14 checks the current requirement and root access each pass before allocating or retaining XP. An unknown requirement blocks XP. The dashboard still records the configured flag. Sharing can use the spare RAM until XP becomes available.

## Verification

- Both new regression tests reproduced the issue on v13. With v14, the level 9 simulation started zero XP threads. At level 10, six normal batches started and the remaining RAM supported ten XP threads without a restart.
- A raised or missing requirement released tagged XP jobs while preserving manual grow jobs and existing share workers.
- All 139 Node tests passed. Targeted ESLint, Prettier and whitespace checks passed. Repository validation still reported 20 lint errors, 606 TypeScript diagnostics and 26 formatting findings. Using the documented PID-only overload of `ns.kill` removed one TypeScript diagnostic.
- Live Bitburner verification remains pending. The fix and tests are in `1dd6a07`.
