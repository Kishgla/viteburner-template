---
last_mapped_commit: 0c219145be14b7dd6872cd4abbca90134b048abe
last_mapped_at: 2026-12-16
---
# Coding Conventions

**Analysis Date:** 2026-12-16

## Naming Patterns

**Files**
- Prefer lowercase hyphenated names like `src/dynamic-hack-scheduler.js` and `src/test-scripts/worker-contract-test.js`.
- Preserve existing spelling and case in commands and imports, including `src/Stock-trader.js` and `src/playGo.js`.

**Functions**
- Export `async function main(ns)` for executable scripts like `src/hack.js`.
- Name operations with camelCase verbs like `findWorkerProcesses` and `waitForSnapshot` in `src/test-scripts/batch-tracking-helpers.js`.

**Variables**
- Use uppercase underscores for module constants like `SINGLETON_VERSION` in `src/dynamic-hack-scheduler.js`.
- Prefer const for stable bindings and let for changing state like `workersFinishedAt` in `src/test-scripts/batch-tracking-lifecycle-test.js`.

**Types**
- Use the Netscript `NS` type in JSDoc as in `src/hack.js`. The declarations live in `NetscriptDefinitions.d.ts`.
- `tsconfig.json` enables strict TypeScript, isolated modules, allowJs and noEmit. It does not enable project-wide checkJs.

## Code Style

**Formatting**
- Follow `.prettierrc` with 120 columns, single quotes, semicolons, trailing commas wherever supported, automatic line endings and no prose wrapping.
- Match two-space indentation in `src/test-scripts/batch-tracking-helpers.js`.

**Linting**
- `.eslintrc` combines ESLint recommended, TypeScript ESLint recommended and Prettier recommended with project parsing via `tsconfig.json`.
- Constant conditions are permitted. Floating promises are errors. Await sleeps and actions as in `src/test-scripts/worker-contract-test.js`.
- `.eslintrc` excludes dependencies, build output and `NetscriptDefinitions.d.ts`.

## Import Organization

**Order**
1. Put module imports above constants as in `src/test-scripts/worker-contract-test.js`.
2. Group named helpers from the same module as in `src/test-scripts/batch-tracking-restart-test.js`.
3. Retain relative paths with explicit .js extensions. No import sorting rule appears in `.eslintrc`.

**Path Aliases**
- `vite.config.ts` and `tsconfig.json` map @ and /src prefixes to `src/`. The @ns mapping in `tsconfig.json` points to declarations.

## Error Handling

- In `src/test-scripts/batch-tracking-helpers.js`, readSnapshot peeks without consuming the port and returns null for empty data, malformed JSON or missing batch arrays.
- Bound retries with a deadline and report the failed stage before returning as in `src/test-scripts/batch-tracking-lifecycle-test.js`.

## Logging

- Use Netscript terminal output via ns.tprint for actionable results. Suppress automatic logs with ns.disableLog('ALL') in polling checks like `src/test-scripts/batch-tracking-lifecycle-test.js`.
- Keep dashboard output separate from detailed snapshot inspection in `src/dynamic-hack-scheduler.js` and `src/test-scripts/batch-tracking-report.js`.

## Comments

- Document command syntax, defaults, timing units and side effects in the opening JSDoc like `src/hack.js`.
- Include ownership and shutdown behavior for persistent scripts like `src/dynamic-hack-scheduler.js`.

## Function Design

- Keep one-shot actions focused as in `src/hack.js`. No function length limit appears in `.eslintrc`.
- Pass ns first to game-dependent helpers. Keep pure transformations like processKey independent of ns in `src/test-scripts/batch-tracking-helpers.js`.
- Decode positional arguments at entry using explicit conversions and nullish defaults as in `src/test-scripts/batch-tracking-lifecycle-test.js`.

## Module Design

- Import named exports directly from `src/test-scripts/batch-tracking-helpers.js`. No barrel is involved.
- Alias repeated main exports by action as in `src/test-scripts/worker-contract-test.js`, for example `import { main as runGrow } from '../grow.js';`.

---

*Convention analysis: 2026-12-16*
