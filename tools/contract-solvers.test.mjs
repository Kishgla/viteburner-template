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
    args: [],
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
  for (const detail of [
    'alpha',
    'first.cct',
    unknown.type,
    unknown.description,
    String(unknown.data),
    'Tries remaining: 3',
  ]) {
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

const type = 'Subarray with Maximum Sum';
const graphType = 'Proper 2-Coloring of a Graph';

function known(data, reward = 'cash') {
  return { ...unknown, type, data, submit: () => reward };
}

function graph(data) {
  return { ...known(data, 'graph reward'), type: graphType, description: 'Color the vertices.' };
}

// Fixed responses keep these scanner tests independent of the player's work in progress.
function fixture(input) {
  const answers = { 7: 7, '-4,-2,-8': -2, '-5,3,4': 7, '-2,4,-1,2,-5': 5, 0: 0, 42: 42 };
  return answers[input.join(',')];
}

test('the registry accepts both subarray names and only the exact graph name', async () => {
  for (const name of [type, 'SubarrayWithMaximumSum']) {
    assert.equal(contracts.hasSolver(name), true);
    assert.equal(contracts.SOLVERS[name], contracts.subarrayWithMaximumSum);
  }
  assert.equal(contracts.hasSolver(graphType), true);
  assert.equal(contracts.SOLVERS[graphType], contracts.proper2ColoringOfAGraph);
  for (const name of ['constructor', 'toString', 'Proper2ColoringOfAGraph', 'Proper 2-Coloring of a graph']) {
    assert.equal(contracts.hasSolver(name), false);
    assert.equal(await contracts.solveContract(name, []), null);
  }
});

const disconnected = [
  6,
  [
    [0, 1],
    [1, 2],
    [3, 4],
  ],
];
const triangle = [
  3,
  [
    [0, 1],
    [1, 2],
    [2, 0],
  ],
];

function assertColoring([vertices, edges], colors) {
  assert.ok(Array.isArray(colors));
  assert.equal(colors.length, vertices);
  for (const color of colors) assert.ok(color === 0 || color === 1);
  for (const [u, v] of edges) assert.notEqual(colors[u], colors[v]);
}

test('graph answers color every vertex, including isolated and disconnected vertices', async () => {
  const square = [
    4,
    [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
    ],
  ];
  for (const data of [square, disconnected, [1, []]]) {
    assertColoring(data, await contracts.solveContract(graphType, data));
  }
});

test('a triangle or an odd cycle in a later component gives an empty answer', async () => {
  const laterCycle = [
    7,
    [
      [0, 1],
      [2, 3],
      [3, 4],
      [4, 5],
      [5, 6],
      [6, 2],
    ],
  ];
  for (const data of [triangle, laterCycle]) {
    assert.deepEqual(await contracts.solveContract(graphType, data), []);
  }
});

test('mismatched inputs fail without previewing or submitting an answer', async () => {
  assert.equal(await contracts.solveContract(type, disconnected), null);
  const bad = { ...unknown, type: graphType, data: [1, 2] };
  const mock = game({ home: { 'bad.cct': bad, 'later.cct': known([42]) } });
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [['home', 'bad.cct']]);
  assert.deepEqual(mock.attempts, []);
  assert.equal(mock.alerts.length, 1);
  assert.match(mock.output[0], /Graph solver failed/);
  assert.doesNotMatch(mock.output[0], /Candidate:/);
});

test('main submits graph arrays and counts each reward', async () => {
  const mock = game({ home: { 'color.cct': graph(disconnected), 'triangle.cct': graph(triangle) } });
  await contracts.main(mock.ns);
  assert.equal(mock.attempts.length, 2);
  assertColoring(disconnected, mock.attempts[0][2]);
  assert.deepEqual(mock.attempts[1], ['home', 'triangle.cct', []]);
  assert.match(mock.output.join('\n'), /color.cct.*graph reward.*triangle.cct.*graph reward.*Solved 2/s);
  assert.deepEqual(mock.alerts, []);
});

