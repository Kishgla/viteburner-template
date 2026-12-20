import assert from 'node:assert/strict';
import test from 'node:test';
import { main } from '../src/automate.js';

const scheduler = 'dynamic-hack-scheduler.js';
const agent = 'darknet-agent.js';
const matrix = 'lib/matrix-bg.js';
const expectedArgs = {
  [scheduler]: ['--xp'],
  [matrix]: ['-c', 116, '-S', 120, '-b', 2, '-o', 50, '--no-pause', '--init-color', 0, '-d', 50],
};
const services = {
  [scheduler]: 11.25,
  'hacknet-automator.js': 7.1,
  'purchase-servers.js': 8.5,
  'gang-manager.js': 26.2,
  'Stock-trader.js': 30.2,
  'bitnode-progress.js': 3.45,
  [agent]: 7.75,
  [matrix]: 2.2,
};
const preview = { 'contract-solvers.js': 17, 'contract-preview.js': 9, 'contract-preview-check.js': 8.6 };

async function launch({ ram = 32, running, fail = false, files = { ...services, ...preview }, unlocked = true } = {}) {
  const launcher = { filename: 'automate.js', pid: 1, threads: 1 };
  const jobs = [launcher];
  if (running) jobs.push({ filename: running, pid: 2, threads: 1, args: [20] });
  const lines = [];
  const started = [];
  const used = () => jobs.reduce((sum, job) => sum + (job === launcher ? 3.4 : files[job.filename]), 0);
  await main({
    pid: launcher.pid,
    ramOverride: () => 3.4,
    ps: () => jobs.slice(),
    fileExists(file, host) {
      assert.equal(host, 'home');
      return file === 'DarkscapeNavigator.exe' ? unlocked : Object.hasOwn(files, file);
    },
    getScriptRam(file) {
      if (!unlocked && file === agent) assert.fail('checked RAM for a locked service');
      return files[file];
    },
    getServerMaxRam: () => ram,
    getServerUsedRam: used,
    format: { ram: (size) => size + 'GiB' },
    tprint: (line) => lines.push(line),
    exec(filename, host, threads, ...args) {
      assert.equal(host, 'home');
      assert.equal(threads, 1);
      assert.deepEqual(args, expectedArgs[filename] ?? []);
      assert.ok(Math.round((ram - used() - files[filename]) * 100) >= 0);
      if (filename === scheduler && fail) return 0;
      const pid = jobs.length + 1;
      jobs.push({ filename, pid, threads, args });
      started.push(filename);
      return pid;
    },
  });
  jobs.shift();
  return { lines, started, free: ram - used() };
}

test('32 GiB startup leaves room for the staged preview and continues to small services', async () => {
  const { lines, started, free } = await launch();
  assert.deepEqual(started, [scheduler, 'hacknet-automator.js', 'bitnode-progress.js']);
  assert.ok(free >= 9);
  assert.ok(lines.some((line) => /^SKIP .*purchase-servers.*9GiB.*preview/.test(line)));
  assert.ok(lines.some((line) => /^ERROR Cannot start gang-manager/.test(line)));
  assert.ok(lines.some((line) => /^SKIP .*matrix-bg\.js.*preview/.test(line)));
  assert.match(lines.at(-1), /3 started.*2 skipped for previews.*3 failed/);
});

test('a running scheduler gets the same reservation and can use exactly the RAM returned on exit', async () => {
  const { lines, started, free } = await launch({ running: scheduler, ram: 27.35 });
  assert.deepEqual(started, ['hacknet-automator.js']);
  assert.equal(free, 9);
  assert.match(lines.at(-1), /1 already running/);
});

test('large home launches every default script in order with the requested Matrix settings', async () => {
  const { started, free } = await launch({ ram: 128 });
  assert.deepEqual(started, Object.keys(services));
  assert.ok(free >= 9);
});

test('an existing Matrix background keeps its settings and is never launched twice', async () => {
  const { lines, started } = await launch({ ram: 128, running: matrix });
  assert.ok(!started.includes(matrix));
  assert.ok(lines.some((line) => line.includes('lib/matrix-bg.js is already running')));
});

test('without DarkscapeNavigator.exe the launcher skips only the locked service before checking RAM', async () => {
  const { lines, started } = await launch({ ram: 128, unlocked: false });
  assert.deepEqual(
    started,
    Object.keys(services).filter((file) => file !== agent),
  );
  assert.ok(lines.some((line) => /^SKIP .*darknet-agent\.js.*DarkscapeNavigator\.exe.*TOR/.test(line)));
  assert.match(lines.at(-1), /7 started, 1 locked, 0 already running, 0 failed/);
});

test('an existing darknet manager counts as running even if its prerequisite is missing', async () => {
  const { lines, started } = await launch({ ram: 128, unlocked: false, running: agent });
  assert.ok(!started.includes(agent));
  assert.ok(lines.some((line) => /^SKIP .*darknet-agent\.js is already running/.test(line)));
  assert.match(lines.at(-1), /7 started, 1 already running, 0 failed/);
});

test('a missing stage falls back to the full preview budget', async () => {
  const { started, free } = await launch({ files: { ...services, 'contract-solvers.js': 17 } });
  assert.deepEqual(started, [scheduler, 'bitnode-progress.js']);
  assert.ok(free >= 17);
});

test('missing or failed scheduler and missing scanner each leave the full budget available', async () => {
  const noScheduler = { ...services, ...preview };
  delete noScheduler[scheduler];
  for (const options of [{ files: noScheduler }, { fail: true }, { files: services }]) {
    const { lines, started } = await launch(options);
    assert.ok(started.includes('purchase-servers.js'));
    assert.ok(lines.every((line) => !line.includes('preview')));
  }
});
