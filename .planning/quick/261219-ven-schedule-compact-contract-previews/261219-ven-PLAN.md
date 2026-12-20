---
phase: quick-261219-ven
plan: "01"
type: execute
wave: 1
depends_on: []
files_modified: [src/contract-solvers.js, tools/contract-solvers.test.mjs, AGENTS.md, .planning/PROJECT.md, .planning/REQUIREMENTS.md, src/dynamic-hack-scheduler.js, tools/scheduler-dashboard.test.mjs, README.md]
autonomous: true
requirements: [LIVE-01, LIVE-02]
estimate:
  tokens: 37500
  raw_tokens: 37500
  tasks: 2
  confidence: low
must_haves:
  truths:
    - "Every ten minutes the scheduler requests a read-only preview on home."
    - "A compact preview produces one terminal line and one toast without spending tries."
    - "Normal scans stay concise with 88 contracts. Players can request full details safely."
  artifacts:
    - path: src/contract-solvers.js
      provides: "Compact scans and detailed read-only inspection"
    - path: src/dynamic-hack-scheduler.js
      provides: "Nonblocking preview launches"
  key_links:
    - from: src/dynamic-hack-scheduler.js
      to: src/contract-solvers.js
      via: "ns.exec with --preview on home"
---

<objective>
Keep contract scans useful on busy networks. Schedule only read-only previews and keep normal submission under player control. Leave solver logic unchanged.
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
  <name>Parent delivers compact scans and explicit read-only details</name>
  <files>src/contract-solvers.js, tools/contract-solvers.test.mjs, AGENTS.md, .planning/PROJECT.md, .planning/REQUIREMENTS.md</files>
  <behavior>Start with a simulated --preview of 88 contracts. Assert one newline-free terminal message, one toast, accurate totals and zero attempts. Exercise empty and mixed networks, invalid flags, detailed inspection and normal submissions.</behavior>
  <action>Update scanContracts and help. Report eligible, unresolved and host error counts in compact preview. Keep normal results concise even with 88 unsupported files. Omit repeated instructions, prompts and inputs. Retain useful reward and failure information. Offer an explicit detailed read-only option showing each candidate, remaining tries, unresolved entries and host errors. Reject invalid flags before submission. Preserve full traversal, exact-type runtime checks, one normal attempt per eligible contract, continuation after errors and rejections, and zero automatic retries. Update active guidance and LIVE-01 to distinguish compact and detailed previews. Preserve tutoring and confirmation records.</action>
  <verify><automated>node --test tools/contract-solvers.test.mjs</automated></verify>
  <done>Compact output stays bounded, details remain accessible without spending tries and only the normal command can submit.</done>
</task>

<task type="auto" tdd="true">
  <name>Schedule a preview every ten minutes and document the commands</name>
  <files>src/dynamic-hack-scheduler.js, tools/scheduler-dashboard.test.mjs, README.md</files>
  <behavior>Use a fake clock through the scheduler loop. Verify no early launch, exact arguments at ten and twenty minutes, no overlap or catch-up burst, and continued scheduling after skipped or failed launches.</behavior>
  <action>Executor owns only the scheduler and its dashboard tests. Bump SINGLETON_VERSION and have the active owner launch contract-solvers.js on home with one thread and only --preview after ten minutes and every ten minutes thereafter. Skip an active scanner on home. Isolate missing files, zero PID and exceptions. Keep regular scheduler work running without waiting for completion or duplicating notifications. Parent alone updates README.md with timing, commands, output and side effects.</action>
  <verify><automated>node --test tools/scheduler-dashboard.test.mjs</automated></verify>
  <done>Fake time proves recurring read-only launches and uninterrupted scheduler work. The README explains how to inspect details and when attempts are spent.</done>
</task>
</tasks>

<threat_model>
ASVS level 1. Block high and critical findings.

| Boundary | Description |
|---|---|
| Scheduler to scanner | Missing flags can spend limited tries. Concurrent launches consume home RAM. |

| Threat ID | Category | Component | Severity | Disposition | Mitigation Plan |
|---|---|---|---|---|---|
| T-261219-ven-01 | E | Launch arguments | high | mitigate | Assert exact preview arguments and zero attempts in both preview modes and on invalid flags. |
| T-261219-ven-02 | D | Scheduler loop | medium | mitigate | Skip overlaps and isolate launch failures until the next interval. |
| T-261219-ven-SC | T | Dependencies | high | mitigate | Use existing tools without package installs. |
</threat_model>

<verification>
Parent runs `node --test tools/*.test.mjs` and compares `npm run validate` with the documented baseline. Use local simulations only.
</verification>

<success_criteria>
Both tasks cover the quick request and preserve LIVE-01 and LIVE-02 through explicit read-only inspection and player-initiated normal scans. Only the player confirms in-game results.
</success_criteria>

<output>
Parent updates .planning/STATE.md and writes .planning/quick/261219-ven-schedule-compact-contract-previews/261219-ven-SUMMARY.md.
</output>
