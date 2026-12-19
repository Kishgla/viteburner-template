---
phase: quick-261219-3wn
plan: "01"
status: complete
subsystem: coding-contracts
tags: [bitburner, netscript, graph-coloring]
requires:
  - phase: quick-261218-w56
    provides: Standalone contract scanner and solver registry
provides:
  - Exact graph contract routing and a manual preview
  - Local graph validity and scanner regression tests
affects: [manual-submission]
tech-stack:
  added: []
  patterns: [Netscript JSDoc, Node test runner]
key-files:
  created: []
  modified: [src/contract-solvers.js, tools/contract-solvers.test.mjs]
key-decisions:
  - Keep automatic submission limited to the exact subarray game type.
  - Validate graph answers without requiring a particular color order.
requirements: [SOLVE-01, TEST-01, TEST-02, LIVE-01]
duration: 2min
completed: 2026-12-19
---

# Quick task 261219-3wn — Graph coloring preview

The scanner recognizes `Proper 2-Coloring of a Graph` and prints the player's answer, including `[]`, with the contract details and remaining tries. It stops at the preview before any graph submission or later contract read.

## Changes

- Kept the player's algorithm and queue unchanged. Added graph input, neighbor and result types based on the local Netscript declarations.
- Added a data shape check to the registry dispatch and retained both subarray names. Scanner errors stop the scan without a graph attempt.
- Tested an even cycle, disconnected components, isolated vertices, a triangle and a later odd cycle. Mock scanner tests checked both preview outcomes and a mismatched input.

## Verification

- Implementation and tests committed in `454238f`. Before integration, four tests failed because graph lookup returned false, dispatch returned null and the scanner reported an unsupported contract.
- `node --test tools/contract-solvers.test.mjs` passed all 14 tests. Both simulated previews retained all four tries and recorded zero submissions.
- `node --test tools/*.test.mjs` passed all 61 tests with none skipped.
- The solver passed a separate check of all 33,867 simple labeled graphs on one to six vertices. A simulated scan of the supplied ten-vertex contract printed `[]` and preserved five tries.
- Focused ESLint checks passed for both files. Prettier passed for the test file.
- `npm run typecheck` still reports 615 existing diagnostics, down from 619. All four graph diagnostics cleared.

## Live verification pending

The player explained the triangle and disconnected cases before implementation. They still need to check the graph's remaining tries before and after preview, submit the candidate personally and confirm Bitburner's result. The scanner can automatically submit eligible subarray contracts encountered earlier.

## Self-Check: PASSED

Both implementation files and this summary exist. The focused suite passed again after the full run.
