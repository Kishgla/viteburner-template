---
phase: quick-261219-saq
plan: "01"
type: execute
wave: 1
depends_on: []
files_modified: [src/contract-solvers.js, tools/contract-solvers.test.mjs]
autonomous: true
requirements: [SOLVE-01, TEST-01, TEST-02, LIVE-01]
estimate:
  tokens: 16500
  raw_tokens: 16500
  tasks: 2
  confidence: low
must_haves:
  truths:
    - "The exact game type routes the player's example to a numeric answer of 3."
    - "Preview displays the first candidate and leaves all tries intact."
    - "A normal scan stops at Total Ways to Sum II without submitting it or reading the next contract."
  artifacts:
    - path: src/contract-solvers.js
      provides: "Pure totalWaysToSumII and preview-only routing"
    - path: tools/contract-solvers.test.mjs
      provides: "Fixed examples, routing checks and simulated scans"
  key_links:
    - from: tools/contract-solvers.test.mjs
      to: src/contract-solvers.js
      via: "SOLVERS, solveContract and main with the game mock"
---

<objective>
Preview Total Ways to Sum II in the standalone scanner. The player already explained their approach and traced [12, [3, 4, 5]]. The live reference is sigma-cosmetics / contract-yyuQ27.cct with 10 tries and input [198, [3, 4, 5, 6, 10, 11, 14, 15, 16, 17, 18]]. Keep the live answer and solver reasoning out of the plan and delegated work.
</objective>

<execution_context>
@.codex/gsd-core/workflows/execute-plan.md
@.codex/gsd-core/templates/summary.md
</execution_context>

<context>
@AGENTS.md
@.planning/PROJECT.md
@.planning/STATE.md
</context>

<tasks>
<task type="tracer" tdd="true">
  <name>Parent and player implement the preview path</name>
  <files>src/contract-solvers.js</files>
  <behavior>The player's example previews 3 with 10 tries remaining and no submission. The check below failed before implementation.</behavior>
  <action>
    Only the parent works with the player on the pure totalWaysToSumII export using their explained approach. Preserve the input. Register the exact name from NetscriptDefinitions.d.ts and route [number, number[]] to a number via solveContract. Validate the tuple and entries, return null for malformed data and reject unsafe or negative results.

    Document and wire run contract-solvers.js --preview through scanContracts with the existing details, tries, candidate and failure reporting. Keep ordinary scans limited to Subarray with Maximum Sum, Proper 2-Coloring of a Graph and Minimum Path Sum in a Triangle. Stop at this preview-only type, an unsupported type or the first failure. Never retry. Ask the player to explain the result and an edge case after implementation.
  </action>
  <verify><automated>node --input-type=module -e "import {main} from './src/contract-solvers.js'; import assert from 'node:assert/strict'; const out=[], calls=[], contract={type:'Total Ways to Sum II',description:'Example',data:[12,[3,4,5]],numTriesRemaining:()=>10,submit:x=>calls.push(x)}; await main({args:['--preview'],scan:()=>[],ls:()=>['example.cct'],codingcontract:{getContract:()=>contract},tprint:x=>out.push(x),alert:assert.fail}); assert.deepEqual(calls,[]); assert.ok(out.join(' ').includes('Candidate: 3'))"</automated></verify>
  <done>The example prints 3 in preview. Ordinary scans stop here without spending a try.</done>
</task>

<task type="auto">
  <name>Executor verifies the example and submission boundary locally</name>
  <files>tools/contract-solvers.test.mjs</files>
  <action>
    Use fixed expectations only. Check the player's example, an unreachable target giving zero, repeat calls, unchanged input and malformed data. Verify SOLVERS identity, hasSolver and solveContract for the exact game type and reject a spelling variant. Keep solver logic out of tests and helpers.

    Use game() and main with the small example. Assert preview reports location, type, 3 and 10 remaining tries with zero attempts. Verify ordinary scans stop here even after an approved contract was submitted once. Check attempts and reads to exclude retries or later reads. Exercise malformed input and retain existing failure and approved-type checks. Report production issues to the parent.
  </action>
  <verify><automated>node --test tools/contract-solvers.test.mjs</automated></verify>
  <done>Fixed examples, routing, simulated stops and approved submissions pass locally.</done>
</task>
</tasks>

<threat_model>
ASVS level 1. Block high and critical findings.

| Boundary | Description |
|---|---|
| Game to scanner | Contract data and type influence a limited-attempt operation. |

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|---|---|---|---|---|---|
| T-261219-saq-01 | T | Input and candidate | high | mitigate | Validate data and result before display. Stop on failure. |
| T-261219-saq-02 | E | Submission | high | mitigate | Preserve the explicit allowlist and test zero attempts for the new type. |
| T-261219-saq-SC | T | Dependencies | high | mitigate | Use installed tools without package changes. |
</threat_model>

<verification>
Run `node --test tools/*.test.mjs` and compare `npm run validate` with the existing baseline.
</verification>

<success_criteria>
Local checks demonstrate read-only preview and unchanged submission authority. The player verifies live tries and confirms any in-game acceptance separately.
</success_criteria>

<output>
The parent records local results in .planning/quick/261219-saq-preview-total-ways-to-sum-ii/261219-saq-SUMMARY.md.
</output>
