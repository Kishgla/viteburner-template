import assert from 'node:assert/strict';
import test from 'node:test';
import { getProgress, main } from '../src/bitnode-progress.js';

function player({
  node = 3,
  level = 5501,
  required = 6000,
  rooted = true,
  sf12 = 0,
  xp = 10.68e12,
  mult = 9.0494,
} = {}) {
  const visible = required !== null;
  return {
    getResetInfo: () => ({
      currentNode: node,
      ownedSF: new Map([[12, sf12]]),
      ownedAugs: visible ? new Map([['The Red Pill', 1]]) : new Map(),
    }),
    getPlayer: () => ({ skills: { hacking: level }, exp: { hacking: xp }, mults: { hacking: mult, hacking_exp: 12 } }),
    serverExists(host) {
      assert.equal(host, 'w0r1d_d43m0n');
      return visible;
    },
    getServerRequiredHackingLevel(host) {
      assert.ok(this.serverExists(host));
      return required;
    },
    hasRootAccess(host) {
      assert.ok(this.serverExists(host));
      return rooted;
    },
  };
}

test('the live requirement overrides the estimate and rounds fractional targets up', () => {
  const progress = getProgress(player({ level: 3000, required: 3000.1 }));
  assert.equal(progress.target, 3001);
  assert.equal(progress.source, 'Live');
  assert.equal(progress.percent, 99.9);
  assert.equal(progress.status, '1 left');
});

test('hidden daemon uses BitNode difficulty, including the next BN12 level, without querying the server', () => {
  for (const [node, sf12, target] of [
    [1, 0, 3000],
    [2, 0, 15000],
    [3, 0, 6000],
    [5, 0, 4500],
    [12, 0, 3060],
    [12, 2, 3184],
  ]) {
    const progress = getProgress(player({ node, sf12, required: null }));
    assert.equal(progress.target, target);
    assert.equal(progress.source, 'Estimated');
    assert.equal(progress.status, 'Need Red Pill');
  }
});

test('unknown and invalid goals fall back to 6000 without claiming readiness', () => {
  for (const required of [null, 0, NaN, Infinity]) {
    const progress = getProgress(player({ node: 99, level: 7000, required }));
    assert.equal(progress.target, 6000);
    assert.equal(progress.percent, 100);
    assert.equal(progress.status, 'Fallback goal');
  }
});

test('a full bar still distinguishes missing root access from being ready', () => {
  assert.equal(getProgress(player({ level: 6000, rooted: false })).status, 'Need root');
  const progress = getProgress(player({ level: 6100 }));
  assert.equal(progress.status, 'Ready to backdoor');
  assert.equal(progress.percent, 100);
});

test('total hacking XP uses both level multipliers and reaches the requested level after rounding', () => {
  const { xp, xpTarget, xpPercent, percent } = getProgress(player());
  assert.equal(xp, 10.68e12);
  assert.ok(Math.abs(xpTarget - 91_696_667_173_492) < 2);
  assert.equal(Math.floor(9.0494 * 0.8 * (32 * Math.log(xpTarget + 534.6) - 200)), 6000);
  assert.equal(percent, 91.7);
  assert.equal(xpPercent, 11.6);
});

test('XP uses the same rounded, estimated or fallback level as the hacking bar', () => {
  const live = getProgress(player({ required: 3000.1, mult: 10 }));
  assert.equal(Math.round(live.xpTarget), 63_888_369);
  const scaled = getProgress(player({ node: 12, sf12: 2, required: null, mult: 10 }));
  assert.equal(Math.round(scaled.xpTarget), 19_955_050);
  const fallback = getProgress(player({ node: 99, required: null, mult: 10 }));
  assert.equal(Math.round(fallback.xpTarget), 72_004_898_803);
});

test('XP progress updates with the player multiplier and stays bounded at both ends', () => {
  const { xpTarget } = getProgress(player());
  assert.equal(getProgress(player({ xp: 0 })).xpPercent, 0);
  assert.equal(getProgress(player({ xp: xpTarget - 100 })).xpPercent, 99.9);
  assert.equal(getProgress(player({ xp: xpTarget })).xpPercent, 100);
  assert.equal(getProgress(player({ mult: 10 })).xpPercent, 100);
  const extreme = getProgress(player({ node: 13, required: 9000, mult: 1 }));
  assert.equal(extreme.xpTarget, Infinity);
  assert.equal(extreme.xpPercent, 0);
});

