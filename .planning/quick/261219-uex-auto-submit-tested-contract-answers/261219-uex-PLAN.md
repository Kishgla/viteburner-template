---
phase: quick-261219-uex
plan: "01"
type: execute
wave: 1
depends_on: []
files_modified: [src/contract-solvers.js, AGENTS.md, .planning/PROJECT.md, .planning/REQUIREMENTS.md, tools/contract-solvers.test.mjs]
autonomous: true
requirements: [TEST-01, TEST-02, LIVE-01, LIVE-02]
estimate:
  tokens: 19500
  raw_tokens: 19500
  tasks: 2
  confidence: low
must_haves:
  truths:
    - "A normal scan submits each tested exact game type once per contract, including Total Ways to Sum II."
    - "Preview shows the first candidate without spending a try."
    - "An unsupported type or the first failure ends the scan without retries."
  artifacts:
    - path: src/contract-solvers.js
      provides: "Checked submission and read-only preview"
    - path: tools/contract-solvers.test.mjs
      provides: "Mocked scans and fixed expectations"
  key_links:
    - from: tools/contract-solvers.test.mjs
      to: src/contract-solvers.js
      via: "game() exercises main and scanContracts"
---

<objective>
The player can submit manually before running the scanner or let it submit tested answers by default. The player has explained Total Ways to Sum II, including an edge case and caching. Keep solver algorithms unchanged. Use local mocks only.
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
  <name>Parent enables checked default submission and updates the tutoring agreement</name>
  <files>src/contract-solvers.js, AGENTS.md, .planning/PROJECT.md, .planning/REQUIREMENTS.md</files>
  <behavior>The mock below currently records zero attempts. The ordinary scan must submit 3 exactly once and report success.</behavior>
  <action>
    In scanContracts, give the existing Total Ways to Sum II solver the same checked submission path as the three other tested types. Require exact game names and per-type runtime checks once per scan before the first attempt. Reuse fixed examples, including zero. Preserve input, answer and remaining-try validation for each contract. Reject aliases and unchecked types. Keep --preview read-only and stop after the first candidate. In normal mode continue after rewards, stop at the first unsupported type or failure, report details and never retry.
    Update command help and the three policy documents to remove the preview-only rule for new tested solvers. Preserve manual submission before a scan, the tutoring agreement and the player's authority to confirm live results.
  </action>
  <verify><automated>node --input-type=module -e "import {main} from './src/contract-solvers.js'; import assert from 'node:assert/strict'; const calls=[], contract={type:'Total Ways to Sum II',description:'Example',data:[12,[3,4,5]],numTriesRemaining:()=>10,submit:x=>{calls.push(x);return 'Reward'}}; await main({args:[],scan:()=>[],ls:()=>['example.cct'],codingcontract:{getContract:()=>contract},tprint:()=>{},alert:assert.fail}); assert.deepEqual(calls,[3])"</automated></verify>
  <done>The mock passes. Current guidance describes the default, its cost on rejection and the optional read-only preview.</done>
</task>

<task type="auto">
  <name>Executor verifies success, preview and failure boundaries</name>
  <files>tools/contract-solvers.test.mjs</files>
  <action>
    Use existing game mocks and fixed expectations only. Replace the two-mode preview expectation with separate checks for default submission and preview with ten tries intact. Cover the exact type in mixed scans, one runtime check per type, a valid zero, reward counting and continuation. Confirm aliases, unsupported types, malformed data, failed checks, invalid answers and exhausted tries spend no attempts on that contract. Exercise rejection and thrown submissions, asserting one attempt and no later reads. Preserve existing solver and routing tests. Report scanner issues to the parent.
  </action>
  <verify><automated>node --test tools/contract-solvers.test.mjs</automated></verify>
  <done>Mock attempts, reads and output prove the default, read-only preview and first-failure stop for all four tested types.</done>
</task>
</tasks>

<threat_model>
ASVS level 1. Block high and critical findings.

| Boundary | Description |
|---|---|
| Game and command arguments to scanner | Untrusted inputs control a limited-attempt operation. |

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|---|---|---|---|---|---|
| T-261219-uex-01 | T | Candidate | high | mitigate | Require exact type, passing checks, valid data and a valid result. |
| T-261219-uex-02 | E | Submission | high | mitigate | Check preview and invalid arguments spend no tries. Test rejection stops immediately. |
| T-261219-uex-SC | T | Dependencies | high | mitigate | Use installed tools without package changes. |
</threat_model>

<verification>
Run `node --test tools/*.test.mjs` and compare `npm run validate` with the existing baseline.
</verification>

<success_criteria>
All simulated submission and preview checks pass. The player confirms live acceptance separately.
</success_criteria>

<output>
The parent updates .planning/STATE.md and records local results in .planning/quick/261219-uex-auto-submit-tested-contract-answers/261219-uex-SUMMARY.md.
</output>
