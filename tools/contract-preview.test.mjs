import assert from 'node:assert/strict';
import test from 'node:test';
import { main as discover } from '../src/contract-preview.js';
import { main as check } from '../src/contract-preview-check.js';
import { main as compact } from '../src/contract-solvers.js';

const known = { type: 'Subarray with Maximum Sum', data: [42], numTriesRemaining: () => 3 };
const unknown = { ...known, type: 'Square Root', data: 12345678901234567890n };

function notifications() {
  const lines = [];
  const toasts = [];
  return { lines, toasts, tprint: (line) => lines.push(line), toast: (...args) => toasts.push(args) };
}

// Compare the two scripts with the regular read-only scan of the same hosts.
async function preview(t, files) {
  const network = {
    args: ['--preview'],
    scan: (host) => (host === 'home' ? Object.keys(files) : ['home']),
    ls(host) {
      if (files[host] instanceof Error) throw files[host];
      return Object.keys(files[host] ?? {});
    },
  };
  function read(file, host = 'home') {
    const contract = files[host][file];
    if (contract instanceof Error) throw contract;
    return contract;
  }
  const attempt = t.mock.fn();
  const expected = notifications();
  await compact({
    ...network,
    ...expected,
    codingcontract: { getContract: (file, host) => ({ ...read(file, host), submit: attempt }), attempt },
  });

  const actual = notifications();
  const spawn = t.mock.fn();
  await discover({
    ...network,
    ...actual,
    spawn,
    codingcontract: { getContractType: (file, host) => read(file, host).type, attempt },
  });
  if (spawn.mock.callCount()) {
    assert.equal(spawn.mock.callCount(), 1);
    const [script, options, ...args] = spawn.mock.calls[0].arguments;
    assert.equal(script, 'contract-preview-check.js');
    assert.deepEqual(options, { threads: 1, spawnDelay: 0 });
    assert.equal(args[0], '--preview');
    assert.equal(typeof args[1], 'string');
    await check({
      ...actual,
      args,
      codingcontract: {
        getData: (file, host) => read(file, host).data,
        getNumTriesRemaining: (file, host) => read(file, host).numTriesRemaining(),
        attempt,
      },
    });
  }
  assert.equal(attempt.mock.callCount(), 0);
  assert.equal(actual.toasts.length, 1);
  assert.deepEqual(actual.toasts, expected.toasts);
  assert.deepEqual(actual.lines, expected.lines);
  return { ...actual, launches: spawn.mock.callCount() };
}

test('empty and unsupported scans finish with a toast and no checker', async (t) => {
  const alias = { ...known, type: 'SubarrayWithMaximumSum' };
  for (const files of [{}, { home: { 'unknown.cct': unknown, 'alias.cct': alias } }]) {
    const result = await preview(t, files);
    assert.equal(result.launches, 0);
    assert.deepEqual(result.lines, []);
  }
});

test('a single checker reports all ready contracts across hosts without submitting', async (t) => {
  const result = await preview(t, {
    home: { 'first.cct': known, 'unsupported.cct': unknown },
    alpha: { 'first.cct': { ...known, data: [0] } },
  });
  assert.equal(result.launches, 1);
  assert.deepEqual(result.lines, ['INFO: 2 solvable contracts.']);
});

test('full and low-RAM previews count eligible prime ranges without submitting', async (t) => {
  const primes = { ...known, type: 'Total Number of Primes', data: [2_656_012, 3_613_683] };
  const result = await preview(t, {
    home: {
      'ready.cct': primes,
      'empty.cct': { ...primes, data: [0, 1] },
      'invalid.cct': { ...primes, data: [9, 2] },
      'expired.cct': { ...primes, numTriesRemaining: () => 0 },
      'alias.cct': { ...primes, type: 'TotalNumberOfPrimes' },
    },
  });
  assert.equal(result.launches, 1);
  assert.deepEqual(result.lines, ['INFO: 2 solvable contracts.']);
  assert.match(result.toasts[0][0], /5 found .*2 ready .*3 unresolved/);
});

test('both previews count only eligible Vigenère contracts and stay quiet when none are ready', async (t) => {
  const cipher = { type: 'Encryption II: Vigenère Cipher', data: ['DASHBOARD', 'LINUX'], numTriesRemaining: () => 10 };
  const skipped = {
    'alias.cct': { ...cipher, type: 'Encryption II: Vigenere Cipher' },
    'invalid.cct': { ...cipher, data: ['R', ''] },
    'expired.cct': { ...cipher, numTriesRemaining: () => 0 },
  };
  const none = await preview(t, { home: skipped });
  assert.deepEqual(none.lines, []);
  assert.match(none.toasts[0][0], /3 found \| 0 ready \| 3 unresolved/);

  const one = await preview(t, { home: skipped, syscore: { 'ready.cct': cipher } });
  assert.equal(one.launches, 1);
  assert.deepEqual(one.lines, ['INFO: 1 solvable contract.']);
  assert.match(one.toasts[0][0], /4 found \| 1 ready \| 3 unresolved/);
});

test('discovery errors survive the handoff without hiding a later candidate', async (t) => {
  const result = await preview(t, {
    home: { 'missing.cct': new Error('cannot read type') },
    alpha: new Error('cannot list files'),
    beta: { 'ready.cct': known },
  });
  assert.equal(result.toasts[0][1], 'warning');
  assert.deepEqual(result.lines, ['INFO: 1 solvable contract.']);
});

test('exhausted, disappearing and malformed candidates leave the terminal quiet', async (t) => {
  const gone = {
    ...known,
    get data() {
      throw new Error('contract disappeared');
    },
  };
  const result = await preview(t, {
    home: {
      'expired.cct': { ...known, numTriesRemaining: () => 0 },
      'gone.cct': gone,
      'invalid.cct': { ...known, data: null },
    },
  });
  assert.equal(result.launches, 1);
  assert.deepEqual(result.lines, []);
});
