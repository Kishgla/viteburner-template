import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import ts from 'typescript';
import { main as runScanner } from '../src/contract-solvers.js';
import { main, SINGLETON_VERSION } from '../src/dynamic-hack-scheduler.js';
const version = `--scheduler-version=${SINGLETON_VERSION}`;
const scanner = 'contract-solvers.js';

test('scheduler identifiers avoid the 10 GiB codingcontract.attempt name collision', () => {
  for (const file of ['dynamic-hack-scheduler.js', 'helpers.js', 'contract-preview-plan.js']) {
    const source = readFileSync(new URL('../src/' + file, import.meta.url), 'utf8');
    function check(node) {
      if (ts.isIdentifier(node)) assert.notEqual(node.text, 'attempt', file);
      ts.forEachChild(node, check);
    }
    check(ts.createSourceFile(file, source, ts.ScriptTarget.Latest));
  }
});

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
      requiredHackingSkill: { joesguns: 10, n00dles: 1 }[host],
      ...(host === 'home' ? home : targets.find((s) => s.hostname === host)),
    }),
    getHackingLevel: () => 100,
    fileExists: () => true,
    read: () => '',
    getScriptRam: (file) => (file === 'dynamic-hack-scheduler.js' ? 11.25 : 2),
    getFunctionRamCost: (name) => {
      assert.equal(name, 'spawn');
      return 2;
    },
    getHackTime: () => 1000,
    getGrowTime: () => 3200,
    getWeakenTime: () => 4000,
    hackAnalyze: () => 0.1,
    growthAnalyze: () => 2,
    exec(filename, host, threads, ...args) {
      jobs.set(++pid, { filename, host, threads, args, pid });
      return pid;
    },
    kill: t.mock.fn((id) => jobs.delete(id)),
    toast: t.mock.fn(),
    tprint: t.mock.fn(),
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

// Unlike the dashboard-only fixture, each worker consumes RAM and exec can fail.
function previewFixture(t, scannerRam, names = []) {
  const simulation = fixture(t, names);
  const { ns, home } = simulation;
  home.maxRam = 100;
  ns.fileExists = (file) => !file.startsWith('contract-preview');
  ns.hasRootAccess = () => true;
  ns.getScriptRam = (file) => (file === scanner ? scannerRam : file === 'share.js' ? 4 : 2);
  const getServer = ns.getServer;
  ns.getServer = (host) => ({
    ...getServer(host),
    ramUsed: ns.ps(host).reduce((ram, job) => ram + job.threads * ns.getScriptRam(job.filename), 0),
  });
  const exec = ns.exec;
  ns.exec = t.mock.fn((file, host, threads, ...args) => {
    const { maxRam, ramUsed } = ns.getServer(host);
    if (threads * ns.getScriptRam(file) > maxRam - ramUsed) return 0;
    return exec(file, host, threads, ...args);
  });
  return simulation;
}

test('XP switches from n00dles to joesguns at the required level without a restart', async (t) => {
  const { ns, run, targets, snapshots } = previewFixture(t, 17, ['joesguns']);
  targets[0].requiredHackingSkill = 10;
  ns.getHackingLevel = () => 9 + snapshots.length;
  const xpTargets = [];
  await run(3, ['--xp'], ({ dashboard }) => {
    const workers = ns.ps('home').filter((job) => job.filename === 'grow.js' && job.args[3]?.startsWith('xp-'));
    assert.equal(workers.length, 1);
    assert.equal(workers[0].args[0], dashboard.xpTarget);
    xpTargets.push(workers[0].args[0]);
  });
  assert.deepEqual(xpTargets, ['n00dles', 'joesguns', 'joesguns']);
  assert.ok(snapshots.every((s) => s.dashboard.xpEnabled));
  assert.deepEqual(
    snapshots.map((s) => [s.batches.length, s.dashboard.xpThreads]),
    [
      [0, 40],
      [6, 10],
      [6, 10],
    ],
  );
});

