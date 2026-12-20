---
phase: quick-261219-upu
plan: "01"
type: execute
wave: 1
depends_on: []
files_modified: [src/contract-solvers.js, tools/contract-solvers.test.mjs, AGENTS.md, .planning/PROJECT.md, .planning/REQUIREMENTS.md]
autonomous: true
requirements: [TEST-01, TEST-02, LIVE-01, LIVE-02]
estimate:
  tokens: 22500
  raw_tokens: 22500
  tasks: 2
  confidence: low
must_haves:
  truths:
    - "A scan reaches later contracts on the same and other hosts even after an error."
    - "Each checked, eligible contract gets at most one submission per scan."
    - "Preview shows every eligible candidate and spends no tries."
    - "The terminal lists unresolved items and totals after the scan."
  artifacts:
    - path: src/contract-solvers.js
      provides: "Whole-network scanning and final report"
    - path: tools/contract-solvers.test.mjs
      provides: "Simulated mixed scans in both modes"
    - path: AGENTS.md
      provides: "Updated scanner agreement"
  key_links:
    - from: tools/contract-solvers.test.mjs
      to: src/contract-solvers.js
      via: "Mock Netscript calls to main and scanContracts"
---

<objective>
Follow the player's new instruction to finish scanning all reachable hosts before reporting outstanding contracts. This supersedes the previous stop rule. Keep solver logic unchanged and use local simulations only.
</objective>

<execution_context>
@.codex/gsd-core/workflows/execute-plan.md
@.codex/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@.planning/PROJECT.md
@.planning/STATE.md
@.planning/REQUIREMENTS.md
</context>

<tasks>
<task type="tracer" tdd="true">
  <name>Parent completes mixed network scans and reports unresolved work</name>
  <files>src/contract-solvers.js, tools/contract-solvers.test.mjs</files>
  <behavior>Start with a failing mock where an unsupported file precedes a solvable file and a remote reward. Both rewards precede the unresolved report. Preview shows both candidates without submissions.</behavior>
  <action>
    Update scanContracts and command help. Visit each reachable host once. Isolate listing, neighbor discovery and individual file errors so remaining work continues. Keep exact-type routing, input, answer and try checks. Remember successful and failed runtime checks once per exact type per scan. Submit each eligible host and filename pair once by default. Never retry a rejection or thrown submission. Keep invalid arguments safe and --preview read-only across the whole network.
    Print rewards or previews, then use ns.tprint for totals and all unresolved items without alerts. Include location, reason and available type, tries, prompt and input. Distinguish host errors from contract counts and unavailable post-attempt tries from confirmed counts.
    Replace early-stop expectations. Test duplicates, cycles, host and file failures, unsupported and invalid contracts, failed checks, rejected and thrown submissions, later successes, preview, empty scans and report order. Use existing mocks and fixed examples. Keep the player's solver exercises intact.
  </action>
  <verify><automated>node --test tools/contract-solvers.test.mjs</automated></verify>
  <done>Simulated scans reach later hosts, spend at most one try per eligible contract, spend zero in preview and report each issue at the end.</done>
</task>

<task type="auto">
  <name>Executor updates the scanner agreement</name>
  <files>AGENTS.md, .planning/PROJECT.md, .planning/REQUIREMENTS.md</files>
  <action>Change only the active scanner guidance in these three files. Describe full scans, checked default submission including new tested solvers, one attempt per contract per scan, the cost of rejection, continued scanning after failures, final reporting and optional full read-only preview. Keep manual submission before a scan, tutoring rules and existing live confirmation records intact.</action>
  <verify><automated>git diff --check HEAD -- AGENTS.md .planning/PROJECT.md .planning/REQUIREMENTS.md</automated></verify>
  <done>Review all three diffs together. They agree on continuation and preview, exclude automatic retries and preserve the player's role in confirming live results.</done>
</task>
</tasks>

<threat_model>
ASVS level 1. Block high and critical findings.

| Boundary | Description |
|---|---|
| Game data and arguments to scanner | Submissions can consume limited tries. |

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|---|---|---|---|---|---|
| T-261219-upu-01 | T | Contract validation | high | mitigate | Reject unchecked types and invalid data. Retain failed checks for this scan. |
| T-261219-upu-02 | E | Submission | high | mitigate | Test duplicate files, no retries and zero attempts in preview or on invalid arguments. |
| T-261219-upu-03 | D | Traversal | medium | mitigate | Bound cyclic visits and isolate failures by host and file. |
| T-261219-upu-SC | T | Dependencies | high | mitigate | Use existing tools without installs. |
</threat_model>

<verification>
Parent runs `node --test tools/*.test.mjs` and compares `npm run validate` with the baseline.
</verification>

<success_criteria>
Local tests demonstrate continued scanning, accurate totals and full unresolved details in both modes. Only the player confirms in-game acceptance.
</success_criteria>

<output>
Parent updates .planning/STATE.md and writes .planning/quick/261219-upu-scan-all-hosts-and-report-unsolved-contr/261219-upu-SUMMARY.md.
</output>
