---
quick_id: 261220-8cv
status: complete
commit: f2f8d20
---

# Hacknet reinvestment

One starter node can use the available cash. Afterward, the script checks `getMoneySources().sinceInstall` every second. It deducts all Hacknet expenses from Hacknet cash income and caps the remaining budget at 10% of current cash. Successful purchases draw down that round's budget. A failed purchase waits for the next round.

All 151 Node tests passed, including ten Hacknet tests. The 32 GiB simulation still fit the staged preview at an estimated 7.7 GiB for Hacknet, leaving two home XP threads between scans. Changed scripts passed lint and formatting. Repository validation still reported 20 lint errors, 589 TypeScript diagnostics and 25 files with formatting issues.

The player has yet to confirm live spending and RAM usage in Bitburner.