test('level one XP on n00dles yields to a preview and resumes after it finishes', async (t) => {
  const { ns, run, jobs, snapshots, tail } = previewFixture(t, 90);
  ns.getHackingLevel = () => 1;
  await run([0, 600_000, 600_250], ['--xp'], () => {
    if (snapshots.length === 2) {
      const preview = ns.ps('home').find((job) => job.filename === scanner);
      assert.ok(preview);
      jobs.delete(preview.pid);
    }
  });
  assert.deepEqual(
    snapshots.map((s) => s.dashboard.xpThreads),
    [40, 0, 40],
  );
  assert.ok(tail.some((line) => line.includes('target=n00dles')));
});

test('scheduler launches only a compact contract preview every ten minutes', async (t) => {
  const { ns, run, tail } = fixture(t);
  const start = Date.now();
  const launches = [];
  ns.exec = (...args) => launches.push([Date.now() - start, ...args]);
  await run([0, 599_999, 600_000, 600_250, 1_199_999, 1_200_000, 3_100_000, 3_100_250, 3_600_000], ['--event-only']);
  assert.deepEqual(launches, [
    [600_000, 'contract-solvers.js', 'home', 1, '--preview'],
    [1_200_000, 'contract-solvers.js', 'home', 1, '--preview'],
    [3_100_000, 'contract-solvers.js', 'home', 1, '--preview'],
  ]);
  assert.equal(ns.tprint.mock.callCount(), 0);
  assert.equal(ns.toast.mock.callCount(), 0);
  assert.deepEqual(tail, []);
});

for (const ready of [0, 1]) {
  test(`scheduled preview with ${ready} ready shows one toast and prints only a positive count`, async (t) => {
    const { ns, run } = fixture(t);
    const submit = t.mock.fn();
    const contract = { type: 'Subarray with Maximum Sum', data: [42], numTriesRemaining: () => ready, submit };
    ns.ls = () => ['candidate.cct'];
    ns.codingcontract = { getContract: () => contract };
    const previews = [];
    ns.exec = (file, host, threads, ...args) => {
      assert.equal(file, scanner);
      return previews.push(runScanner({ ...ns, args }));
    };
    await run([0, 600_000]);
    await Promise.all(previews);
    assert.equal(previews.length, 1);
    assert.equal(submit.mock.callCount(), 0);
    assert.equal(ns.toast.mock.callCount(), 1);
    assert.ok(ns.toast.mock.calls[0].arguments[0].includes(`1 found | ${ready} ready`));
    assert.deepEqual(
      ns.tprint.mock.calls.map((call) => call.arguments),
      ready ? [['INFO: 1 solvable contract.']] : [],
    );
  });
}

// With 10 GB protected, the two workers hold 32 GB and 38 GB. Only the larger one can clear 58 GB alone.
for (const [cost, kills] of [
  [19, 0],
  [20, 0],
  [21, 1],
  [58, 1],
  [90, 2],
]) {
  test(`a ${cost} GB preview with 20 GB free reclaims only necessary home overflow`, async (t) => {
    const { ns, run, jobs, snapshots } = previewFixture(t, cost);
    const protectedPids = [
      ns.exec('share.js', 'home', 1),
      ns.exec('grow.js', 'home', 1, 'joesguns'),
      ns.exec('grow.js', 'home', 1, 'food', false, 0, 'prep-grow-food'),
      ns.exec('grow.js', 'home', 1, 'food', false, 0, 'batch-food'),
    ];
    await run([0, 599_999, 600_000, 600_250], ['--xp', '--share'], () => {
      if (snapshots.length === 2) {
        assert.equal(ns.getServer('home').ramUsed, 80);
        assert.equal(ns.kill.mock.callCount(), 0);
      }
    });
    const launches = ns.exec.mock.calls.filter((call) => call.arguments[0] === scanner);
    assert.deepEqual(
      launches.map((call) => call.arguments),
      [[scanner, 'home', 1, '--preview']],
    );
    assert.ok(launches[0].result > 0, 'scanner must fit when exec runs');
    assert.equal(ns.kill.mock.callCount(), kills);
    assert.ok(protectedPids.every((pid) => jobs.has(pid)));
    assert.equal(ns.toast.mock.callCount(), 0);
    assert.equal(ns.tprint.mock.callCount(), 0);
  });
}

