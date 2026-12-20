import assert from 'node:assert/strict';
import test from 'node:test';
import { main, SINGLETON_VERSION } from '../src/dynamic-hack-scheduler.js';
const version = `--scheduler-version=${SINGLETON_VERSION}`;

// Keep workers alive across ticks and restarts. Only the scheduler clock advances.
function fixture(t, names = []) {
  let now = 1700000000000;
  t.mock.method(Date, 'now', () => now);
  const jobs = new Map();
  const frames = [];
  const snapshots = [];
  const tail = [];
  const targets = names.map((hostname, i) => ({
    hostname,
    moneyMax: 100 + i,
    moneyAvailable: 100 + i,
    hackDifficulty: 1,
    minDifficulty: 1,
    requiredHackingSkill: 1,
  }));
  const home = { hostname: 'home', maxRam: 1024, moneyMax: 0 };
  let pid = 10;
  const ns = {
    pid: 1,
    getScriptName: () => 'dynamic-hack-scheduler.js',
    scan: (host) => (host === 'home' ? names : []),
    ps: (host) => (host === 'home' ? [...jobs.values()] : []),
    getServer: (host) => ({
      maxRam: 0,
      ramUsed: 0,
      hasAdminRights: true,
      ...(host === 'home' ? home : targets.find((s) => s.hostname === host)),
    }),
    getHackingLevel: () => 100,
    fileExists: () => true,
    read: () => '',
    getScriptRam: () => 2,
    getHackTime: () => 1000,
    getGrowTime: () => 3200,
    getWeakenTime: () => 4000,
    hackAnalyzeThreads: () => 1,
    hackAnalyze: () => 0.1,
    growthAnalyze: () => 2,
    exec(filename, host, threads, ...args) {
      jobs.set(++pid, { filename, host, threads, args, pid });
      return pid;
    },
    kill: t.mock.fn((id) => jobs.delete(id)),
    isRunning: (id) => jobs.has(id),
    disableLog: (name) => assert.equal(name, 'ALL'),
    clearPort() {},
    writePort(port, data) {
      assert.equal(port, 20);
      snapshots.push(JSON.parse(data));
    },
    clearLog() {
      tail.length = 0;
      frames.push({ time: now, lines: [] });
    },
    print(line) {
      tail.push(line);
      frames.at(-1)?.lines.push(line);
    },
  };
  async function run(ticks, flags = [], afterTick = () => {}) {
    ns.args = [20, version, ...flags];
    const stop = new Error('end simulation');
    // Supply elapsed times starting at zero to jump between ticks.
    const start = now;
    let index = 0;
    ns.sleep = async (ms) => {
      afterTick(snapshots.at(-1));
      if (++index === (Array.isArray(ticks) ? ticks.length : ticks)) throw stop;
      now = Array.isArray(ticks) ? start + ticks[index] : now + ms;
    };
    await assert.rejects(main(ns), stop);
  }
  return { ns, run, targets, home, jobs, frames, snapshots, tail, kill: ns.kill };
}

test('scheduler launches only a compact contract preview every ten minutes', async (t) => {
  const { ns, run, tail } = fixture(t);
  const start = Date.now();
  const launches = [];
  ns.exec = (...args) => launches.push([Date.now() - start, ...args]);
  ns.tprint = ns.toast = t.mock.fn();
  await run([0, 599_999, 600_000, 600_250, 1_199_999, 1_200_000, 3_100_000, 3_100_250, 3_600_000], ['--event-only']);
  assert.deepEqual(launches, [
    [600_000, 'contract-solvers.js', 'home', 1, '--preview'],
    [1_200_000, 'contract-solvers.js', 'home', 1, '--preview'],
    [3_100_000, 'contract-solvers.js', 'home', 1, '--preview'],
  ]);
  assert.equal(ns.tprint.mock.callCount(), 0);
  assert.deepEqual(tail, []);
});

test('busy, missing and failed previews wait a full interval without interrupting tracking', async (t) => {
  const { ns, run, jobs, snapshots } = fixture(t);
  const start = Date.now();
  const elapsed = () => Date.now() - start;
  const scanner = 'contract-solvers.js';
  jobs.set(99, { filename: scanner, args: [], pid: 99 });
  ns.fileExists = (file, host) => !(file === scanner && host === 'home' && elapsed() === 1_200_000);
  const attempts = [];
  ns.exec = () => {
    attempts.push(elapsed());
    if (elapsed() === 1_800_000) return 0;
    if (elapsed() === 2_400_000) throw new Error('launch failed');
    return 101;
  };
  const ticks = [0, 600_000, 600_250, 1_200_000, 1_200_250, 1_800_000, 1_800_250, 2_400_000, 2_400_250, 3_000_000];
  await run(ticks, [], () => {
    if (elapsed() === 600_000) jobs.delete(99);
  });
  assert.deepEqual(attempts, [1_800_000, 2_400_000, 3_000_000]);
  assert.equal(snapshots.length, ticks.length);
});

