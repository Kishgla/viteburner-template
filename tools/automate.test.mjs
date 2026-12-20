import assert from 'node:assert/strict';
import test from 'node:test';
import { main } from '../src/automate.js';

const scheduler = 'dynamic-hack-scheduler.js';
const services = {
  [scheduler]: 11.25,
  'hacknet-automator.js': 7.1,
  'purchase-servers.js': 8.5,
  'gang-manager.js': 26.2,
  'Stock-trader.js': 30.2,
  'bitnode-progress.js': 3.45,
  'darknet-agent.js': 7.75,
};
const preview = { 'contract-solvers.js': 17, 'contract-preview.js': 9, 'contract-preview-check.js': 8.6 };

async function launch({ ram = 32, running = false, fail = false, files = { ...services, ...preview } } = {}) {
  const launcher = { filename: 'automate.js', pid: 1, threads: 1 };
  const jobs = [launcher];
  if (running) jobs.push({ filename: scheduler, pid: 2, threads: 1, args: [20] });
  const lines = [];
  const started = [];
  const used = () => jobs.reduce((sum, job) => sum + (job === launcher ? 3.4 : files[job.filename]), 0);
  await main({
    pid: launcher.pid,
    ramOverride: () => 3.4,
    ps: () => jobs.slice(),
    fileExists: (file) => Object.hasOwn(files, file),
    getScriptRam: (file) => files[file],
    getServerMaxRam: () => ram,
    getServerUsedRam: used,
    format: { ram: (size) => size + 'GiB' },
    tprint: (line) => lines.push(line),
    exec(filename, host, threads, ...args) {
      assert.equal(host, 'home');
      assert.equal(threads, 1);
      assert.deepEqual(args, filename === scheduler ? ['--xp'] : []);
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
  assert.match(lines.at(-1), /3 started.*1 skipped for previews.*3 failed/);
});

test('a running scheduler gets the same reservation and can use exactly the RAM returned on exit', async () => {
  const { lines, started, free } = await launch({ running: true, ram: 27.35 });
  assert.deepEqual(started, ['hacknet-automator.js']);
  assert.equal(free, 9);
  assert.match(lines.at(-1), /1 already running/);
});

test('large home launches every default script in order', async () => {
  const { started, free } = await launch({ ram: 128 });
  assert.deepEqual(started, Object.keys(services));
  assert.ok(free >= 9);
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