test('a 32 GiB home with the scheduler, Hacknet and progress bar fits the smaller preview', async (t) => {
  const { ns, run, jobs, home, snapshots } = previewFixture(t, 17);
  home.maxRam = 32;
  const costs = {
    'dynamic-hack-scheduler.js': 9.25,
    'hacknet-automator.js': 7.7,
    'bitnode-progress.js': 3.45,
    'contract-preview.js': 9,
    'contract-preview-check.js': 8.6,
    [scanner]: 17,
    'grow.js': 1.75,
  };
  ns.getScriptRam = (file) => costs[file];
  ns.fileExists = () => true;
  const owner = ns.exec('dynamic-hack-scheduler.js', 'home', 1, version, '--xp');
  ns.pid = owner;
  const hacknet = ns.exec('hacknet-automator.js', 'home', 1);
  const progress = ns.exec('bitnode-progress.js', 'home', 1);
  await run([0, 600_000, 600_250], ['--xp'], () => {
    if (snapshots.length === 2) {
      const preview = ns.ps('home').find((job) => job.filename === 'contract-preview.js');
      assert.deepEqual(preview?.args, ['--preview']);
      assert.equal(ns.getServer('home').ramUsed, 29.4);
      jobs.delete(preview.pid);
    }
  });
  assert.deepEqual(
    snapshots.map((s) => s.dashboard.xpThreads),
    [2, 0, 2],
  );
  assert.ok([owner, hacknet, progress].every((id) => jobs.has(id)));
  assert.equal(ns.toast.mock.callCount(), 0);
  assert.equal(ns.tprint.mock.callCount(), 0);
});

test('a 32 GB home makes room only for batches that would overlap the 17 GB preview', async (t) => {
  const { ns, run, jobs, home, snapshots } = previewFixture(t, 17, ['food']);
  home.maxRam = 32;
  const owner = ns.exec('owner.js', 'home', 5);
  // With 10 GB in use, a 10 GB batch fits under the normal cap but would block the preview.
  await run([0, 599_000, 600_000, 600_250], [], (snapshot) => {
    if (snapshots.length === 1) {
      assert.equal(snapshot.batches.length, 1);
      for (const op of snapshot.batches[0].operations) jobs.delete(op.pid);
    }
    if (snapshots.length === 2) assert.equal(snapshot.batches.length, 0);
    if (snapshots.length === 3) {
      const scan = ns.ps('home').find((job) => job.filename === scanner);
      assert.ok(scan);
      jobs.delete(scan.pid);
    }
  });
  assert.equal(snapshots.at(-1).batches.length, 1);
  assert.ok(jobs.has(owner));
  assert.equal(ns.kill.mock.callCount(), 0);
  assert.equal(ns.toast.mock.callCount(), 0);
});

test('a temporary RAM shortage clears before the next refill without a warning', async (t) => {
  const { ns, run, jobs, snapshots } = previewFixture(t, 25);
  const manual = ns.exec('share.js', 'home', 20);
  await run([0, 600_000, 600_250, 605_000], ['--xp'], () => {
    if (snapshots.length === 2) jobs.delete(manual);
  });
  const launches = ns.exec.mock.calls.filter((call) => call.arguments[0] === scanner);
  assert.equal(launches.length, 1);
  assert.ok(launches[0].result > 0);
  assert.equal(ns.kill.mock.callCount(), 0);
  assert.equal(ns.toast.mock.callCount(), 0);
  assert.equal(ns.tprint.mock.callCount(), 0);
});

