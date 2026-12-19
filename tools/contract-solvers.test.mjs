import assert from 'node:assert/strict';
import test from 'node:test';
import * as contracts from '../src/contract-solvers.js';

const network = { home: ['alpha', 'beta'], alpha: ['home', 'beta'], beta: ['alpha'] };
const unknown = {
  type: 'Square Root',
  description: 'First line\nSecond line',
  data: 123456789012345678901234567890n,
  numTriesRemaining: () => 3,
};

function game(files = {}) {
  const scans = [];
  const lists = [];
  const reads = [];
  const attempts = [];
  const output = [];
  const alerts = [];
  const ns = {
    scan(host) {
      scans.push(host);
      return network[host];
    },
    ls(host) {
      lists.push(host);
      return Object.keys(files[host] ?? {});
    },
    codingcontract: {
      getContract(file, host) {
        reads.push([host, file]);
        const contract = files[host][file];
        if (contract instanceof Error) throw contract;
        return {
          ...contract,
          submit(answer) {
            attempts.push([host, file, answer]);
            return contract.submit(answer);
          },
        };
      },
    },
    tprint: (message) => output.push(message),
    alert: (message) => alerts.push(message),
  };
  return { ns, scans, lists, reads, attempts, output, alerts };
}

test('main reports the first remote contract in full without spending a try', async () => {
  const mock = game({
    home: { 'ignore.cct.bak': unknown },
    alpha: { 'first.cct': unknown, 'later.cct': unknown },
    beta: { 'other.cct': unknown },
  });
  assert.equal(typeof contracts.main, 'function');
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [['alpha', 'first.cct']]);
  assert.deepEqual(mock.attempts, []);
  assert.deepEqual(mock.alerts, []);
  const report = mock.output.join('\n');
  assert.match(report, /no tested solver/i);
  for (const detail of ['alpha', 'first.cct', unknown.type, unknown.description, String(unknown.data), 'Tries remaining: 3']) {
    assert.ok(report.includes(detail), report);
  }
});

test('empty scan visits each host once even with cycles', async () => {
  const mock = game();
  await contracts.main(mock.ns);
  assert.deepEqual(mock.lists, ['home', 'alpha', 'beta']);
  assert.deepEqual(mock.scans, mock.lists);
  assert.match(mock.output.join('\n'), /scan complete/i);
  assert.deepEqual(mock.alerts, []);
});

test('a failed read reports its location and stops immediately', async () => {
  const mock = game({ home: { 'bad.cct': new Error('gone'), 'later.cct': unknown } });
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [['home', 'bad.cct']]);
  assert.deepEqual(mock.attempts, []);
  assert.match(mock.output.join('\n'), /home.*bad\.cct.*gone/s);
  assert.equal(mock.alerts.length, 1);
});
