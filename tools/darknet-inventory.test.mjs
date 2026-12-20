import assert from 'node:assert/strict';
import test from 'node:test';
import { main } from '../src/darknet-agent.js';

const script = 'darknet-agent.js';
const program = 'DarkscapeNavigator.exe';
const inventory = 'darknet/inventory.json';
const folder = 'darknet/files/';
const path = (name) => name.replace(/^\//, '');

function fixture(t, capacity = 50) {
  const home = new Map([[program, '']]);
  const queue = [];
  const port = {
    isEmpty: () => !queue.length,
    isFull: () => queue.length >= capacity,
    tryWrite(id, value) {
      if (port.isFull()) return false;
      queue.push(structuredClone(value));
      return true;
    },
    peek: () => structuredClone(queue[0] ?? 'NULL PORT DATA'),
    read: () => queue.shift() ?? 'NULL PORT DATA',
  };
  const processes = {
    home: [{ filename: script, args: [], pid: 1 }],
    darkweb: [{ filename: script, args: [999], pid: 2 }],
  };
  const scp = t.mock.fn(() => true);
  const exec = t.mock.fn((filename, host, options, ...args) => {
    processes[host] = [{ filename, args, pid: 2 }];
    return 2;
  });
  function instance(host, disk, pid) {
    return {
      pid,
      port,
      scp,
      exec,
      getScriptName: () => script,
      getHostname: () => host,
      ps: (target = host) => processes[target] ?? [],
      dnet: {
        probe: () => (host === 'home' ? ['darkweb'] : []),
        openCache: t.mock.fn((name) => {
          if (!disk.delete(name)) throw new Error('Missing cache');
          return { success: true, message: 'Found a data file.', dataFilePaths: ['clue.data.txt'], karmaLoss: -3 };
        }),
      },
      toast: t.mock.fn(),
      ls: (_, substring = '') => [...disk.keys()].filter((name) => ('/' + name).includes(substring)),
      fileExists: (name) => disk.has(path(name)),
      read: (name) => disk.get(path(name)) ?? '',
      write: (name, value) => disk.set(path(name), value),
      getFileMetadata: (name) => (disk.has(path(name)) ? { btime: 1, mtime: 1, atime: 1 } : null),
      print() {},
      tprint: t.mock.fn(),
      disableLog() {},
    };
  }
  async function run(ns, ticks = 1, onTick = () => {}) {
    const stop = new Error('end simulation');
    ns.sleep = async () => {
      onTick();
      if (--ticks === 0) throw stop;
    };
    await assert.rejects(main(ns), (error) => error === stop);
  }
  const manager = instance('home', home, 1);
  const worker = (host, disk) => instance(host, disk, host === 'darkweb' ? 2 : 3);
  function entries() {
    const data = JSON.parse(home.get(inventory));
    assert.equal(data.format, 'darknet-inventory-v1');
    return data.entries;
  }
  return { home, manager, worker, run, queue, entries, processes };
}

test('home exits before probing when only a similarly named file exists', async (t) => {
  const { home, manager } = fixture(t);
  home.delete(program);
  home.set(program + '.txt', '');
  manager.dnet.probe = t.mock.fn(() => {
    throw new Error('dnet.probe requires DarkscapeNavigator.exe');
  });
  await main(manager);
  assert.equal(manager.dnet.probe.mock.callCount(), 0);
  assert.equal(manager.tprint.mock.callCount(), 1);
  assert.match(manager.tprint.mock.calls[0].arguments[0], /DarkscapeNavigator\.exe.*TOR/);
});

test('home stays active after launching darkweb and a second manager exits without relaunching it', async (t) => {
  const { manager, run, processes } = fixture(t);
  processes.darkweb = [];
  await run(manager, 3);
  manager.ls = () => assert.fail('duplicate manager checked for a program');
  await main({ ...manager, pid: 9, sleep: () => assert.fail('duplicate manager stayed active') });
  assert.equal(manager.scp.mock.callCount(), 1);
  assert.deepEqual(manager.scp.mock.calls[0].arguments.slice(0, 2), [script, 'darkweb']);
  assert.equal(manager.exec.mock.callCount(), 1);
  assert.deepEqual(manager.exec.mock.calls[0].arguments.slice(0, 2), [script, 'darkweb']);
});

test('home numbers conflicts, reuses exact copies and preserves each source across restarts', async (t) => {
  const { home, manager, worker, run, queue, entries } = fixture(t);
  const sources = [
    ['darkweb', 'alpha'],
    ['beta', 'ALPHA'],
    ['gamma', 'alpha'],
  ];
  for (const [host, text] of sources) {
    const disk = new Map([['notes.txt', text]]);
    await run(worker(host, disk), 2);
    assert.equal(disk.get('notes.txt'), text);
  }
  assert.equal(queue.length, sources.length);
  const replay = structuredClone(queue);
  await run(manager);
  assert.equal(queue.length, 0);
  queue.push(...replay);
  await run(manager);
  assert.equal(entries().length, sources.length);
  for (const [host, text] of sources) {
    const record = entries().find((entry) => entry.host === host && entry.name === 'notes.txt');
    assert.equal(home.get(path(record.path)), text);
  }
  assert.equal(home.get(folder + 'notes.txt'), 'alpha');
  assert.equal(home.get(folder + 'notes-1.txt'), 'ALPHA');
  assert.equal(home.has(folder + 'notes-2.txt'), false);
  for (const call of manager.scp.mock.calls) assert.equal(call.arguments[0], script);
});

test('home checks suffixes beyond gaps and treats existing empty files as occupied', async (t) => {
  const { home, manager, worker, run, entries } = fixture(t);
  home.set(folder + 'notes.txt', '');
  home.set(folder + 'notes-3.txt', 'saved');
  await run(worker('darkweb', new Map([['notes.txt', 'saved']])));
  await run(manager);
  assert.equal(path(entries()[0].path), folder + 'notes-3.txt');
  assert.equal(home.get(folder + 'notes.txt'), '');
  assert.equal(home.has(folder + 'notes-1.txt'), false);
});

test('home archives readable text and records cache rewards without copying caches', async (t) => {
  const { home, manager, worker, run, entries } = fixture(t);
  const rows = [
    ['guide.lit', '<p>Note</p>', 'guide.lit.txt'],
    ['letter.msg', 'message', 'letter.msg.txt'],
    ['broken.json', '{"test":', 'broken.json'],
    ['prize.cache', '', null],
    ['huge.txt', 'x'.repeat(65537), null],
  ];
  await run(worker('darkweb', new Map(rows)));
  await run(manager);
  assert.equal(entries().length, rows.length);
  const cache = entries().find((entry) => entry.name === 'prize.cache');
  assert.equal(cache.status, 'opened');
  assert.deepEqual(cache.receipt.dataFilePaths, ['clue.data.txt']);
  assert.equal(cache.receipt.karmaLoss, -3);
  assert.equal(manager.toast.mock.callCount(), 0);
  for (const [name, text, filename] of rows) {
    const record = entries().find((entry) => entry.name === name);
    if (filename) {
      assert.equal(path(record.path), folder + filename);
      assert.equal(home.get(folder + filename), text);
    } else {
      assert.equal(record.path, null);
      assert.equal(home.has(folder + name), false);
    }
  }
});

test('a consumed cache reaches home after port pressure and restarts without repeated notifications', async (t) => {
  const { home, manager, worker, run, queue, processes, entries } = fixture(t, 1);
  const disk = new Map([['loot.cache', '']]);
  const remote = worker('darkweb', disk);
  queue.push('busy');
  await run(remote);
  assert.equal(disk.has('loot.cache'), false);
  assert.equal(remote.toast.mock.callCount(), 1);
  assert.equal(remote.tprint.mock.callCount(), 1);
  assert.equal(queue.shift(), 'busy');
  processes.home = [];
  await run(remote);
  assert.equal(queue.length, 0);
  processes.home = [{ filename: script, args: [], pid: 1 }];
  await run(remote);
  assert.equal(queue.length, 1);
  await run(manager);
  await run(remote);
  await run(manager);
  assert.equal(remote.dnet.openCache.mock.callCount(), 1);
  assert.equal(remote.toast.mock.callCount(), 1);
  assert.equal(remote.tprint.mock.callCount(), 1);
  assert.ok(manager.tprint.mock.calls.every((call) => !call.arguments.join(' ').includes('loot.cache')));
  assert.equal(entries().length, 1);
  const saved = JSON.parse(disk.get('darknet-map.txt')).darkweb.files['loot.cache'];
  assert.deepEqual(entries()[0].receipt, saved.receipt);
  assert.equal(home.has(folder + 'loot.cache'), false);
});

test('a full port delays delivery without dropping the first file or repeating it', async (t) => {
  const { manager, worker, run, queue, entries } = fixture(t, 1);
  const disk = new Map([
    ['first.txt', 'one'],
    ['second.txt', 'two'],
  ]);
  const delivered = [];
  await run(worker('darkweb', disk), 3, () => delivered.push(...queue.splice(0)));
  assert.equal(delivered.length, 2);
  for (const message of delivered) {
    queue.push(message);
    await run(manager);
  }
  assert.deepEqual(
    entries()
      .map((entry) => entry.name)
      .sort(),
    ['first.txt', 'second.txt'],
  );
});

test('workers replay locally indexed files once when home starts or changes owners', async (t) => {
  const { worker, run, queue, processes } = fixture(t);
  processes.home = [];
  const counts = [];
  await run(worker('darkweb', new Map([['notes.txt', 'saved']])), 5, () => {
    counts.push(queue.splice(0).length);
    if (counts.length === 1 || counts.length === 3) {
      processes.home = [{ filename: script, args: [], pid: counts.length }];
    }
  });
  assert.deepEqual(counts, [0, 1, 0, 1, 0]);
});

test('an edit after a root match gets its own copy and the original stays intact', async (t) => {
  const { home, manager, worker, run, entries } = fixture(t);
  home.set('notes.txt', 'alpha');
  const disk = new Map([['nested/notes.txt', 'alpha']]);
  const remote = worker('darkweb', disk);
  let mtime = 1;
  remote.getFileMetadata = () => ({ btime: 1, mtime });
  await run(remote, 2, () => {
    disk.set('nested/notes.txt', 'alpha\n');
    mtime++;
  });
  await run(manager);
  assert.deepEqual(
    entries().map((entry) => path(entry.path)),
    ['notes.txt', folder + 'notes-1.txt'],
  );
  assert.equal(home.get('notes.txt'), 'alpha');
  assert.equal(home.has(folder + 'notes.txt'), false);
  assert.equal(home.get(folder + 'notes-1.txt'), 'alpha\n');
});

test('a failed index write is retried without making an extra archive copy', async (t) => {
  const { home, manager, worker, run, queue, entries } = fixture(t);
  await run(worker('darkweb', new Map([['notes.txt', 'alpha']])));
  const write = manager.write;
  manager.write = (name, value) => {
    if (path(name) === inventory) throw new Error('write unavailable');
    write(name, value);
  };
  await run(manager);
  assert.equal(home.get(folder + 'notes.txt'), 'alpha');
  assert.equal(queue.length, 1);
  manager.write = write;
  await run(manager);
  assert.equal(queue.length, 0);
  assert.equal(entries().length, 1);
  assert.equal(home.has(folder + 'notes-1.txt'), false);
});

test('home leaves unrelated port data and a damaged inventory untouched', async (t) => {
  const { home, manager, worker, run, queue, entries } = fixture(t);
  queue.push('other script');
  await run(worker('darkweb', new Map([['notes.txt', 'alpha']])));
  await run(manager);
  assert.equal(queue.length, 2);
  assert.equal(queue.shift(), 'other script');
  assert.deepEqual([...home.keys()], [program]);
  for (const data of ['{broken', '{"format":"darknet-inventory-v1","entries":[null]}']) {
    home.set(inventory, data);
    await run(manager);
    assert.equal(queue.length, 1);
    assert.equal(home.get(inventory), data);
    assert.deepEqual([...home.keys()], [program, inventory]);
  }
  home.delete(inventory);
  await run(manager);
  assert.equal(entries().length, 1);
});
