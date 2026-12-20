import assert from 'node:assert/strict';
import test from 'node:test';
import { main, SINGLETON_VERSION } from '../src/dynamic-hack-scheduler.js';
import { main as checkStatus } from '../src/test-scripts/scheduler-status-test.js';

function fixture() {
  let pid = 100;
  const jobs = [];
  const joesguns = { requiredHackingSkill: 10 };
  const n00dles = { requiredHackingSkill: 1 };
  const costs = { 'grow.js': 2, 'share.js': 4 };
  const stop = new Error('end tick');
  const noop = () => {};
  let snapshot;
  const ns = {
    pid: 1,
    args: [],
    getScriptName: () => 'dynamic-hack-scheduler.js',
    scan: () => [],
    ps: () => jobs.slice(),
    disableLog: noop,
    clearLog: noop,
    getHackingLevel: () => 10,
    hasRootAccess: () => true,
    fileExists: () => true,
    getScriptRam: (file) => costs[file],
    getServer: (host) => ({
      ...{ joesguns, n00dles }[host],
      maxRam: 100,
      hasAdminRights: true,
      moneyMax: 0,
      ramUsed: jobs.reduce((sum, j) => sum + j.threads * costs[j.filename], 0),
    }),
    exec(filename, host, threads, ...args) {
      jobs.push({ filename, host, threads, args, pid: ++pid });
      return pid;
    },
    kill(id) {
      const index = jobs.findIndex((j) => j.pid === id);
      assert.ok(index >= 0);
      jobs.splice(index, 1);
      return true;
    },
    print: noop,
    clearPort: noop,
    writePort: (_, data) => {
      snapshot = data;
    },
    peek: () => snapshot,
    tprint: (message) => assert.match(message, /^PASS/),
    sleep: async () => {
      throw stop;
    },
  };
  async function tick(...flags) {
    ns.args = [20, ...flags, `--scheduler-version=${SINGLETON_VERSION}`];
    await assert.rejects(main(ns), stop);
    await checkStatus({ ...ns, args: [20] });
    return JSON.parse(snapshot).dashboard;
  }
  return { ns, jobs, joesguns, n00dles, tick };
}

test('XP follows root access and the live fallback requirement without disturbing manual grows', async () => {
  const { ns, jobs, n00dles, tick } = fixture();
  const manual = ns.exec('grow.js', 'home', 2, 'n00dles');
  const primary = await tick('--xp', '--share');
  assert.equal(primary.xpTarget, 'joesguns');
  ns.hasRootAccess = (host) => host === 'n00dles';
  n00dles.requiredHackingSkill = 10;
  const fallback = await tick('--xp', '--share');
  assert.equal(fallback.xpTarget, 'n00dles');
  assert.equal(fallback.xpThreads, primary.xpThreads);
  assert.equal(fallback.shareThreads, primary.shareThreads);
  assert.ok(jobs.some((job) => job.args[3]?.startsWith('xp-n00dles-')));
  n00dles.requiredHackingSkill = 11;
  const blocked = await tick('--xp', '--share');
  assert.equal(blocked.xpTarget, null);
  assert.equal(blocked.xpThreads, 0);
  assert.equal(blocked.shareThreads, 19);
  assert.ok(jobs.some((job) => job.pid === manual));
});

test('unavailable XP targets free only tagged XP for sharing', async () => {
  for (const requirement of [11, undefined]) {
    const { ns, jobs, joesguns, n00dles, tick } = fixture();
    const manual = ns.exec('grow.js', 'home', 2, 'joesguns');
    const first = await tick('--share', '--xp');
    assert.ok(first.xpThreads > 0);
    const share = jobs.find((job) => job.filename === 'share.js');

    joesguns.requiredHackingSkill = requirement;
    n00dles.requiredHackingSkill = requirement;
    const state = await tick('--share', '--xp');
    assert.equal(state.xpEnabled, true);
    assert.equal(state.xpThreads, 0);
    assert.equal(state.shareThreads, 19);
    assert.ok(jobs.includes(share));
    assert.deepEqual(
      jobs.filter((job) => job.filename === 'grow.js').map((job) => job.pid),
      [manual],
    );
  }
});

test('share and XP honor home reserve and only reclaim owned jobs on restart', async () => {
  const { ns, jobs, tick } = fixture();
  const manual = ns.exec('share.js', 'home', 2);
  assert.equal((await tick('--share')).shareThreads, 18);
  assert.equal((await tick('--xp')).xpThreads, 36);
  await tick();
  assert.deepEqual(
    jobs.map((j) => j.pid),
    [manual],
  );
});

test('mixed mode splits RAM, not threads, and replaces only completed workers', async () => {
  const { ns, jobs, tick } = fixture();
  const first = await tick('--share', '--xp');
  assert.equal(first.shareThreads, 10);
  assert.equal(first.xpThreads, 20);
  for (const filename of ['share.js', 'grow.js']) {
    ns.kill(jobs.find((j) => j.filename === filename).pid);
    assert.deepEqual(await tick('--share', '--xp'), first);
    assert.equal(jobs.length, 2);
  }
});

test('prep gets RAM back from both modes before planning', async () => {
  const { ns, jobs, tick } = fixture();
  const manual = ns.exec('share.js', 'home', 1);
  await tick('--share', '--xp');
  assert.equal(jobs.length, 3);
  const server = ns.getServer;
  ns.getServer = () => ({ ...server(), moneyMax: 100, moneyAvailable: 0, requiredHackingSkill: 1 });
  const planning = new Error('prep planning');
  ns.getHackTime = () => {
    throw planning;
  };
  await assert.rejects(main(ns), planning);
  assert.deepEqual(
    jobs.map((j) => j.pid),
    [manual],
  );
});

test('failed sharing falls back to XP and unavailable XP yields to sharing', async () => {
  const { ns, tick } = fixture();
  const exec = ns.exec;
  ns.exec = (file, ...args) => (file === 'share.js' ? 0 : exec(file, ...args));
  const state = await tick('--share', '--xp');
  assert.equal(state.shareWorkers, 0);
  assert.equal(state.xpThreads, 40);
  await tick();
  ns.exec = exec;
  ns.hasRootAccess = () => false;
  assert.equal((await tick('--share', '--xp')).shareThreads, 20);
});

test('remote sharing waits for a successful copy and uses the full remote capacity', async () => {
  const { ns, jobs, tick } = fixture();
  ns.scan = () => ['remote'];
  ns.getServer = (host) => ({ hasAdminRights: true, moneyMax: 0, maxRam: host === 'home' ? 0 : 100, ramUsed: 0 });
  ns.fileExists = (file, host) => file !== 'share.js' || host === 'home';
  ns.scp = () => false;
  assert.equal((await tick('--share')).shareWorkers, 0);
  ns.scp = (...args) => {
    assert.deepEqual(args, ['share.js', 'remote', 'home']);
    return true;
  };
  assert.equal((await tick('--share')).shareThreads, 25);
  assert.equal(jobs[0].host, 'remote');
});