test('persistent RAM shortage warns once without killing overflow that cannot make the preview fit', async (t) => {
  const { ns, run, jobs, snapshots } = previewFixture(t, 25);
  const manual = ns.exec('share.js', 'home', 19);
  const ticks = [0, 600_000, 600_250, 604_999, 605_000, 605_250, 610_000];
  await run(ticks, ['--xp'], () => {
    if (snapshots.length === 4) assert.equal(ns.toast.mock.callCount(), 0);
  });
  assert.equal(snapshots.length, ticks.length);
  assert.ok(snapshots.every((s) => s.dashboard.xpThreads === 2));
  assert.ok(jobs.has(manual));
  assert.equal(ns.kill.mock.callCount(), 0);
  assert.equal(ns.toast.mock.callCount(), 1);
  const [message, variant] = ns.toast.mock.calls[0].arguments;
  assert.match(message, /preview.*RAM/i);
  assert.equal(variant, 'warning');
  assert.equal(ns.tprint.mock.callCount(), 0);
  assert.ok(ns.exec.mock.calls.every((call) => call.arguments[0] !== scanner));
});

test('busy, missing and failed previews wait a full interval without interrupting tracking', async (t) => {
  const { ns, run, jobs, snapshots } = fixture(t);
  const start = Date.now();
  const elapsed = () => Date.now() - start;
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
  assert.equal(ns.toast.mock.callCount(), 3);
  assert.ok(ns.toast.mock.calls.every((call) => call.arguments[1] === 'warning'));
  assert.equal(ns.tprint.mock.callCount(), 0);
});

test('event-only mode warns once and keeps launch error details in the log', async (t) => {
  const { ns, run, tail } = fixture(t);
  ns.exec = () => {
    throw new Error('test failure');
  };
  await run([0, 600_000, 600_250], ['--event-only']);
  assert.equal(ns.toast.mock.callCount(), 1);
  assert.doesNotMatch(ns.toast.mock.calls[0].arguments[0], /test failure/);
  assert.equal(tail.length, 1);
  assert.match(tail[0], /test failure/);
  assert.equal(ns.tprint.mock.callCount(), 0);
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
  const [filename, launchOptions, ...tagged] = spawn.mock.calls[0].arguments;
  assert.equal(filename, old.filename);
  assert.deepEqual(launchOptions, { threads: 1, spawnDelay: 0, ramOverride: 9.25 });
  assert.deepEqual(tagged, [...args, version]);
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

test('batch sizing shares one hack fraction between thread count and recovery', async (t) => {
  const { ns, run, jobs } = fixture(t, ['food']);
  ns.hackAnalyze = () => 0.025;
  ns.growthAnalyze = (host, multiplier) => {
    assert.equal(host, 'food');
    assert.equal(multiplier, 100 / 93);
    return 2;
  };
  await run(1);
  const hacks = [...jobs.values()].filter((job) => job.filename === 'hack.js');
  assert.equal(hacks.length, 6);
  assert.ok(hacks.every((job) => job.threads === 3));
});

test('help prints public options and examples without touching the running scheduler', async () => {
  for (const args of [['--help'], ['-h'], [20, '--share', '--help']]) {
    const messages = [];
    await main({ args, tprint: (line) => messages.push(line) });
    assert.equal(messages.length, 1);
    const [help] = messages;
    assert.match(help, /run dynamic-hack-scheduler\.js \[port\]/);
    assert.match(help, /1-20/);
    assert.match(help, /--status-interval=N.*2000.*250/);
    for (const option of ['--xp', '--share', '--event-only', '--version', '--help']) assert.ok(help.includes(option));
    assert.match(help, /run dynamic-hack-scheduler\.js 20 --xp --share/);
    assert.match(help, /joesguns.*n00dles/);
    assert.doesNotMatch(help, /--scheduler-version|--test-fail/);
  }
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
    assert.match(messages[0], /--help/);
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