test('the player graph on n00dles submits [] alongside a zero subarray result in either order', async () => {
  const playerGraph = graph([
    10,
    [
      [2, 3],
      [2, 5],
      [1, 4],
      [1, 2],
      [3, 9],
      [7, 8],
      [0, 3],
      [6, 8],
      [3, 8],
      [0, 6],
      [3, 4],
      [8, 9],
      [2, 6],
      [4, 5],
      [5, 9],
      [7, 9],
      [4, 7],
    ],
  ]);
  for (const graphFirst of [true, false]) {
    const file = 'contract-oKhEde.cct';
    const files = graphFirst
      ? { [file]: playerGraph, 'sum.cct': known([0]) }
      : { 'sum.cct': known([0]), [file]: playerGraph };
    const mock = game({ n00dles: files });
    mock.ns.scan = (host) => (host === 'home' ? ['n00dles'] : []);
    await contracts.main(mock.ns);
    const expected = [
      ['n00dles', file, []],
      ['n00dles', 'sum.cct', 0],
    ];
    assert.deepEqual(mock.attempts, graphFirst ? expected : expected.reverse());
    assert.deepEqual(mock.alerts, []);
  }
});

test('each type must pass its own checks even after another type succeeds', async () => {
  for (const graphFirst of [true, false]) {
    const sum = known([42]);
    const color = graph(triangle);
    const mock = game({
      home: { 'first.cct': graphFirst ? color : sum, 'second.cct': graphFirst ? sum : color, 'later.cct': sum },
    });
    await contracts.scanContracts(mock.ns, graphFirst ? () => 0 : fixture, graphFirst ? undefined : () => []);
    assert.deepEqual(mock.attempts, [['home', 'first.cct', graphFirst ? [] : 42]]);
    assert.equal(mock.reads.length, 2);
    assert.equal(mock.alerts.length, 1);
    assert.match(mock.alerts[0], /check failed/i);
  }
});

test('a solver that colors every graph fails the impossible graph check', async () => {
  const mock = game({ home: { 'bad.cct': graph(disconnected) } });
  await contracts.scanContracts(mock.ns, fixture, (data) => {
    const answer = contracts.proper2ColoringOfAGraph(data);
    return answer.length ? answer : [0, 1, 0];
  });
  assert.deepEqual(mock.attempts, []);
  assert.match(mock.alerts[0], /check failed/i);
});

test('invalid contract inputs and try counts stop before submission', async () => {
  for (const bad of [
    ...[null, [0, []], [1.5, []], [1, [], 2], [2, [[0]]], [2, [[0, 2]]], [2, [[-1, 0]]], [2, [[0, 0.5]]]].map(graph),
    known([]),
    known([1, '2']),
    ...[0, -1, 0.5, '1', NaN].map((tries) => ({ ...graph(triangle), numTriesRemaining: () => tries })),
  ]) {
    const mock = game({ home: { 'bad.cct': bad, 'later.cct': known([42]) } });
    await contracts.main(mock.ns);
    assert.deepEqual(mock.attempts, []);
    assert.equal(mock.reads.length, 1);
    assert.equal(mock.alerts.length, 1);
  }
});

test('malformed colorings stop before submission even when solver checks pass', async () => {
  const input = [4, [[0, 1]]];
  const sparse = [0, 1, 0];
  sparse.length = 4;
  for (const bad of [null, '[]', [0, 1], [0, 1, 2, 0], [1, 1, 0, 0], sparse]) {
    const mock = game({ home: { 'bad.cct': graph(input), 'later.cct': known([0]) } });
    await contracts.scanContracts(mock.ns, fixture, (data) =>
      data === input ? bad : contracts.proper2ColoringOfAGraph(data),
    );
    assert.deepEqual(mock.attempts, []);
    assert.equal(mock.reads.length, 1);
    assert.equal(mock.alerts.length, 1);
    assert.match(mock.alerts[0], /invalid/i);
  }
});

test('unknown arguments cannot accidentally spend a try', async () => {
  const mock = game({ home: { 'sum.cct': known([42]) } });
  mock.ns.args = ['--preveiw'];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, []);
  assert.match(mock.output[0], /usage.*--preview/i);
});

test('--preview stops at the first answer without spending a try for either type', async () => {
  for (const contract of [graph(disconnected), graph(triangle), known([0])]) {
    let tries = 4;
    const first = {
      ...contract,
      numTriesRemaining: () => tries,
      submit: () => --tries,
    };
    const mock = game({ alpha: { 'color.cct': first, 'later.cct': known([42]) } });
    mock.ns.args = ['--preview'];
    await contracts.main(mock.ns);
    assert.deepEqual(mock.reads, [['alpha', 'color.cct']]);
    assert.deepEqual(mock.attempts, []);
    assert.equal(tries, 4);
    assert.deepEqual(mock.alerts, []);
    const report = mock.output.join('\n');
    assert.match(report, /manual submission/i);
    for (const detail of [
      'alpha',
      'color.cct',
      first.type,
      first.description,
      JSON.stringify(first.data),
      'Tries remaining: 4',
    ]) {
      assert.ok(report.includes(detail), report);
    }
    const candidate = report.match(/^Candidate: (.+)$/m);
    assert.ok(candidate, report);
    const answer = JSON.parse(candidate[1]);
    if (first.type === type) assert.equal(answer, 0);
    else if (first.data === triangle) assert.deepEqual(answer, []);
    else assertColoring(first.data, answer);
  }
});

