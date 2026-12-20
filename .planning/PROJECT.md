# Bitburner Automation Lab

## What This Is

This is my personal collection of Bitburner scripts and a place to learn programming through play. I use Codex as both a tutor and an implementation partner. The first GSD milestone follows one new coding contract from my own reasoning through an answer Bitburner accepts.

## Core Value

I should be able to explain why the code works and apply what I learned to the next problem.

## Working Together

- **Coding contracts and darknet coordination** — Start by asking me how I would solve the problem. Have me trace a concrete example in my own words. If I get stuck, offer a small hint or a counterexample, then let me try again. Wait for me to explain the approach and its behavior before we implement the key logic together.
- **Preserve the exercise during planning** — Research, plans and delegated tasks should leave that reasoning to me too. A complete solution in a plan or a test helper would give away the exercise. For the darknet, this includes how the same program behaves across multiple in-game hosts.
- **Other learning opportunities** — Point out the concept and offer to pause for tutoring. Let me decide.
- **Routine work** — Handle ordinary implementation, maintenance and tooling directly. I no longer need to type every line to learn from the work.

## Requirements

### Validated

Existing capabilities inferred from the repository at `7a0f775`.

- ✓ Launch the scheduler, Hacknet, server purchasing, gangs, stocks, BitNode progress and darknet scripts from `src/automate.js` — existing
- ✓ Coordinate timed in-game operations across hosts and report scheduler activity — existing
- ✓ Collect reports from darknet workers and maintain a home inventory — existing
- ✓ Register and invoke a coding contract solver through `src/contract-solvers.js` — existing
- ✓ Synchronize scripts with Viteburner and exercise game behavior locally with Node tests and simulated Netscript APIs — existing

### Active

- [ ] Pick one new contract from those available in my game at the start of Phase 1.
- [ ] Explain my approach and trace an example before we implement the solver together.
- [ ] Test the new solver locally and explain why it works, including an edge case.
- [ ] Check that optional preview leaves attempts unchanged and confirm that Bitburner accepts an answer submitted by me or the scanner.

### Out of Scope

- Automatic retries — A rejection costs one try. The scanner moves on so I can investigate before spending another try on that contract.
- A catalog of new solvers or automated completion of every contract — one problem is enough to practice the full process.
- Darknet changes and unrelated items in `notes/TODO.md` — these remain separate work. The tutoring agreement applies when we return to them.

## Context

Earlier sessions used a tutor-only rule. I now want coding agents to handle routine work and help implement ideas I understand. Contracts are a chance to practice algorithms and cryptography. The darknet gives me a way to study programs that run on multiple hosts at once.

The December 16 codebase map predates changes to the launcher, scheduler, darknet and validation tooling. Check current source and `package.json` when planning.

By default, `run contract-solvers.js` submits answers from all tested solvers, including new ones. Each exact game type must pass its runtime checks before its first attempt in a scan. The scanner attempts each eligible contract once per scan. I can submit manually before running the scanner.

Network scans visit all reachable hosts and continue past unsupported contracts, errors and rejections. Normal runs show every reward and group unresolved contracts by type with a count and one example location. The hack scheduler requests a read-only preview every ten minutes. It shows counts in one toast and prints a terminal line only when there are solvable contracts. The launcher and scheduler budget RAM for this preview on a small home server. I can run `contract-solvers.js --preview --details` to see prompts, candidates and remaining tries, optionally specifying a host and filename to inspect a single contract.

## Constraints

- **Runtime** — Keep gameplay code compatible with the repository's Netscript JavaScript modules and Viteburner sync. Use the local game declarations for API details.
- **Verification** — Keep local tests separate from the live result. The player confirms acceptance in Bitburner. Local test results alone cannot establish it.
- **Learning** — Preserve the player's explanation and choice of how to submit the answer throughout planning, execution and delegation.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Use guided reasoning followed by shared implementation for contracts and darknet coordination | Practice the underlying concepts while benefiting from coding agents | — Pending |
| Offer tutoring elsewhere and handle routine work directly | Keep the player in control of where to invest learning time | — Pending |
| Select the contract in Phase 1 | Work with the contracts actually available in the current game | — Pending |
| Require local tests and player confirmation of acceptance | Check both understanding and integration with the game | The player confirmed graph acceptance on `n00dles` |
| Submit tested answers by default, including answers from new solvers | I can submit manually before starting a scan | One attempt per contract per scan. Preview remains optional and read-only. |

## Evolution

After each phase, move verified requirements to Validated with a phase reference. Record new work under Active and retired work under Out of Scope with a reason. Update the description and key decisions when the work changes them.

After each milestone, review every section, check that learning still drives priorities, revisit exclusions and update the project context with the current game and codebase.

---
*Last updated: 2026-12-20 for low-RAM previews and quieter terminal output*
