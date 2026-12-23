/*
 * BitNode progress in the player overview
 *
 * Enter `run bitnode-progress.js` in the Bitburner terminal. Both bars update every
 * second and can run alongside `custom-stats.js`. Use `kill bitnode-progress.js`
 * to remove only this script's row.
 *
 * The first bar tracks hacking level toward the World Daemon. The status shows
 * missing prerequisites or how many levels remain. At "Ready to backdoor", you
 * still need to install the backdoor yourself.
 *
 * The Hack XP bar compares your accumulated hacking XP with the total needed for
 * the same level. Hover over it for the full amounts and remaining XP. It uses
 * the Bitburner 3.0.2 skill formula with your current hacking skill multiplier
 * and the BitNode's level multiplier. It works without `Formulas.exe`.
 * https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/PersonObjects/formulas/skill.ts
 *
 * While the server is hidden, the script estimates the target using the Bitburner
 * 3.0.2 BitNode difficulties. It switches to the live requirement when the server
 * appears and uses 6,000 if the target is unknown. Hover over the level bar to
 * see which source it used.
 * https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/BitNode/BitNode.tsx#L557-L1092
 */

const DAEMON = 'w0r1d_d43m0n';
const ROW_ID = 'viteburner-bitnode-progress';
const FALLBACK_LEVEL = 6000;

// Before The Red Pill the server is hidden, and reading multipliers requires BN5 or SF5.
// Bitburner v3.0.2, src/BitNode/BitNode.tsx: WorldDaemonDifficulty by BitNode.
/** @type {Record<number, number>} */
const DIFFICULTY = { 1: 1, 2: 5, 3: 2, 4: 3, 5: 1.5, 6: 2, 7: 2, 8: 1, 9: 2, 10: 2, 11: 1.5, 13: 3, 14: 5, 15: 2 };
// HackingLevelMultiplier defaults to 1. BN12 scales inversely with daemon difficulty.
/** @type {Record<number, number>} */
const LEVEL_MULTIPLIER = { 2: 0.8, 3: 0.8, 6: 0.35, 7: 0.35, 9: 0.5, 10: 0.35, 11: 0.6, 13: 0.25, 14: 0.4, 15: 0.6 };

/**
 * Invert the v3.0.2 skill curve (src/PersonObjects/formulas/skill.ts) without Formulas.exe.
 * @param {number} target
 * @param {number} multiplier
 */
function xpForLevel(target, multiplier) {
  if (multiplier <= 0) return Infinity;
  let xp = Math.max(0, Math.exp((target / multiplier + 200) / 32) - 534.6);
  // Rounding the inverse down can leave the player one level short after the game floors the skill.
  let step = Math.max(1, xp) * Number.EPSILON;
  while (multiplier * (32 * Math.log(xp + 534.6) - 200) < target) {
    xp += step;
    step *= 2;
  }
  return xp;
}

/** @param {number} current @param {number} target */
function percentOf(current, target) {
  if (current >= target) return 100;
  const value = (current / target) * 100;
  return value < 0.1 ? value : Math.min(99.9, Math.round(value * 10) / 10);
}

/** @param {NS} ns */
export function getProgress(ns) {
  const { currentNode, ownedSF, ownedAugs } = ns.getResetInfo();
  const player = ns.getPlayer();
  const level = player.skills.hacking;
  const xp = player.exp.hacking;
  const visible = ns.serverExists(DAEMON);
  const difficulty = currentNode === 12 ? 1.02 ** ((ownedSF.get(12) ?? 0) + 1) : DIFFICULTY[currentNode];
  const required = visible ? ns.getServerRequiredHackingLevel(DAEMON) : 3000 * difficulty;
  // The daemon can have a fractional requirement, but hacking levels are integers.
  const fallback = !Number.isFinite(required) || required <= 0;
  const target = fallback ? FALLBACK_LEVEL : Math.ceil(required);
  const percent = percentOf(level, target);
  const nodeMultiplier = currentNode === 12 ? 1 / difficulty : (LEVEL_MULTIPLIER[currentNode] ?? 1);
  // Only skill multipliers affect the threshold. XP gain bonuses are reflected in player.exp.
  const xpTarget = xpForLevel(target, player.mults.hacking * nodeMultiplier);
  const xpPercent = percentOf(xp, xpTarget);

  let status;
  if (fallback) status = 'Fallback goal';
  else if (!visible) status = ownedAugs.has('The Red Pill') ? 'Daemon hidden' : 'Need Red Pill';
  else if (!ns.hasRootAccess(DAEMON)) status = 'Need root';
  else if (level < target) status = `${(target - level).toLocaleString('en-US')} left`;
  else status = 'Ready to backdoor';

  const source = fallback ? 'Fallback' : visible ? 'Live' : 'Estimated';
  return { currentNode, level, target, percent, status, source, xp, xpTarget, xpPercent };
}

