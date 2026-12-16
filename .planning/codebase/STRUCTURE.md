---
last_mapped_commit: 0c219145be14b7dd6872cd4abbca90134b048abe
last_mapped_at: 2026-12-16
---
# Codebase Structure

**Analysis Date:** 2026-12-16

## Directory Layout

```text
viteburner-template/
├── src/
│   ├── lib/                Reusable support modules
│   ├── test-scripts/       In-game checks and reports
│   ├── utility-scripts/    Setup and workload tools
│   ├── automate.js         Startup list
│   ├── helpers.js          Shared server operations
│   └── dynamic-hack-scheduler.js
├── notes/                  Project notes
├── .planning/codebase/     Codebase maps
├── NetscriptDefinitions.d.ts
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

## Directory Purposes

- `src/` contains deployable scripts and imported modules. Use `src/automate.js` to identify the automatic startup subset.
- `src/lib/` holds support code. `src/lib/matrix-bg.js` imports `src/lib/getopts.js` using a relative path.
- `src/test-scripts/` groups live checks such as `src/test-scripts/batch-order-test.js` with readers such as `src/test-scripts/batch-tracking-report.js`.
- `src/utility-scripts/` contains scenario setup such as `src/utility-scripts/prep-state-setup.js` and workload generators such as `src/utility-scripts/ram-pressure-worker.js`.
- `notes/TODO.md` holds project tasks outside the watched source tree.

## Key File Locations

**Entry Points**
- `src/automate.js` starts the scheduler, Hacknet, server purchasing, gang and stock scripts.
- `src/corp-automator.js` and `src/playGo.js` sit outside that launch list.

**Configuration**
- `package.json` and `package-lock.json` define commands and the dependency tree.
- `vite.config.ts` maps `@` and `/src` to `src/` and configures synchronization.
- `tsconfig.json` mirrors source aliases and resolves `@ns`.
- `.eslintrc` and `.prettierrc` configure linting and formatting.

**Core Logic**
- `src/dynamic-hack-scheduler.js` contains planning, dispatch, reconciliation and status output.
- `src/helpers.js` provides shared discovery and path operations for the scheduler and `src/connection-path.js`.
- `src/hack.js`, `src/grow.js` and `src/weaken.js` implement individual actions.

**Testing**
- `src/test-scripts/worker-contract-test.js` covers worker interfaces.
- `src/test-scripts/atomic-dispatch-test.js` and `src/test-scripts/batch-tracking-restart-test.js` exercise scheduler behavior.

## Naming Conventions

**Files**
- Prefer lowercase hyphenated names like `src/gang-manager.js`. Preserve exact case for references to `src/Stock-trader.js` and `src/shareRam.js`.
- Use the `-test.js` suffix for checks and `-report.js` for inspection scripts as in `src/test-scripts/batch-id-report.js`.

**Directories**
- Follow the plural hyphenated grouping in `src/test-scripts/` and `src/utility-scripts/`.

## Where to Add New Code

**New Feature**
- Add an independent controller in `src/` with an exported async `main(ns)`. Register its game filename and argument list in `src/automate.js` only for automatic startup.
- Place companion checks in `src/test-scripts/` and reuse `src/test-scripts/batch-tracking-helpers.js` for snapshot assertions.

**New Component/Module**
- Keep one-action worker entry points beside `src/weaken.js`. Update filename references, distribution and process recognition in `src/dynamic-hack-scheduler.js` together.
- Add reusable standalone libraries under `src/lib/` following the explicit relative imports in `src/lib/matrix-bg.js`.

**Utilities**
- Put shared server operations in `src/helpers.js`. Use `../helpers.js` from subdirectories as in `src/utility-scripts/prep-state-setup.js`.
- Keep scenario-specific setup under `src/utility-scripts/`.

## Special Directories

- `node_modules/` is installed by npm and excluded by `.gitignore`.
- `dist/` is generated and cleared by the build configuration in `vite.config.ts` and ignored by `.gitignore`.
- `src/` also receives game downloads per `vite.config.ts`. The download callback excludes `stock-influence/` and `.gitignore` excludes source text exports. Keep durable notes in `notes/`.

---

*Structure analysis: 2026-12-16*
