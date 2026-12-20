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
- [x] **LIVE-02**: I can submit the answer myself before a scan or let the scanner submit a tested answer by default and confirm that Bitburner accepts it.

## Acceptance Criteria

The player describes and traces the approach before joint implementation. The local test results demonstrate the solver and registry behavior. The player can verify the optional read-only preview by comparing the attempt count before and after it. A normal scan may submit answers from any tested solver, including a new one. Only the player can confirm understanding and live acceptance.

## v2 Requirements

No follow-up contracts or features have been selected.

## Out of Scope

| Feature | Reason |
|---------|--------|
| Automatic retries | The scanner attempts each supported contract once per scan. It stops at the first unsupported type or failure. |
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
| LIVE-02 | Phase 2 | Player confirmed acceptance on `n00dles` for `contract-oKhEde.cct` |

**Coverage:** All 8 v1 requirements map to exactly one phase. The player confirmed LIVE-02.

---
*Requirements defined: 2026-12-18*
*Last updated: 2026-12-19 to record default submission for all tested solvers*
