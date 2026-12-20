---
phase: quick-261219-ven
plan: "01"
status: complete
plan_head_before: 11ba99e6291d07e4e274f0dea5283bb1b36ee056
plan_head_after: 28513f8ab70882d573d3aa91c163e4d31c5308e1
---

# Scheduled contract previews

- `e97b5fe` made `--preview` read-only with one toast and one terminal line. Normal scans show up to four reward messages and group unresolved files by type with a count and one example location. The player chose this grouping. Detailed preview can inspect the entire network or one host and filename.
- `28513f8` added the ten-minute preview to scheduler v11 and documented the commands. The active owner first launches on home after ten minutes. An existing scanner, missing file or failed launch skips that interval.

All 98 local tests passed, including 49 scanner tests and 19 scheduler tests. Simulations covered 88 contracts, single-file inspection, exact preview arguments, timer boundaries and skipped launches. ESLint and Prettier passed for the changed scripts and tests. Repository-wide validation matched the previous 20 lint errors, 613 TypeScript diagnostics and 27 files with formatting differences.

No live game command ran. The player can load the update by relaunching the scheduler with the usual arguments after sync.
