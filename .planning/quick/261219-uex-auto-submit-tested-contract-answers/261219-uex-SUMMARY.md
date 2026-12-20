---
phase: quick-261219-uex
plan: "01"
status: complete
plan_head_before: 285a86f16ddce809617f3363add78e4dbcf1b549
plan_head_after: 8e665c9207f2449478a2e98a3352f2fc0a8da81f
---

# Submit tested contract answers by default

The player can submit manually before a scan. Normal scans now submit answers from all tested solvers, including Total Ways to Sum II. The scanner checks each exact game type before its first attempt and stops on unsupported contracts or failures. The optional `--preview` mode stays read-only.

- `4270b88` updated the scanner and standing project instructions.
- `8e665c9` added simulated submission, preview, continuation and failure coverage.

The mock submitted `7914530` once for `sigma-cosmetics / contract-yyuQ27.cct` and continued after a reward. Preview left all ten simulated tries intact. Rejections and exceptions stopped the scan without a retry. No live game call was made. The player confirms acceptance.

All 87 local tests passed, including 40 contract tests. ESLint and Prettier passed on both changed JavaScript files. Repository-wide validation retained the previous 20 lint errors, 613 TypeScript diagnostics and 27 files with formatting differences.