/** @param {Document} doc @param {string} name */
function createBar(doc, name) {
  const grid = doc.createElement('div');
  grid.style.cssText =
    'display:grid; grid-template-columns:auto 1fr auto; gap:0.2rem 0.25rem; font-size:0.8125rem; white-space:nowrap';

  const label = doc.createElement('span');
  const totals = doc.createElement('span');
  const track = doc.createElement('div');
  const fill = doc.createElement('div');
  const status = doc.createElement('span');
  const percent = doc.createElement('span');
  // Allow the totals and status lines to share the middle column in a narrow overview.
  totals.style.cssText = 'grid-column:2 / -1; text-align:right';
  status.style.gridColumn = '1 / 3';
  percent.style.textAlign = 'right';
  track.style.cssText = 'grid-column:1 / -1; height:0.3rem';
  track.setAttribute('role', 'progressbar');
  track.setAttribute('aria-label', name);
  fill.style.cssText = 'height:100%; background:currentColor; transition:width 200ms';
  track.append(fill);
  // A changing native title interrupts hover. A manual popover stays open while its text changes
  // and escapes the overview's clipping without leaving a separate node behind on exit.
  const tooltip = doc.createElement('div');
  tooltip.popover = 'manual';
  tooltip.id = `${ROW_ID}-${name.replaceAll(' ', '-')}`;
  tooltip.setAttribute('role', 'tooltip');
  tooltip.style.cssText =
    'position:fixed; inset:auto; margin:0; padding:0.5rem; border:1px solid; border-radius:4px; pointer-events:none;' +
    'font:inherit; color:inherit; text-align:left; white-space:pre-wrap; overflow-wrap:anywhere;' +
    'box-sizing:border-box; max-width:calc(100vw - 16px); max-height:calc(100vh - 16px)';
  track.setAttribute('aria-describedby', tooltip.id);
  grid.append(label, totals, track, status, percent, tooltip);

  function positionTooltip() {
    if (!tooltip.matches(':popover-open')) return;
    const { right, top, bottom } = grid.getBoundingClientRect();
    const { clientWidth, clientHeight } = doc.documentElement;
    const left = Math.min(right, clientWidth - 8) - tooltip.offsetWidth;
    const below = bottom + 8;
    const height = tooltip.offsetHeight;
    tooltip.style.left = `${Math.max(8, left)}px`;
    tooltip.style.top = `${Math.max(8, below + height <= clientHeight - 8 ? below : top - height - 8)}px`;
  }

  grid.onmouseenter = () => {
    tooltip.showPopover();
    positionTooltip();
  };
  grid.onmouseleave = () => tooltip.hidePopover();

  /** @param {{label: string, totals: string, status: string, percent: number, color: string, well: string, background: string, details: string}} data */
  function render(data) {
    grid.style.color = data.color;
    track.style.backgroundColor = data.well;
    label.textContent = data.label;
    totals.textContent = data.totals;
    status.textContent = data.status;
    percent.textContent = data.percent > 0 && data.percent < 0.1 ? '<0.1%' : `${data.percent}%`;
    fill.style.width = `${data.percent}%`;
    track.setAttribute('aria-valuenow', String(data.percent));
    track.setAttribute('aria-valuetext', `${data.totals}, ${data.status}`);
    tooltip.style.backgroundColor = data.background;
    tooltip.textContent = data.details;
    positionTooltip();
  }

  return { grid, render };
}

/** @param {Document} doc */
function createRow(doc) {
  const row = doc.createElement('tr');
  row.id = ROW_ID;
  const cell = row.insertCell();
  cell.style.padding = '0.35rem 0';
  const levelBar = createBar(doc, 'BitNode hacking level');
  const xpBar = createBar(doc, 'Total hacking XP');
  xpBar.grid.style.marginTop = '0.4rem';
  cell.append(levelBar.grid, xpBar.grid);

  /** @param {NS} ns */
  function update(ns) {
    const theme = ns.ui.getTheme();
    const { currentNode, level, target, percent, source, status, xp, xpTarget, xpPercent } = getProgress(ns);
    const goal = target.toLocaleString('en-US');
    levelBar.render({
      label: `BN${currentNode} Hack`,
      totals: `${level.toLocaleString('en-US')} / ${goal}`,
      status,
      percent,
      color: theme.hack,
      well: theme.well,
      background: theme.backgroundprimary,
      details: `World Daemon (${DAEMON})\n${source} hacking target: ${goal}\n${status}`,
    });

    const remaining = Math.max(0, xpTarget - xp);
    const inRange = Number.isFinite(xpTarget);
    let xpStatus = 'Target met';
    if (!inRange) xpStatus = 'Out of range';
    else if (remaining > 0) xpStatus = `${ns.format.number(remaining, 2)} left`;
    xpBar.render({
      label: 'Hack XP',
      totals: `${ns.format.number(xp, 2)} / ${inRange ? ns.format.number(xpTarget, 2) : '--'}`,
      status: xpStatus,
      percent: xpPercent,
      color: theme.info,
      well: theme.well,
      background: theme.backgroundprimary,
      details: inRange
        ? `Hacking XP for level ${goal}\n${xp.toLocaleString('en-US')} / ${xpTarget.toLocaleString('en-US')}\n${remaining.toLocaleString('en-US')} XP left`
        : `XP for level ${goal} exceeds the numeric range at your current hacking multiplier.`,
    });
  }

  return { row, cell, update };
}

/** @param {NS} ns */
export async function main(ns) {
  ns.disableLog('ALL');
  const doc = globalThis['document'];
  const { row, cell, update } = createRow(doc);
  ns.atExit(() => row.remove());

  while (true) {
    // React may replace the overview. Leave all three hooks free for custom-stats.js.
    const anchor = doc.getElementById('overview-extra-hook-0')?.closest('tr');
    if (anchor) {
      const existing = doc.getElementById(ROW_ID);
      if (existing && existing !== row) {
        ns.tprint('BitNode progress is already running.');
        return;
      }
      if (anchor.nextElementSibling !== row) {
        cell.colSpan = anchor.cells.length;
        anchor.after(row);
      }
      update(ns);
    }
    await ns.sleep(1000);
  }
}