test('relaunch changes port and modes while recovering both prep and batch workers', async (t) => {
  const { ns, run, targets, jobs, snapshots, frames } = fixture(t, ['prep', 'batch']);
  targets[0].moneyAvailable = 0;
  ns.hasRootAccess = () => true;
  await run(1, ['--xp']);
  const first = snapshots[0];
  assert.ok(first.dashboard.xpThreads > 0);
  assert.equal(first.preps.length, 1);
  assert.equal(first.batches.length, 6);
  const active = [...first.preps, ...first.batches].flatMap((job) => job.operations.map((op) => op.pid));
  const old = { filename: ns.getScriptName(), pid: ns.pid, args: ns.args };
  jobs.set(old.pid, old);
  const args = [19, '--share', '--xp', '--event-only', '--status-interval=500'];
  const spawn = t.mock.fn();
  await main({ ...ns, pid: 1000, args, spawn });
  assert.equal(spawn.mock.callCount(), 1);
  assert.ok(jobs.has(old.pid));
  const [filename, , ...tagged] = spawn.mock.calls[0].arguments;
  assert.equal(filename, old.filename);
  const stop = new Error('replacement tick');
  const replacement = {
    ...ns,
    pid: 1001,
    args: tagged,
    tprint: t.mock.fn(),
    writePort(port, data) {
      assert.equal(port, 19);
      snapshots.push(JSON.parse(data));
    },
    sleep: async () => {
      throw stop;
    },
  };
  await assert.rejects(main(replacement), stop);
  assert.ok(!jobs.has(old.pid));
  const second = snapshots[1];
  assert.equal(second.schedulerPid, 1001);
  assert.equal(second.dashboard.statusInterval, 500);
  assert.equal(second.dashboard.eventOnly, true);
  assert.equal(frames.length, 1);
  assert.ok(second.dashboard.shareThreads > 0 && second.dashboard.xpThreads > 0);
  assert.ok(second.targets.every((row) => row.state === 'recovering'));
  for (const key of ['preps', 'batches']) {
    assert.deepEqual(
      second[key].map((job) => job.id),
      first[key].map((job) => job.id),
    );
  }
  assert.ok(active.every((pid) => jobs.has(pid)));
  assert.equal(ns.kill.mock.callCount(), 2); // old owner and its XP worker

  jobs.set(replacement.pid, { filename, pid: replacement.pid, args: tagged });
  await assert.rejects(main({ ...replacement, pid: 1002, args: [version] }), stop);
  assert.equal(frames.length, 2);
  assert.equal(snapshots.length, 2);
  assert.deepEqual([...jobs.keys()].sort(), active.sort());
});

test('equivalent, malformed and unavailable settings leave the current owner intact', async (t) => {
  const { ns, jobs } = fixture(t);
  const owner = { filename: ns.getScriptName(), pid: 5, args: [20, '--xp', version] };
  jobs.set(owner.pid, owner);
  ns.fileExists = () => false;
  for (const args of [
    ['--xp', '--status-interval=2000', '20'],
    [0],
    [21],
    [1.5],
    [19, 20],
    ['--xpp'],
    ['--share'],
    ['--status-interval=1'],
    ['--test-fail-exec-after=-1'],
  ]) {
    const tprint = t.mock.fn();
    await main({ ...ns, args, tprint });
    assert.equal(tprint.mock.callCount(), 1);
    assert.equal(jobs.get(owner.pid), owner);
    assert.equal(ns.kill.mock.callCount(), 0);
  }
});

for (const interval of [2000, 500, 250]) {
  test(`refresh every ${interval} ms${interval === 2000 ? ' by default' : ''}`, async (t) => {
    const { run, frames, snapshots } = fixture(t);
    await run(17, interval === 2000 ? [] : [`--status-interval=${interval}`]);
    assert.equal(snapshots.length, 17);
    assert.ok(snapshots.every((s) => !s.dashboard.eventOnly && s.dashboard.statusInterval === interval));
    assert.deepEqual(
      frames.map((f) => f.time - frames[0].time),
      Array.from({ length: 4000 / interval + 1 }, (_, i) => i * interval),
    );
  });
}

