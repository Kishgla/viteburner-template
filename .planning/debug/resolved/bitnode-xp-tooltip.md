---
status: resolved
trigger: "I noticed an odd behavior from one of the UI elements added by bitnode-progress.js. When I hover over the progress bar, it shows the tooltip with more information, but the tooltip that shows the total hacking xp vanishes and then reappears whenever it gets updated."
created: 2026-12-22T16:10:00-08:00
updated: 2026-12-22T16:31:09-08:00
---

## Cause

Holding the pointer over Hack XP while earning XP made the tooltip disappear and reappear each second. The bar stayed mounted and the XP text remained complete. Each refresh rewrote `grid.title`, interrupting the browser's native tooltip.

## Resolution

`src/bitnode-progress.js` gives each progress bar one popover. Moving the pointer onto the bar opens it, and moving away closes it. Each refresh updates the text in place.

## Verification

- The player confirmed in Bitburner, “Yes, it stays open and updates.”
- In headless Microsoft Edge 159, the widget ran with simulated Netscript and player data. A single simulated hover kept the tooltip open through five one-second updates of 1 XP each. Current and remaining XP were correct on every update. The tooltip closed on mouse leave. Text fit at the top right and bottom left. The level tooltip and row cleanup also passed.
- All 157 Node tests passed. Repository validation reported 20 lint errors, 589 TypeScript diagnostics and 25 formatting findings outside the changed files.

## Prevention

The original overview test checked only the initial title. The regression test in `tools/bitnode-progress.test.mjs` now holds one hover through a 1 XP gain and the final update to zero XP remaining, then checks dismissal on mouse leave. It failed with the original code and caught both stale text and early dismissal.
