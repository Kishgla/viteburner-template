# Viteburner-template

This is a template for a viteburner project. It is a simple example of how to use Viteburner.

## How to use

Use [Node.js](https://nodejs.org/en/download/) 22.13+ on the 22.x line or Node 24+. The validation baseline used Node 22.17.

```bash
git clone https://github.com/Tanimodori/viteburner-template.git
cd viteburner-template
npm ci
npm run dev
```

In bitburner, select "Options > Remote API", enter the port of viteburner displays (default: `12525`) and click "Connect".

## Reviewing scripts

Before linting, check that `NetscriptDefinitions.d.ts` exists at the repository root.
This local file is ignored by Git. Use the definitions from your game version. For
the [Bitburner 3.0.2 baseline](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/ScriptEditor/NetscriptDefinitions.d.ts),
you can fetch a missing copy in PowerShell.

```powershell
if (-not (Test-Path NetscriptDefinitions.d.ts)) {
  Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/bitburner-official/bitburner-src/v3.0.2/src/ScriptEditor/NetscriptDefinitions.d.ts -OutFile NetscriptDefinitions.d.ts
}
```

Use `@param {NS} ns` on the function that accepts the Netscript context.
`netscript-globals.d.ts` resolves that JSDoc type through the existing `@ns` alias.

| Command | Purpose |
| --- | --- |
| `npm run lint` | Run ESLint and type-aware floating Promise checks |
| `npm run lint:fix` | Apply ESLint fixes across the project. Review the diff afterward |
| `npm run typecheck` | Check JavaScript and TypeScript in strict mode without emitting files |
| `npm run format:check` | Report Prettier differences without writing |
| `npm run validate` | Run all three read-only checks and exit nonzero if any fail |

For a single review, use `npx eslint src/corp-automator.js` and
`npx prettier --check src/corp-automator.js`. Run type checking from the project
root so it uses the aliases and ambient declarations. Keep gameplay smoke tests separate.

### Review baseline on 2026-12-16

The first run with ESLint 10.17.0, typescript-eslint 8.76.0, TypeScript 6.0.3
and Prettier 3.10.3 found 25 lint errors, 665 TypeScript diagnostics in 39 files
and 31 files with formatting differences. Of the lint errors, 23 were unused
variables. Of the TypeScript diagnostics, 442 were implicit parameter types
(TS7006). These counts describe the working tree during migration. Validation
continues to report all findings without suppressing existing issues.

## API

See [viteburner](https://github.com/Tanimodori/viteburner/blob/main/README.md).

## How to update my clone to the latest version of the template

Usually you only need to upgrade viteburner using npm (or any other package manager you use).

```bash
npm i -D viteburner@latest
```

Or if you want to update all configs:

```bash
# add "upstream" to git remote in case you've overwritten the "origin"
git remote add upstream https://github.com/Tanimodori/viteburner-template.git
# fetch the updates from "upstream"
git fetch upstream
# perform the merge
git merge upstream/main
# NOTE: resolve git conflicts manually now.
# install packages if any gets updated.
npm i
```

## License

[MIT License](LICENSE) © 2022-present Tanimodori
