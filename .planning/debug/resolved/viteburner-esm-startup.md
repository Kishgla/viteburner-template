---
status: resolved
trigger: "Viteburner is now giving me an error when I try to open it:"
created: 2026-12-19T00:08:46-08:00
updated: 2026-12-19T00:12:52-08:00
---

## Current Focus

hypothesis: The new module setting selects Viteburner's ES module entry when Vite loads vite.config.ts.
test: Compare loading the config with and without the runtime import.
expecting: The same config object loads successfully when only its type is imported.
bug_class: bohrbug
next_action: None. The dev server reached the waiting-for-Bitburner state.
reasoning_checkpoint:
  hypothesis: The ESM config executes Viteburner's runtime entry, which imports isMatch by name from CommonJS micromatch.
  confirming_evidence:
    - Vite loadConfigFromFile reached cli-e612352a.mjs line 20 and failed on isMatch.
    - The ESM import alone failed while require succeeded. The helper returns the same config object.
  falsification_test: Check for an identical isMatch failure after removing the runtime dependency from the config.
  fix_rationale: TypeScript can check the object against defineConfig's argument type and erase that import at runtime.
  blind_spots: The loader does not exercise CLI startup or a live game connection.
  candidate_causes:
    - The module setting selects the ESM path (config).
    - The config imports a runtime helper (code).
    - Node cannot load the package's named import from micromatch (environment).
  and_gate: Yes. The config must execute this runtime import through the ESM entry to hit the incompatible named export.

## Symptoms

expected: npm run dev starts the Viteburner dev server and waits for Bitburner.
actual: Viteburner 0.5.3 exits while loading vite.config.ts on Node 22.17.0.
errors: SyntaxError: Named export 'isMatch' not found. The requested module 'micromatch' is a CommonJS module.
reproduction: Run npm run dev from the repository root.
started: Observed after setting type to module in the local package.json.

## Eliminated

- hypothesis: The game connection or script contents cause the startup failure.
  evidence: Vite's standalone config loader reproduces the error before starting a server.
  timestamp: 2026-12-19T00:10:54-08:00

## Evidence

- timestamp: 2026-12-19T00:08:46-08:00
  checked: npm run dev, require('viteburner') and dynamic import('viteburner')
  found: Dev server startup and dynamic import both fail on isMatch. The CommonJS entry can call defineConfig successfully.
  implication: The packaging mismatch is reproducible independently of game scripts.

- timestamp: 2026-12-19T00:10:33-08:00
  checked: package.json, vite.config.ts and the installed Viteburner 0.5.3 files
  found: The module project imports defineConfig from viteburner. The import entry uses a named isMatch import from micromatch, and defineConfig returns its argument unchanged.
  implication: Check the original settings and download rules directly through Vite. No per-test coverage is available for this startup path, so SBFL is skipped.

- timestamp: 2026-12-19T00:10:54-08:00
  checked: Standalone Vite loadConfigFromFile in serve mode on Node 22.17.0
  found: Exit 1 at the named import on cli-e612352a.mjs line 20. The installed declarations export ViteBurnerUserConfig as defineConfig's argument type.
  implication: The configured settings can retain type checking without executing this dependency.

- timestamp: 2026-12-19T00:11:19-08:00
  checked: Same serve-mode loadConfigFromFile assertions after the change
  found: Vite loaded both aliases, all build options, both watch patterns and inline sourcemaps. All 10 download path assertions passed.
  implication: Vite can read the original settings without evaluating Viteburner's ESM entry.

- timestamp: 2026-12-19T00:11:35-08:00
  checked: Build-mode loadConfigFromFile, isolated TypeScript using tsconfig.json, ESLint, Prettier and git diff --check
  found: All checks passed. The diff changes only the import and object wrapper and adds a short explanation.
  implication: The configuration remains typed and both Vite modes preserve the settings.

- timestamp: 2026-12-19T00:11:46-08:00
  checked: Reversed only the config patch, repeated the serve-mode check, reapplied it and repeated the check again
  found: The original config failed on isMatch with exit 1. The reapplied config passed all assertions and git diff --check.
  implication: The change resolves the loader error. Full CLI startup remains to be verified.

- timestamp: 2026-12-19T00:12:52-08:00
  checked: npm run dev with the local type=module setting, followed by the Node tests
  found: The server listened on port 12525 and watched files. Pressing q stopped it cleanly. All 57 tests passed, including tools/vite-config.test.mjs.
  implication: Startup works with ES modules enabled. No live game session was connected.

## Resolution

root_cause: The ESM project loads defineConfig at runtime from Viteburner 0.5.3. Its ESM bundle imports isMatch by name from CommonJS micromatch, which fails on Node 22.17.0.
oracle_type: specified
minimal_repro: Load vite.config.ts with Vite loadConfigFromFile in serve mode and assert the configured aliases, build, watch, download and sourcemap values.
fix: Switched the runtime helper to import type and satisfies ViteBurnerUserConfig, keeping the settings intact.
verification:
  target_test: { result: pass }
  mutation_check: { result: skipped, reason_if_skipped: Stryker is not installed or configured }
  no_op_deletion: { result: pass, deletion_justified_by_rca: true }
  adjacent_tests: { result: pass, suites_run: [Vite build-mode settings, TypeScript on vite.config.ts, ESLint, Prettier] }
  revert_and_reconfirm: { result: pass, bug_returned_on_revert: true, fixed_on_reapply: true }
  guardrail_verdict: accepted
files_changed: [vite.config.ts, tools/vite-config.test.mjs]
