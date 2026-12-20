---
phase: quick-261219-upu
plan: "01"
status: complete
plan_head_before: 9e24463292d394a6da54a95179fceb240a1daf42
plan_head_after: db87c0fee2e64dc67c1c84a89773b4482812b191
---

# Scan all hosts and report unsolved contracts

The scanner visits all reachable hosts in both modes. A normal run attempts each eligible contract once. Preview prints every eligible candidate without submitting. Both modes report unresolved contracts after the last result, including available details and the reason each remains unresolved. Host errors appear separately and mark the scan incomplete.

- `ecb0f5c` changed the scanner and tests. Failed runtime checks apply only to that type for the scan. A failed individual contract does not prevent the next one from running.
- `db87c0f` updated the project agreement for both scan modes.

All 91 local tests passed, including 44 contract tests. Simulations covered multi-hop discovery, duplicate names, partial failures, rejection without retry, continuation and final report order. ESLint and Prettier passed on both changed JavaScript files. Repository-wide validation matched the previous 20 lint errors, 613 TypeScript diagnostics and 27 files with formatting differences.

No live contracts were accessed. The player confirms in-game results.
