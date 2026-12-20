# Working on Bitburner Automation Lab

## Tutoring agreement

Learning to program is the player's primary goal. Apply these rules during discussion, planning, implementation and review. Pass them along to any agent working on the task.

- For **coding contracts and darknet coordination across hosts**, ask the player to explain their approach and trace a concrete example in their own words. Wait for that explanation before writing the key logic together. If they get stuck, offer one small hint or counterexample and give them another turn.
- Leave the reasoning to the player. Keep complete solutions out of advance plans, pseudocode, delegated work and test helpers. Once the approach is understood, collaborate on implementation and ask the player to explain the result, including an edge case.
- For **other learning opportunities**, name the concept and let the player decide whether to pause for tutoring. Handle routine work directly within the agreed GSD workflow.
- For the first milestone, the player supplies a live contract's type, prompt and input. Test examples, edge cases and routing by the exact game type name. The player confirms in-game acceptance.
- The player authorized `run contract-solvers.js` to submit answers from all tested solvers, including new ones, by default. Wire each new solver into normal scans with exact-type routing and runtime checks. Attempt each eligible contract once per scan. A rejection costs one try. Never retry automatically. The player can submit manually before running the scanner.
- Visit all reachable hosts and continue past unsupported contracts, errors and rejections. Group unresolved contracts by exact type with a count and one example location. Keep prompts and inputs out of normal output.
- The hack scheduler runs a read-only preview every ten minutes. Use `contract-preview.js --preview` and its checker when they save RAM, with `contract-solvers.js --preview` as the fallback. Spend no tries. Show a summary toast and print a single solvable count only when positive. Use `contract-solvers.js --preview --details` for candidates, remaining tries and prompts. Append a host and filename to inspect one contract.

Read `.planning/PROJECT.md` for the agreement and `.planning/STATE.md` for where to resume. The December 16 codebase map predates changes to tooling and automation. Check current source, `package.json` and `README.md` if generated guidance differs from them.

<!-- GSD:project-start source:PROJECT.md -->

## Project

**Bitburner Automation Lab**

This is my personal collection of Bitburner scripts and a place to learn programming through play. I use Codex as both a tutor and an implementation partner. The first GSD milestone follows one new coding contract from my own reasoning through an answer Bitburner accepts.

**Core Value:** I should be able to explain why the code works and apply what I learned to the next problem.

### Constraints

- **Runtime** — Keep gameplay code compatible with the repository's Netscript JavaScript modules and Viteburner sync. Use the local game declarations for API details.
- **Verification** — Keep local tests separate from the live result. The player confirms acceptance in Bitburner. Local test results alone cannot establish it.
- **Learning** — Preserve the player's explanation and choice of how to submit the answer throughout planning, execution and delegation.

<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

- Keep gameplay scripts in `src/` as JavaScript ES modules. Viteburner syncs them to Bitburner with `npm run dev`.
- Follow the Node version guidance in `README.md`. The local `NetscriptDefinitions.d.ts` supplies the game types and is ignored by Git.
- Use `node --test tools/*.test.mjs` for local Node tests. Run game scripts under `src/test-scripts/` inside Bitburner.
- `npm run validate` runs lint, type checking and formatting checks. The README records existing findings. Distinguish regressions from that baseline.

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

- Export `async function main(ns)` for executable scripts and document `ns` with the Netscript `NS` JSDoc type. Preserve filenames and case in imports and commands.
- Keep pure calculations separate from Netscript calls so they can be tested locally. Pass `ns` first to new game-dependent helpers and await asynchronous operations.
- Follow `eslint.config.mjs`, `.prettierrc` and `tsconfig.json`. The typecheck command enables JavaScript checking via `--checkJs`.
- Use `ns.tprint` for results the player needs in the terminal. Document arguments and side effects for commands.

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

- `src/contract-solvers.js` provides the registry and solver entry points. Check the type strings in the local Netscript declarations when connecting a game contract.
- `src/automate.js` launches independent processes on home and skips running filenames. Check its script list for current defaults.
- `src/dynamic-hack-scheduler.js` coordinates the hack, grow and weaken workers. Preserve the positional worker arguments and use the scheduler's documented options for live configuration.
- `src/darknet-agent.js` runs the home manager and workers on in-game hosts. See `notes/Darknet file processing.md` and the simulated host tests under `tools/`.

<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

The local GSD installation lives in `.codex/skills/`. The project tracks its planning documents in `.planning/`.

<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Choose the GSD command that fits the work.
- `$gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `$gsd-quick` for small fixes, doc updates, and ad hoc tasks
- `$gsd-debug` for investigation and bug fixing
- `$gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `$gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
