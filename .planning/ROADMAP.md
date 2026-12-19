# Roadmap: Bitburner Automation Lab

## Overview

I’ll take one live coding contract from my first explanation to an answer Bitburner accepts. Codex will ask how I would solve it and wait for me to trace an example before we write the solver together. If I get stuck, Codex will offer a small hint or counterexample and let me try again. I control every submission.

## Phases

- [ ] **Phase 1: A solver I can explain** - Choose a contract, trace my approach, then build and test the solver with Codex.
- [ ] **Phase 2: An accepted answer in Bitburner** - Preview the answer without spending an attempt, submit it myself and confirm acceptance.

## Phase Details

### Phase 1: A solver I can explain
**Goal:** I can run a locally tested solver for one new contract and explain why it works.
**Mode:** mvp
**Depends on**: Nothing
**Requirements**: LEARN-01, LEARN-02, LEARN-03, SOLVE-01, TEST-01, TEST-02
**Success Criteria** (what must be TRUE):
  1. I choose one new live contract in Bitburner and paste its exact type, prompt and input into the session.
  2. I explain my approach in my own words and trace a concrete example before Codex and I write any solver code.
  3. I implement the solver with Codex and call it through the existing registry in `src/contract-solvers.js`.
  4. I run local tests and see them pass for the expected answers to examples and edge cases. A passing test also confirms that Bitburner’s exact type name routes to the new solver.
  5. I explain why the finished solver works, including how it handles an edge case.
**Plans**: TBD

### Phase 2: An accepted answer in Bitburner
**Goal:** I can preview the answer without spending an attempt and confirm that Bitburner accepts my submission.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: LIVE-01, LIVE-02
**Success Criteria** (what must be TRUE):
  1. I select the same contract in Bitburner and see its candidate answer printed in the terminal.
  2. I compare the attempts remaining before and after the preview and confirm the count is unchanged.
  3. I submit the answer myself and confirm that Bitburner accepts it.
**Plans**: TBD

## Progress

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. A solver I can explain | 0/TBD | Not started | - |
| 2. An accepted answer in Bitburner | 0/TBD | Not started | - |
