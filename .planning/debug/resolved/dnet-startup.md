---
status: resolved
trigger: "darknet-agent.js failed at dnet.probe during startup before the player purchased DarkscapeNavigator.exe."
created: 2026-12-20T04:45:14-08:00
updated: 2026-12-20T04:50:33-08:00
---

## Cause

The launcher checked the script and RAM without checking the required game program. The home manager then called the locked API. A simulated direct launch reproduced the player's stack at `manageInventory` line 444 and `main` line 473.

## Resolution

Commit `a27e667` checks for `DarkscapeNavigator.exe` on home. The launcher counts a locked service separately and skips its RAM and execution checks. A direct home launch exits with purchase guidance before probing. The home manager uses the file listing API already present in the agent. The worker code and purchases are unchanged.

## Verification

Removing the checks reproduced both regressions. Restoring them passed the 26 focused tests, including the case of a similarly named text file and an existing manager. All 135 local tests passed. ESLint and Prettier passed on the four changed scripts and tests. Repository validation matched its previous 20 lint errors, 607 TypeScript diagnostics and 26 formatting differences.

In-game confirmation is pending. When the program is missing, expect a single unlock hint without a probe error. After buying the program, launch again on home.
