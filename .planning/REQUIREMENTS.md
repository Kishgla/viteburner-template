# Requirements: Bitburner Automation Lab

**Defined:** 2026-12-18
**Core Value:** I should be able to explain why the code works and apply what I learned to the next problem.

## v1 Requirements

### Understanding the contract

- [ ] **LEARN-01**: I can choose one new live coding contract in Phase 1 and paste its exact type, prompt and input from Bitburner into the session.
- [ ] **LEARN-02**: I can explain my approach in my own words and trace a concrete example before Codex and I start writing the solver.
- [ ] **LEARN-03**: I can explain why the finished solver works, including how it handles an edge case.

### Solver and local tests

- [ ] **SOLVE-01**: I can implement the new solver with Codex and call it through the existing registry in `src/contract-solvers.js`.
- [ ] **TEST-01**: I can run local tests that check expected answers for examples and edge cases and see them pass.
- [ ] **TEST-02**: I can run a passing local test that uses the exact type name supplied by Bitburner and verifies that the registry routes it to the new solver.

### In-game use

- [ ] **LIVE-01**: I can select a contract and print its candidate answer in the Bitburner terminal with the number of attempts remaining unchanged.
- [ ] **LIVE-02**: I can submit that answer myself in Bitburner and confirm the game accepts it.

## Acceptance Criteria

The player describes and traces the approach before joint implementation. The local test results demonstrate the solver and registry behavior. In the game, the player checks the attempt count before and after previewing the answer, then confirms the result of their own submission. Only the player can confirm understanding and live acceptance.

## v2 Requirements

No follow-up contracts or features have been selected.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Automatic submission of the new milestone solver or automatic retries | The player submits the milestone answer. The separate scanner may submit tested solvers once per contract and stops on failure. |
| Automated contract discovery in the milestone | A separate quick task provides discovery. The player chooses the problem and brings it to the session. |
| More solver types | The first milestone follows a single problem from reasoning through acceptance. |
| Darknet changes and unrelated automation | These have their own learning goals and are outside this milestone. |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| LEARN-01 | Phase 1 | Pending |
| LEARN-02 | Phase 1 | Pending |
| LEARN-03 | Phase 1 | Pending |
| SOLVE-01 | Phase 1 | Pending |
| TEST-01 | Phase 1 | Pending |
| TEST-02 | Phase 1 | Pending |
| LIVE-01 | Phase 2 | Pending |
| LIVE-02 | Phase 2 | Pending |

**Coverage:** All 8 v1 requirements map to exactly one phase. All are pending.

---
*Requirements defined: 2026-12-18*
*Last updated: 2026-12-19 to distinguish the standalone scanner from milestone verification*
