---
gsd_state_version: "1.0"
current_phase: 1
current_phase_name: A solver I can explain
status: planning
stopped_at: Hacknet spending limits passed local tests. In-game confirmation is pending.
last_updated: "2026-12-23T00:42:51.613Z"
last_activity: 2026-12-20
last_activity_desc: Limited Hacknet reinvestment to its own unspent earnings after one starter node.
state_head: 6d5b697fb3d5e068f6f6c3152ca6227b1a4a5e2e
progress:
  total_phases: 2
  completed_phases: 0
  total_plans: 0
  completed_plans: 0
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-20)

**Core value:** I should be able to explain why the code works and apply what I learned to the next problem.
**Current focus:** Phase 1 — A solver I can explain

## Current Position

Phase: 1 of 2 (A solver I can explain)
Plan: None yet
Status: Ready to discuss
Last activity: 2026-12-20 — Hacknet now recovers its starter cost and pays for later purchases from its own earnings.

Progress: [░░░░░░░░░░] 0%

## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: —
- Total execution time: 0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: None
- Trend: No data yet

## Accumulated Context

### Decisions

See the key decisions in PROJECT.md.

- I chose Proper 2-Coloring of a Graph on `n00dles` and shared the prompt and input for `contract-oKhEde.cct`.
- Ask me to explain my approach and trace a concrete example before we implement it together. If I get stuck, offer a small hint or counterexample and wait for me to try again. Keep solutions out of plans and test helpers.
- I authorized default submission for all tested solvers, including new ones. This supersedes Phase 2's original manual submission step. I can submit manually before starting a scan and I confirm live acceptance.
- `run contract-solvers.js` checks each exact game type before its first attempt and tries each eligible contract once per scan. Network scans continue after errors. Normal output groups unresolved files by type with a count and one example location per type.
- The scheduler requests a read-only preview on home every ten minutes. It selects the smaller installed scanner, shows one toast and prints a solvable count only when positive. `automate.js` preserves space for it at startup. Use `run contract-solvers.js --preview --details` to see prompts, candidate answers and tries. Append a host and filename to inspect one example.
- Scheduler v15 prefers `joesguns` and falls back to `n00dles` for XP. Each target requires root access and its current hacking level. Sharing can use all spare RAM if neither qualifies.
- The player chose one automatic Hacknet starter node. Further purchases use the smaller of 10% of current cash per second and unspent Hacknet cash earnings since the last install. Starter and manual costs count.

### Pending Todos

None yet.

### Blockers/Concerns

The player confirmed that Bitburner accepted the graph answer on `n00dles` and awarded Alpha Enterprises reputation. The live preview and attempt count check remain unverified.

The player traced a greedy counterexample, built the triangle solver and copied each row to preserve the original input. The simulated scan of `hong-fang-tea / contract-n7AoFe.cct` submitted `16` once. Live acceptance of this triangle answer is unconfirmed.

The player traced three combinations for 12 and explained the coin ordering rule, the dead end at a remainder of 2 and the reuse of cached counts. The simulated scan submitted `7914530` once for `sigma-cosmetics / contract-yyuQ27.cct`. The simulated preview kept all ten tries. Live acceptance is unconfirmed.

The player explained how the keyword repeats and the alphabet wraps after Z. They traced R with K yielding B and R with B yielding S at the start of the third keyword repetition. Bitburner accepted the syscore answer and eight other Vigenère answers, as confirmed by the player. The simulated targeted preview for `syscore / contract-e7uk9H.cct` kept all ten tries.

Live confirmation of scheduler RAM, preview notifications, XP eligibility and the darknet startup checks remains pending.

### Quick Tasks Completed

| # | Description | Date | Commit | Directory |
|---|-------------|------|--------|-----------|
| 261218-w56 | Discover and route coding contracts | 2026-12-19 | 28d2d34 | [261218-w56-discover-and-route-coding-contracts](./quick/261218-w56-discover-and-route-coding-contracts/) |
| 261219-3wn | Register the graph coloring solver and preview its answer | 2026-12-19 | 454238f | [261219-3wn-register-the-graph-coloring-solver](./quick/261219-3wn-register-the-graph-coloring-solver/) |
| 261219-44t | Submit tested graph coloring answers and keep a read-only preview | 2026-12-19 | 0d7a9ba | [261219-44t-submit-tested-graph-coloring-answers](./quick/261219-44t-submit-tested-graph-coloring-answers/) |
| 261219-602 | Test and submit minimum triangle path sums | 2026-12-19 | 9d485be | [261219-602-register-test-and-submit-minimum-triangl](./quick/261219-602-register-test-and-submit-minimum-triangl/) |
| 261219-saq | Preview Total Ways to Sum II | 2026-12-19 | 2f5a276 | [261219-saq-preview-total-ways-to-sum-ii](./quick/261219-saq-preview-total-ways-to-sum-ii/) |
| 261219-uex | Submit tested contract answers by default | 2026-12-19 | 8e665c9 | [261219-uex-auto-submit-tested-contract-answers](./quick/261219-uex-auto-submit-tested-contract-answers/) |
| 261219-upu | Scan all hosts and report unsolved contracts | 2026-12-19 | db87c0f | [261219-upu-scan-all-hosts-and-report-unsolved-contr](./quick/261219-upu-scan-all-hosts-and-report-unsolved-contr/) |
| 261219-ven | Schedule compact contract previews and group unresolved types | 2026-12-19 | 28513f8 | [261219-ven-schedule-compact-contract-previews](./quick/261219-ven-schedule-compact-contract-previews/) |
| 9 | Show every contract reward without a cap and keep unresolved contracts grouped | 2026-12-20 | f3f9ed3 | — |
| 261220-5xr | Register and test Vigenère encryption for syscore | 2026-12-20 | 688efb2 | [261220-5xr-register-and-test-vigenere-encryption-fo](./quick/261220-5xr-register-and-test-vigenere-encryption-fo/) |
| 11 | Record nine confirmed Vigenère solves and the player's explanation | 2026-12-20 | 750601b | — |
| 12 | Add --help and -h to the dynamic hack scheduler | 2026-12-20 | f8cbcd4 | — |
| 13 | Launch the Matrix background with custom settings from automate.js | 2026-12-20 | 7453263 | — |
| 14 | Prefix solvable contract notifications with INFO for the Matrix background | 2026-12-20 | 10c58ce | — |
| 261220-87r | Use n00dles as the scheduler XP fallback for joesguns | 2026-12-20 | 170448f | [261220-87r-use-n00dles-as-the-scheduler-xp-fallback](./quick/261220-87r-use-n00dles-as-the-scheduler-xp-fallback/) |
| 261220-8cv | Limit Hacknet spending to earned income after one starter node | 2026-12-20 | f2f8d20 | [261220-8cv-limit-hacknet-automation-spending-to-ear](./quick/261220-8cv-limit-hacknet-automation-spending-to-ear/) |
| 17 | Abbreviate current, target and remaining XP in the BitNode tooltip | 2026-12-22 | 29353d3 | — |
| 18 | Commit the existing Total Number of Primes solver and scan and preview tests | 2026-12-22 | 6d5b697 | — |

## Deferred Items

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-12-20 06:04
Stopped at: Hacknet spending limits passed local tests. In-game confirmation is pending.
Resume file: None
