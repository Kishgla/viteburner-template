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

## Hacknet spending

`run hacknet-automator.js` buys one starter node as soon as you can afford it, even if that uses all your cash. After that, it waits until Hacknet has earned back the starter cost and can pay for the next purchase.

Each second, the automator can spend up to 10% of your current cash, capped at Hacknet cash income minus all Hacknet expenses since the last augmentation install. Manual purchases count, and restarting the script keeps the same budget. For example, with $1,500 earned and $1,200 spent, at most $300 is available for reinvestment.

## Dynamic hack scheduler

After syncing all the scripts, relaunch with your usual arguments to load scheduler v15. The default is `run dynamic-hack-scheduler.js --xp`. Include your tracking port and other flags if you use them. If two schedulers cannot fit during the upgrade, use `ps` to find the old scheduler and `kill <PID>` to stop only that process. Then start the updated scheduler. The new owner recovers running batches and prep jobs. `run automate.js` skips a scheduler that is already running.

With `--xp`, the scheduler uses spare RAM to grow `joesguns` for XP. If you lack root access or the required hacking level, it tries `n00dles` under the same rules. It switches back to `joesguns` automatically once you qualify. The dashboard shows the selected XP target. If neither server qualifies, XP waits and `--share` can use all spare RAM.

## Coding contracts

The active hack scheduler requests a read-only preview on home after ten minutes and every ten minutes thereafter. One six-second toast shows the counts found, ready and unresolved, plus host errors. The terminal stays quiet unless a tested answer is ready. A positive count such as `INFO: 2 solvable contracts.` also triggers the Matrix background's info flash. An active scan skips that interval.

On a small home server the scheduler uses `contract-preview.js` to find candidate types. It then replaces that process with `contract-preview-check.js` to check tries, inputs and answers. Their estimated peak is 9 GiB. The scheduler checks the installed files' RAM costs and falls back to the full read-only scanner if the pair is unavailable or would cost more. Use `mem dynamic-hack-scheduler.js` to check startup cost. The running owner releases the launcher's `spawn` cost.

`automate.js` leaves space for previews when starting other services. It reports any service skipped for that reason. The scheduler can lend this space to XP and share workers between scans. It keeps shorter batches and prep jobs that would overlap the preview within the remaining budget. At scan time it can stop its own tagged home XP and share workers. If RAM is still short after five seconds, one warning toast shows the free and required amounts.

| Bitburner command | Result |
| --- | --- |
| `run contract-preview.js --preview` | Run the smaller read-only preview immediately. |
| `run contract-solvers.js --preview` | Show the same summary immediately without submitting. |
| `run contract-solvers.js` | Submit tested answers once per eligible contract. A rejection costs one try. The scan continues after failures. |
| `run contract-solvers.js --preview --details HOST FILE.cct` | Inspect one example's prompt, input, remaining tries and candidate if available. Replace the host and filename with those in the report. |
| `run contract-solvers.js --preview --details` | Print the full read-only report for every contract. This can be long. |

A normal run shows the reward for every solved contract and groups unresolved contracts by type. Each group shows a count and one example location. The report includes the host error count and up to three examples when part of the network is unavailable.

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
