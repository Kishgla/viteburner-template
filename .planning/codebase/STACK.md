---
last_mapped_commit: 0c219145be14b7dd6872cd4abbca90134b048abe
last_mapped_at: 2026-12-16
---
# Technology Stack

**Analysis Date:** 2026-12-16

## Languages

**Primary**
- Use JavaScript ES modules for Netscript programs. Follow the JSDoc NS annotation and async main(ns) export in `src/test-scripts/worker-args-test.js`.
- The compiler targets ESNext in `tsconfig.json`. The lint environment declares browser and ES2021 globals in `.eslintrc`.

**Secondary**
- TypeScript 7.0.2 supplies configuration and declarations in `vite.config.ts` and `NetscriptDefinitions.d.ts`. Versions here follow `package-lock.json`.

## Runtime

**Environment**
- Bitburner supplies NS to scripts in `src/`. A specific game release is not pinned in `README.md`.
- Node.js runs the development tools in `package.json`. Local version is 22.17.0. No engines constraint is declared.

**Package Manager**
- npm 11.4.2 locally. `package-lock.json` uses lockfile version 2.
- Follow `README.md` with npm i and npm run dev. The Windows shortcut `.npm_run_dev.bat` runs the latter.

## Frameworks

**Core**
- Netscript provides game APIs through main(ns). See `src/Stock-trader.js` for an example using the stock namespace.

**Testing**
- Run game scripts such as `src/test-scripts/worker-args-test.js` inside Bitburner. No test runner or test command is declared in `package.json`.

**Build/Dev**
- Viteburner 0.5.3 drives Vite 4.5.14 with `vite.config.ts`. The sole npm script in `package.json` invokes viteburner.

## Key Dependencies

**Critical**
- All direct packages in `package.json` are development dependencies. Keep game imports resolvable within the synchronized source tree.
- Use the local API declarations in `NetscriptDefinitions.d.ts` through the @ns type mapping in `tsconfig.json`.

**Infrastructure**
- ESLint 8.36.0 uses the TypeScript ESLint parser and plugin 5.55.0 with Prettier 2.8.4 via `.eslintrc` and `.prettierrc`.
- Node declarations 18.15.3 in `package-lock.json` support the Node type environment in `tsconfig.json`.

## Configuration

**Environment**
- Configure synchronization in `vite.config.ts`. No required environment variables appear in `README.md` or `package.json`.

**Build**
- Keep @ and /src aliases aligned between `vite.config.ts` and `tsconfig.json`. Both resolve into `src/`.
- `tsconfig.json` enables strict mode, isolated modules, bundler resolution, DOM libraries, allowJs and noEmit. JavaScript checking is not enabled globally.
- `vite.config.ts` sets inline source maps, disables minification and clears `dist/` for builds. Keep hand-written files outside this output directory.

## Platform Requirements

**Development**
- Use Node, npm and a Bitburner Remote API connection as described in `README.md`.

**Production**
- Execute synchronized scripts in Bitburner. A separate production build or hosting command is not defined in `package.json`.

---

*Stack analysis: 2026-12-16*