test('two tested answers earn rewards before stopping at an unknown type, even on one host', async () => {
  const mock = game({
    home: { 'one.cct': known([0], 'reward one') },
    alpha: { 'two.cct': known([42], 'reward two'), 'help.cct': unknown, 'skip.cct': known([42]) },
  });
  await contracts.scanContracts(mock.ns, fixture);
  assert.deepEqual(mock.attempts, [
    ['home', 'one.cct', 0],
    ['alpha', 'two.cct', 42],
  ]);
  assert.match(mock.output.join('\n'), /reward one.*reward two.*help\.cct.*Square Root/s);
  assert.equal(mock.reads.length, 3);
  assert.deepEqual(mock.alerts, []);
});

test('the legacy registry alias is not accepted as a game type for automatic submission', async () => {
  const mock = game({ home: { 'alias.cct': { ...known([42]), type: 'SubarrayWithMaximumSum' } } });
  await contracts.scanContracts(mock.ns, fixture);
  assert.deepEqual(mock.attempts, []);
  assert.match(mock.output[0], /no tested solver/i);
});

test('a bad check, solver exception, invalid result or exhausted contract stops before submission', async () => {
  for (const [solver, tries, expected] of [
    [() => 0, 3, /check failed/i],
    [
      () => {
        throw new Error('solver crashed');
      },
      3,
      /solver crashed/,
    ],
    [(input) => (input[0] === 42 ? Infinity : fixture(input)), 3, /invalid/i],
    [(input) => (input[0] === 42 ? null : fixture(input)), 3, /invalid/i],
    [fixture, 0, /no tries/i],
  ]) {
    const bad = { ...known([42]), numTriesRemaining: () => tries };
    const mock = game({ home: { 'bad.cct': bad, 'later.cct': known([0]) } });
    await contracts.scanContracts(mock.ns, solver);
    assert.deepEqual(mock.attempts, []);
    assert.equal(mock.reads.length, 1);
    assert.equal(mock.alerts.length, 1);
    assert.match(mock.output[0], expected);
    assert.match(mock.output[0], /Input: \[42\]/);
  }
});

test('a rejected answer is never retried and the report shows remaining tries', async () => {
  let tries = 2;
  const rejected = {
    ...known([42]),
    numTriesRemaining: () => tries,
    submit: () => {
      tries--;
      return '';
    },
  };
  const mock = game({ home: { 'bad.cct': rejected, 'next.cct': known([0]) } });
  await contracts.scanContracts(mock.ns, fixture);
  assert.deepEqual(mock.attempts, [['home', 'bad.cct', 42]]);
  assert.equal(mock.reads.length, 1);
  assert.equal(mock.alerts.length, 1);
  assert.match(mock.output[0], /rejected.*Tries remaining: 1/s);
});

test('an attempt that throws or consumes the last try stops the scan and retains the prompt', async () => {
  for (const throws of [true, false]) {
    let consumed = false;
    const last = {
      ...graph(triangle),
      numTriesRemaining() {
        if (consumed) throw new Error('gone');
        return 1;
      },
      submit() {
        consumed = true;
        if (throws) throw new Error('cannot submit');
        return '';
      },
    };
    const mock = game({ home: { 'last.cct': last }, beta: { 'skip.cct': known([0]) } });
    await contracts.scanContracts(mock.ns, fixture);
    assert.deepEqual(mock.attempts, [['home', 'last.cct', []]]);
    assert.deepEqual(mock.lists, ['home']);
    assert.equal(mock.alerts.length, 1);
    assert.match(mock.output[0], throws ? /cannot submit/ : /Answer \[\] rejected.*unavailable after submission/s);
    assert.ok(mock.output[0].includes(last.description));
  }
});

test('all eligible contracts solved ends with a count and no alerts', async () => {
  const mock = game({ beta: { 'final.cct': known([42]) } });
  await contracts.scanContracts(mock.ns, fixture);
  assert.deepEqual(mock.attempts, [['beta', 'final.cct', 42]]);
  assert.match(mock.output.at(-1), /Scan complete. Solved 1/);
  assert.deepEqual(mock.alerts, []);
});