test('invalid intervals exit before claiming the scheduler', async () => {
  for (const values of [['249'], ['250.5'], ['abc'], ['Infinity'], [''], ['500', '750']]) {
    const messages = [];
    await main({
      args: values.map((v) => '--status-interval=' + v),
      getScriptName: () => 'scheduler',
      tprint: (m) => messages.push(m),
    });
    assert.equal(messages.length, 1);
    assert.match(messages[0], values.length > 1 ? /only be supplied once/ : /integer of at least 250/);
  }
});

test('event-only retains launch events and tracking without rendering', async (t) => {
  const { run, targets, tail, frames, snapshots } = fixture(t, ['food']);
  targets[0].moneyAvailable = 0;
  await run(10, ['--event-only']);
  assert.equal(frames.length, 0);
  assert.equal(tail.length, 1);
  assert.match(tail[0], /^PREP .*target=food/);
  assert.equal(snapshots.length, 10);
  assert.ok(snapshots.every((s) => s.dashboard.eventOnly));
});

const fast = ['--status-interval=250'];
function checkRow(frame, name, state, pipe, prep, landing) {
  const row = frame.lines[3];
  assert.equal(row.length, 65);
  assert.equal(row.slice(0, 50), [name.padEnd(20), state.padEnd(12), pipe.padEnd(6), prep.padEnd(8), ''].join(' '));
  assert.equal(row.slice(50).trim(), landing === null ? '-' : new Date(landing).toLocaleTimeString());
}

for (const name of ['a', 'abcdefghijklmnopqrst', 'abcdefghijklmnopqrst-extra']) {
  test(`aligned prep, batching, draining and recovery for ${name}`, async (t) => {
    const { run, targets, frames, snapshots, jobs } = fixture(t, [name]);
    const label = name.length > 20 ? 'abcdefghijklmnopqrs…' : name;
    targets[0].hackDifficulty = 7;
    await run(4, fast, () => {
      if (snapshots.length === 2) {
        jobs.clear();
        targets[0].hackDifficulty = 1;
      }
      if (snapshots.length === 3) targets[0].moneyAvailable = 0;
    });
    await run(1, fast);
    const expected = [
      ['prep-new', '0/6', 'weaken'],
      ['prep-weaken', '0/6', 'weaken'],
      ['batching', '6/6', '-'],
      ['draining', '6/6', '-'],
      ['recovering', '6/6', '-'],
    ];
    expected.forEach(([state, pipe, prep], i) => {
      const { nextLanding } = snapshots[i].targets[0];
      assert.ok(Number.isFinite(nextLanding));
      checkRow(frames[i], label, state, pipe, prep, nextLanding);
    });
  });
}

test('RAM failure survives successful prep until a failed launch rolls back', async (t) => {
  const { run, targets, home, jobs, frames, snapshots, kill } = fixture(t, ['a']);
  home.maxRam = 1;
  targets[0].hackDifficulty = 7;
  await run(3, [...fast, '--test-fail-exec-after=1'], () => {
    home.maxRam = 1024;
    if (snapshots.length === 2) {
      jobs.clear();
      targets[0].hackDifficulty = 1;
    }
  });
  checkRow(frames[0], 'a', 'prep-wait', '0/6', '-', null);
  const footer = frames.map((f) => f.lines.at(-1));
  assert.match(footer[0], /^Latest failure: a insufficient-ram prep-weaken:120$/);
  assert.equal(snapshots[1].dispatchAttempts.at(-1).status, 'complete');
  assert.equal(footer[1], footer[0]);
  assert.equal(footer[2], 'Latest failure: a launch-failed');
  assert.equal(kill.mock.callCount(), 1);
  assert.equal(kill.mock.calls[0].result, true);
  assert.equal(jobs.size, 0);
});

test('refreshes keep the first 20 targets in order despite ranking changes and bound the tail', async (t) => {
  const names = Array.from({ length: 21 }, (_, i) => 'server-' + i);
  names[0] = 'x'.repeat(70);
  const { run, targets, home, frames, tail } = fixture(t, names);
  home.maxRam = 1;
  await run(81, [], () => {
    targets[0].moneyMax = 1000;
  });
  assert.equal(frames.length, 11);
  for (const { lines } of frames) {
    assert.equal(lines.length, 25);
    assert.equal(lines[2], 'TARGET               STATE        PIPE   PREP     NEXT LANDING   ');
    assert.deepEqual(
      lines.slice(3, 23).map((row) => row.slice(0, 20).trim()),
      names.slice(1).reverse(),
    );
  }
  assert.equal(frames[0].lines.at(-1), 'Latest failure: ' + 'x'.repeat(48) + '…');
  assert.deepEqual(tail, frames.at(-1).lines);
});