test('the overview keeps XP details open through updates, remounts and cleans up only its own row', async (t) => {
  let anchor;
  let cleanup;
  let openTooltip;
  const hook = { textContent: 'ScrInc\nScrExp', closest: () => anchor };
  function createElement() {
    return {
      style: {},
      children: [],
      offsetWidth: 300,
      offsetHeight: 80,
      getBoundingClientRect: () => ({ right: 400, top: 40, bottom: 90 }),
      matches(selector) {
        return selector === ':popover-open' && openTooltip === this;
      },
      showPopover() {
        assert.equal(openTooltip, undefined, 'only open once per hover');
        openTooltip = this;
      },
      hidePopover() {
        assert.equal(openTooltip, this);
        openTooltip = undefined;
      },
      append(...children) {
        this.children.push(...children);
      },
      insertCell() {
        const cell = createElement();
        this.append(cell);
        return cell;
      },
      setAttribute(name, value) {
        this[name] = value;
      },
      remove() {
        if (anchor.nextElementSibling === this) anchor.nextElementSibling = null;
      },
    };
  }
  function mount() {
    anchor = { cells: [hook, {}, {}], after: (row) => (anchor.nextElementSibling = row) };
  }
  globalThis.document = {
    createElement,
    documentElement: { clientWidth: 400, clientHeight: 300 },
    getElementById(id) {
      if (id === 'overview-extra-hook-0') return anchor && hook;
      const row = anchor?.nextElementSibling;
      return row?.id === id ? row : null;
    },
  };
  t.after(() => delete globalThis.document);

  const stop = new Error('end simulation');
  let tick = 0;
  let row;
  let xpTooltip;
  const ns = {
    ...player(),
    disableLog() {},
    ui: { getTheme: () => ({ hack: '#ffff00', info: '#00ffff', well: '#222222', backgroundprimary: '#000000' }) },
    format: { number: (n, digits) => `${(n / 1e12).toFixed(digits)}t` },
    atExit: (fn) => (cleanup = fn),
    async sleep(ms) {
      assert.equal(ms, 1000);
      if (++tick === 1) return mount(); // Overview was missing at launch.
      const [cell] = anchor.nextElementSibling.children;
      assert.equal(cell.colSpan, 3);
      assert.equal(cell.children.length, 2);
      const [levelGrid, xpGrid] = cell.children;
      const [label, levels, track, status, percent] = levelGrid.children;
      const [xpLabel, totals, xpTrack, left, xpPercent] = xpGrid.children;
      assert.equal(label.textContent, 'BN3 Hack');
      assert.equal(track.role, 'progressbar');
      assert.equal(track.children[0].style.width, percent.textContent);
      assert.equal(xpLabel.textContent, 'Hack XP');
      assert.equal(xpTrack.role, 'progressbar');
      assert.equal(xpTrack.children[0].style.width, xpPercent.textContent);
      if (tick === 2) {
        row = anchor.nextElementSibling;
        assert.equal(levels.textContent, '5,501 / 6,000');
        assert.equal(percent.textContent, '91.7%');
        assert.equal(status.textContent, '499 left');
        assert.equal(totals.textContent, '10.68t / 91.70t');
        assert.equal(xpPercent.textContent, '11.6%');
        assert.equal(left.textContent, '81.02t left');
        assert.ok(!xpGrid.title, 'no native tooltip competing with the live details');
        xpGrid.onmouseenter();
        xpTooltip = openTooltip;
        assert.equal(xpTooltip.role, 'tooltip');
        assert.equal(xpTooltip.style.backgroundColor, '#000000');
        assert.equal(xpTooltip.style.left, '92px');
        assert.equal(xpTooltip.style.top, '98px');
        assert.equal(xpTooltip.textContent, 'Hacking XP for level 6,000\n10.68t / 91.70t\n81.02t XP left');
        ns.getPlayer = player({ xp: 10.69e12 }).getPlayer;
        return;
      }
      if (tick === 3) {
        assert.equal(openTooltip, xpTooltip);
        assert.equal(totals.textContent, '10.69t / 91.70t');
        assert.equal(xpTooltip.textContent, 'Hacking XP for level 6,000\n10.69t / 91.70t\n81.01t XP left');
        ns.getPlayer = player({ level: 6000, xp: 91.7e12 }).getPlayer;
        return;
      }
      assert.equal(anchor.nextElementSibling, row);
      assert.equal(percent.textContent, '100%');
      assert.equal(xpPercent.textContent, '100%');
      assert.equal(left.textContent, 'Target met');
      if (tick === 4) {
        assert.equal(openTooltip, xpTooltip);
        assert.equal(xpTooltip.textContent, 'Hacking XP for level 6,000\n91.70t / 91.70t\n0 XP left');
        xpGrid.onmouseleave();
        assert.equal(openTooltip, undefined);
        return mount(); // Simulate React replacing the table.
      }
      levelGrid.onmouseenter();
      assert.match(openTooltip.textContent, /Live hacking target: 6,000\nReady to backdoor/);
      levelGrid.onmouseleave();
      const duplicate = { ...ns, tprint: t.mock.fn(), atExit: t.mock.fn(), sleep: assert.fail };
      await main(duplicate);
      assert.equal(duplicate.tprint.mock.callCount(), 1);
      duplicate.atExit.mock.calls[0].arguments[0]();
      assert.equal(anchor.nextElementSibling, row);
      throw stop;
    },
  };
  await assert.rejects(main(ns), stop);
  cleanup();
  assert.equal(anchor.nextElementSibling, null);
  assert.equal(hook.textContent, 'ScrInc\nScrExp');
});
