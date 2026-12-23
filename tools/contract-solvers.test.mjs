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
  const toasts = [];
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
    toast: (message, variant, duration) => toasts.push({ message, variant, duration }),
    alert: (message) => alerts.push(message),
  };
  return { ns, scans, lists, reads, attempts, output, toasts, alerts };
}

test('detailed preview reports every unsupported contract in full without spending a try', async () => {
  const mock = game({
    home: { 'ignore.cct.bak': unknown },
    alpha: { 'first.cct': unknown, 'later.cct': unknown },
    beta: { 'other.cct': unknown },
  });
  assert.equal(typeof contracts.main, 'function');
  mock.ns.args = ['--preview', '--details'];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [
    ['alpha', 'first.cct'],
    ['alpha', 'later.cct'],
    ['beta', 'other.cct'],
  ]);
  assert.deepEqual(mock.attempts, []);
  assert.deepEqual(mock.alerts, []);
  const report = mock.output.join('\n');
  assert.match(report, /Previewed 0\. Unresolved 3\./);
  assert.equal(report.match(/no tested solver/gi).length, 3);
  for (const [host, file] of mock.reads) assert.ok(report.includes(`${host} / ${file}`));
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
  assert.match(mock.output.join('\n'), /Scan complete. Solved 0. Unresolved 0/);
  assert.deepEqual(mock.alerts, []);
});

test('a failed read reports its location without blocking the next file', async () => {
  const mock = game({ home: { 'bad.cct': new Error('gone'), 'later.cct': known([42]) } });
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [
    ['home', 'bad.cct'],
    ['home', 'later.cct'],
  ]);
  assert.deepEqual(mock.attempts, [['home', 'later.cct', 42]]);
  assert.match(mock.output.at(-1), /Solved 1.*Unresolved 1.*home.*bad\.cct.*gone/s);
  assert.deepEqual(mock.alerts, []);
});

test('listing and discovery failures leave other hosts and local files accessible', async () => {
  const mock = game({ alpha: { 'local.cct': known([42]) }, beta: { 'remote.cct': known([0]) } });
  const { scan, ls } = mock.ns;
  mock.ns.ls = (host) => {
    if (host === 'home') throw new Error('listing failed');
    return ls(host);
  };
  mock.ns.scan = (host) => {
    if (host === 'alpha') throw new Error('scan failed');
    return scan(host);
  };
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, [
    ['alpha', 'local.cct', 42],
    ['beta', 'remote.cct', 0],
  ]);
  assert.match(
    mock.output.at(-1),
    /Scan incomplete.*Solved 2.*Unresolved 0.*Host errors \(2\).*home.*listing failed.*alpha.*scan failed/s,
  );
  assert.deepEqual(mock.alerts, []);
});

test('duplicate listings and network cycles never repeat a host and filename pair', async () => {
  const mock = game({ home: { 'a.cct': known([0]) }, beta: { 'a.cct': known([42]) } });
  const { ls } = mock.ns;
  mock.ns.ls = (host) => ls(host).flatMap((file) => [file, file]);
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [
    ['home', 'a.cct'],
    ['beta', 'a.cct'],
  ]);
  assert.deepEqual(mock.attempts, [
    ['home', 'a.cct', 0],
    ['beta', 'a.cct', 42],
  ]);
});

test('a failed try count identifies the file and allows later submissions', async () => {
  const bad = {
    ...known([0]),
    numTriesRemaining() {
      throw new Error('tries missing');
    },
  };
  const mock = game({ home: { 'bad.cct': bad, 'later.cct': known([42]) } });
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, [['home', 'later.cct', 42]]);
  assert.match(mock.output.at(-1), /bad\.cct.*tries missing.*Tries remaining: unavailable/s);
});

test('a broken description cannot hide another contract beyond the first hop', async () => {
  const broken = {
    ...unknown,
    data: {
      toJSON() {
        throw new Error('cannot format');
      },
    },
  };
  const mock = game({ home: { 'broken.cct': broken }, beta: { 'deep.cct': known([42]) } });
  const links = { home: ['alpha'], alpha: ['home', 'beta'], beta: ['alpha'] };
  mock.ns.scan = (host) => links[host];
  mock.ns.args = ['--preview', '--details'];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, []);
  assert.match(mock.output[0], /deep\.cct.*Candidate: 42/s);
  assert.match(mock.output.at(-1), /Unresolved 1.*broken\.cct.*No tested solver.*cannot format/s);
});

const type = 'Subarray with Maximum Sum';
const graphType = 'Proper 2-Coloring of a Graph';
const pathType = 'Minimum Path Sum in a Triangle';
const waysType = 'Total Ways to Sum II';
const primesType = 'Total Number of Primes';
const primeRange = [2_656_012, 3_613_683];
const vigenereType = 'Encryption II: Vigenère Cipher';
const syscoreInput = ['MACRODEBUGPOPUPFRAMEENTER', 'BOOKMARK'];
const syscoreCiphertext = 'NOQBADVLVUDYBUGPSOAOQNKOS';
const syscoreFile = 'contract-e7uk9H.cct';
const playerWays = [12, [3, 4, 5]];
const sigmaWays = [198, [3, 4, 5, 6, 10, 11, 14, 15, 16, 17, 18]];
const playerPath = [[6], [4, 6], [6, 2, 3], [4, 9, 4, 5]];

function known(data, reward = 'cash') {
  return { ...unknown, type, data, submit: () => reward };
}

function graph(data) {
  return { ...known(data, 'graph reward'), type: graphType, description: 'Color the vertices.' };
}

function pathContract(data) {
  return { ...known(data, 'path reward'), type: pathType, description: 'Find the minimum path sum.' };
}

function waysContract(data) {
  return { ...known(data, 'ways reward'), type: waysType, description: 'Count the sums.' };
}

function primesContract(data) {
  return {
    ...known(data, 'prime reward'),
    type: primesType,
    description: 'Count primes.',
    numTriesRemaining: () => 10,
  };
}

function vigenereContract(data) {
  return {
    ...known(data, 'cipher reward'),
    type: vigenereType,
    description: 'Return the ciphertext as uppercase string.',
    numTriesRemaining: () => 10,
  };
}

test('compact preview summarizes all 88 contracts in a toast and prints only the solvable count', async () => {
  const files = Object.fromEntries(Array.from({ length: 87 }, (_, i) => [`unknown-${i}.cct`, unknown]));
  const mock = game({ home: files, beta: { 'ready.cct': known([42]) } });
  mock.ns.args = ['--preview'];
  await contracts.main(mock.ns);
  assert.equal(mock.reads.length, 88);
  assert.deepEqual(mock.attempts, []);
  assert.deepEqual(mock.output, ['INFO: 1 solvable contract.']);
  assert.deepEqual(mock.toasts, [
    {
      message: 'Contract preview | 88 found | 1 ready | 87 unresolved | 0 host errors',
      variant: 'info',
      duration: 6000,
    },
  ]);
});

test('compact preview counts multiple prepared answers even when a host fails', async () => {
  const mock = game({ home: { 'first.cct': known([0]), 'second.cct': known([42]) } });
  mock.ns.args = ['--preview'];
  mock.ns.scan = () => {
    throw new Error('unreachable');
  };
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, []);
  assert.deepEqual(mock.output, ['INFO: 2 solvable contracts.']);
  assert.equal(mock.toasts.length, 1);
  assert.equal(mock.toasts[0].variant, 'warning');
  assert.match(mock.toasts[0].message, /2 found.*2 ready.*0 unresolved.*1 host error/);
});

test('compact preview stays silent in the terminal for unsupported, invalid, exhausted or unreadable contracts', async () => {
  const exhausted = { ...known([42]), numTriesRemaining: () => 0 };
  for (const contract of [unknown, known(null), exhausted, new Error('gone')]) {
    const mock = game({ home: { 'unresolved.cct': contract } });
    mock.ns.args = ['--preview'];
    await contracts.main(mock.ns);
    assert.deepEqual(mock.attempts, []);
    assert.deepEqual(mock.output, []);
    assert.equal(mock.toasts.length, 1);
    assert.match(mock.toasts[0].message, /1 found.*0 ready.*1 unresolved.*0 host errors/);
  }
});

test('compact preview sends only a toast on empty scans, including incomplete ones', async () => {
  for (const incomplete of [false, true]) {
    const mock = game();
    mock.ns.args = ['--preview'];
    if (incomplete)
      mock.ns.scan = () => {
        throw new Error('unreachable');
      };
    await contracts.main(mock.ns);
    assert.deepEqual(mock.attempts, []);
    assert.deepEqual(mock.output, []);
    assert.equal(mock.toasts.length, 1);
    assert.equal(mock.toasts[0].variant, incomplete ? 'warning' : 'info');
    assert.match(mock.toasts[0].message, /0 found.*0 ready.*0 unresolved/);
    assert.ok(mock.toasts[0].message.includes(incomplete ? '1 host error' : '0 host errors'));
  }
});

test('detailed preview can inspect just the reported example without submitting', async () => {
  const mock = game({ home: { 'other.cct': known([42]) }, alpha: { 'example.cct': unknown } });
  mock.ns.args = ['--preview', '--details', 'alpha', 'example.cct'];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [['alpha', 'example.cct']]);
  assert.deepEqual(mock.attempts, []);
  assert.deepEqual(mock.toasts, []);
  const report = mock.output.join('\n');
  for (const detail of ['alpha / example.cct', unknown.description, String(unknown.data), 'Tries remaining: 3']) {
    assert.ok(report.includes(detail));
  }
});

test('normal scan prints every reward and a final count for all 88 eligible contracts', async () => {
  const files = Object.fromEntries(Array.from({ length: 88 }, (_, i) => [`sum-${i}.cct`, known([42], 'cash\nreward')]));
  const mock = game({ home: files });
  await contracts.main(mock.ns);
  assert.equal(mock.attempts.length, 88);
  assert.equal(mock.output.length, 89);
  for (const [index, file] of Object.keys(files).entries()) {
    assert.equal(mock.output[index], `Solved home / ${file} (${type}). Reward: cash reward`);
  }
  assert.equal(mock.output.at(-1), 'Scan complete. Solved 88. Unresolved 0.');
});

test('normal scan groups 88 unresolved contracts by exact type with just one example apiece', async () => {
  const files = Object.fromEntries(Array.from({ length: 86 }, (_, i) => [`square-${i}.cct`, unknown]));
  const other = { ...unknown, type: 'Total Ways to Sum', data: 8 };
  const mock = game({
    home: { ...files, 'sum.cct': other },
    alpha: { 'extra.cct': other },
    beta: { 'ok.cct': waysContract(playerWays) },
  });
  await contracts.main(mock.ns);
  assert.equal(mock.reads.length, 89);
  assert.deepEqual(mock.attempts, [['beta', 'ok.cct', 3]]);
  const report = mock.output.at(-1);
  assert.match(report, /Solved 1\. Unresolved 88/);
  assert.match(report, /86 × Square Root.*home \/ square-0\.cct/);
  assert.match(report, /2 × Total Ways to Sum.*home \/ sum\.cct/);
  assert.equal(report.match(/\.cct/g).length, 2);
  assert.doesNotMatch(report, /Input:|First line|123456789|extra\.cct/);
  assert.deepEqual(mock.toasts, []);
});

test('main submits 16 once for the player triangle on hong-fang-tea', async () => {
  const file = 'contract-n7AoFe.cct';
  const host = 'hong-fang-tea';
  const contract = { ...pathContract(playerPath), numTriesRemaining: () => 10 };
  const mock = game({ [host]: { [file]: contract } });
  mock.ns.scan = (name) => (name === 'home' ? [host] : []);
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, [[host, file, 16]]);
  assert.deepEqual(mock.alerts, []);
  assert.match(mock.output.join('\n'), /path reward.*Solved 1/s);
});

test('detailed preview shows the player triangle and candidate without spending any of the 10 tries', async () => {
  let tries = 10;
  const contract = { ...pathContract(playerPath), numTriesRemaining: () => tries, submit: () => --tries };
  const mock = game({ 'hong-fang-tea': { 'contract-n7AoFe.cct': contract, 'later.cct': known([42]) } });
  mock.ns.scan = () => ['hong-fang-tea'];
  mock.ns.args = ['--preview', '--details'];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [
    ['hong-fang-tea', 'contract-n7AoFe.cct'],
    ['hong-fang-tea', 'later.cct'],
  ]);
  assert.deepEqual(mock.attempts, []);
  assert.deepEqual(mock.alerts, []);
  assert.equal(tries, 10);
  const report = mock.output.join('\n');
  for (const detail of [
    'hong-fang-tea / contract-n7AoFe.cct',
    pathType,
    contract.description,
    JSON.stringify(playerPath),
    'Tries remaining: 10',
  ]) {
    assert.ok(report.includes(detail), report);
  }
  assert.match(report, /^Candidate: 16$/m);
});

// Fixed responses keep these scanner tests independent of the player's work in progress.
function fixture(input) {
  const answers = { 7: 7, '-4,-2,-8': -2, '-5,3,4': 7, '-2,4,-1,2,-5': 5, 0: 0, 42: 42 };
  return answers[input.join(',')];
}

test('the registry accepts both subarray names and only the exact names for other contracts', async () => {
  for (const name of [type, 'SubarrayWithMaximumSum']) {
    assert.equal(contracts.hasSolver(name), true);
    assert.equal(contracts.SOLVERS[name], contracts.subarrayWithMaximumSum);
  }
  assert.equal(contracts.hasSolver(graphType), true);
  assert.equal(contracts.SOLVERS[graphType], contracts.proper2ColoringOfAGraph);
  assert.equal(contracts.hasSolver(pathType), true);
  assert.equal(contracts.SOLVERS[pathType], contracts.minimumPathSumInATriangle);
  assert.equal(contracts.hasSolver(waysType), true);
  assert.equal(contracts.SOLVERS[waysType], contracts.totalWaysToSumII);
  assert.equal(contracts.hasSolver('Total Ways to Sum 2'), false);
  assert.equal(await contracts.solveContract('Total Ways to Sum 2', playerWays), null);
  for (const name of [
    'constructor',
    'toString',
    'Proper2ColoringOfAGraph',
    'Proper 2-Coloring of a graph',
    'MinimumPathSumInATriangle',
    'Minimum Path Sum in a triangle',
  ]) {
    assert.equal(contracts.hasSolver(name), false);
    assert.equal(await contracts.solveContract(name, playerPath), null);
  }
});

test('Total Number of Primes routes inclusive ranges by exact game name', async () => {
  assert.equal(contracts.SOLVERS[primesType], contracts.totalNumberOfPrimes);
  for (const [data, expected] of [
    [[0, 0], 0],
    [[0, 1], 0],
    [[0, 20], 8],
    [[2, 2], 1],
    [[11, 29], 6],
    [[49, 49], 0],
    [[100, 200], 21],
    [primeRange, 63_999],
    [[5_000_000, 6_000_000], 64_336],
  ]) {
    assert.equal(await contracts.solveContract(primesType, Object.freeze(data)), expected);
  }
  for (const name of ['TotalNumberOfPrimes', 'Total Number of primes', 'TotalPrimesInRange']) {
    assert.equal(contracts.hasGameSolver(name), false);
    assert.equal(await contracts.solveContract(name, primeRange), null);
  }
});

test('prime preview preserves all tries and a normal scan submits each numeric count once, including zero', async () => {
  const mock = game({ home: { 'range.cct': primesContract(primeRange), 'zero.cct': primesContract([24, 28]) } });
  mock.ns.args = ['--preview', '--details', 'home', 'range.cct'];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, []);
  assert.match(mock.output.join('\n'), /Tries remaining: 10.*Candidate: 63999/s);
  mock.ns.args = [];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, [
    ['home', 'range.cct', 63_999],
    ['home', 'zero.cct', 0],
  ]);
  assert.match(mock.output.join('\n'), /prime reward.*Solved 2/s);
});

test('invalid prime ranges and exhausted tries leave later contracts eligible', async () => {
  const files = {};
  const invalid = [null, [1], [1, 2, 3], [-1, 2], [3, 2], [1.5, 3], [2, '4'], [5_000_001, 5_000_002], [0, 1_000_001]];
  for (const [index, data] of invalid.entries()) {
    assert.equal(await contracts.solveContract(primesType, data), null);
    files[index + '.cct'] = primesContract(data);
  }
  files['expired.cct'] = { ...primesContract([2, 7]), numTriesRemaining: () => 0 };
  files['later.cct'] = primesContract([2, 7]);
  const mock = game({ home: files });
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, [['home', 'later.cct', 4]]);
});

test('a failed prime check blocks only that type for the scan', async (t) => {
  const mock = game({
    home: { 'first.cct': primesContract([1, 5]) },
    beta: { 'second.cct': primesContract([2, 7]), 'other.cct': known([42]) },
  });
  const solve = t.mock.fn(() => 0);
  await contracts.scanContracts(mock.ns, undefined, undefined, undefined, undefined, undefined, solve);
  assert.equal(solve.mock.callCount(), 1);
  assert.deepEqual(mock.attempts, [['beta', 'other.cct', 42]]);
  assert.match(mock.output.at(-1), /Total Number of Primes solver check failed/);
});

test('an invalid prime count after passing checks cannot spend a try', async () => {
  for (const bad of [-1, 3, 0.5, NaN, '1']) {
    const solve = (data) => (data[0] === 7 ? bad : contracts.totalNumberOfPrimes(data));
    const mock = game({ home: { 'bad.cct': primesContract([7, 8]), 'good.cct': primesContract([5, 5]) } });
    await contracts.scanContracts(mock.ns, undefined, undefined, undefined, undefined, undefined, solve);
    assert.deepEqual(mock.attempts, [['home', 'good.cct', 1]]);
  }
});

test('Vigenère uses the exact game name and preserves its input across both kinds of wraparound', async () => {
  assert.equal(contracts.hasGameSolver(vigenereType), true);
  assert.equal(contracts.SOLVERS[vigenereType], contracts.encryptionIIVigenereCipher);
  for (const [data, expected] of [
    [['R', 'K'], 'B'],
    [['R', 'B'], 'S'],
    [['Z', 'BOOKMARK'], 'A'],
    [['AZ', 'A'], 'AZ'],
    [['ZZZ', 'Z'], 'YYY'],
    [['DASHBOARD', 'LINUX'], 'OIFBYZIEX'],
    [syscoreInput, syscoreCiphertext],
  ]) {
    Object.freeze(data);
    assert.equal(contracts.encryptionIIVigenereCipher(data), expected);
    assert.equal(await contracts.solveContract(vigenereType, data), expected);
  }
  for (const name of [
    'Encryption II: Vigenere Cipher',
    'Encryption II: Vigenère cipher',
    'EncryptionIIVigenereCipher',
  ]) {
    assert.equal(contracts.hasGameSolver(name), false);
    assert.equal(await contracts.solveContract(name, syscoreInput), null);
  }
});

test('normal scan submits one uppercase string for syscore and shows its reward', async () => {
  const contract = vigenereContract(syscoreInput);
  const mock = game({ syscore: { [syscoreFile]: contract } });
  mock.ns.scan = () => ['syscore'];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, [['syscore', syscoreFile, syscoreCiphertext]]);
  assert.match(mock.output.join('\n'), /cipher reward.*Solved 1/s);
  for (const text of [...syscoreInput, contract.description]) assert.ok(!mock.output.join('\n').includes(text));
});

test('targeted syscore preview shows the prompt and candidate without spending any of ten tries', async () => {
  let tries = 10;
  const contract = { ...vigenereContract(syscoreInput), numTriesRemaining: () => tries, submit: () => --tries };
  const mock = game({ syscore: { [syscoreFile]: contract, 'other.cct': known([42]) } });
  mock.ns.args = ['--preview', '--details', 'syscore', syscoreFile];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [['syscore', syscoreFile]]);
  assert.deepEqual(mock.attempts, []);
  assert.equal(tries, 10);
  const report = mock.output.join('\n');
  for (const detail of [
    `syscore / ${syscoreFile}`,
    vigenereType,
    contract.description,
    JSON.stringify(syscoreInput),
    'Tries remaining: 10',
    `Candidate: ${JSON.stringify(syscoreCiphertext)}`,
  ]) {
    assert.ok(report.includes(detail), report);
  }
});

test('malformed Vigenère pairs and exhausted tries leave the next cipher eligible', async () => {
  const malformed = [
    null,
    'AB',
    ['A'],
    ['A', 'B', 'C'],
    ['', 'K'],
    ['R', ''],
    [42, 'K'],
    ['R', null],
    ['a', 'K'],
    ['R', 'k'],
    ['A B', 'K'],
    ['R', 'K1'],
  ];
  const files = {};
  for (const [index, data] of malformed.entries()) {
    assert.equal(await contracts.solveContract(vigenereType, data), null);
    files[`bad-${index}.cct`] = vigenereContract(data);
  }
  files['expired.cct'] = { ...vigenereContract(syscoreInput), numTriesRemaining: () => 0 };
  files['later.cct'] = vigenereContract(syscoreInput);
  const mock = game({ home: files });
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, [['home', 'later.cct', syscoreCiphertext]]);
  assert.match(mock.output.at(-1), /Invalid Vigenère input or answer/);
});

test('either failed Vigenère check skips only that type across hosts for the rest of the scan', async (t) => {
  for (const [answer, expectedCalls] of [
    ['X', 1],
    ['B', 2],
  ]) {
    const mock = game({
      home: { 'first.cct': vigenereContract(syscoreInput) },
      beta: { 'second.cct': vigenereContract(['AZ', 'A']), 'later.cct': known([42]) },
    });
    const solve = t.mock.fn(() => answer);
    await contracts.scanContracts(mock.ns, fixture, undefined, undefined, undefined, solve);
    assert.equal(solve.mock.callCount(), expectedCalls);
    assert.deepEqual(mock.attempts, [['beta', 'later.cct', 42]]);
    assert.match(mock.output.at(-1), /2 × Encryption II: Vigenère Cipher.*first\.cct.*check failed/);
  }
});

test('invalid Vigenère answers after passing checks skip only the affected file', async () => {
  for (const bad of [null, 1, ['A', 'Z'], 'A', 'AAA', 'az', 'A!']) {
    const mock = game({
      home: { 'bad.cct': vigenereContract(['AZ', 'A']), 'later.cct': vigenereContract(syscoreInput) },
    });
    const solve = (input) => (input[0] === 'AZ' ? bad : contracts.encryptionIIVigenereCipher(input));
    await contracts.scanContracts(mock.ns, fixture, undefined, undefined, undefined, solve);
    assert.deepEqual(mock.attempts, [['home', 'later.cct', syscoreCiphertext]]);
    assert.match(mock.output.at(-1), /Invalid Vigenère input or answer/);
  }
});

test('Total Ways to Sum II preserves input across repeated calls and routes a zero answer', async () => {
  for (const [data, expected] of [
    [playerWays, 3],
    [[12, [4, 3, 5, 4]], 3],
    [[12, [4]], 1],
    [[0, [3, 4, 5]], 1],
    [[2, [3, 4, 5]], 0],
    [sigmaWays, 7_914_530],
  ]) {
    const original = structuredClone(data);
    assert.equal(contracts.totalWaysToSumII(data), expected);
    assert.equal(await contracts.solveContract(waysType, data), expected);
    assert.deepEqual(data, original);
  }
});

test('main submits the sigma-cosmetics answer once and continues after the reward', async () => {
  const first = { ...waysContract(sigmaWays), numTriesRemaining: () => 10 };
  const mock = game({ 'sigma-cosmetics': { 'contract-yyuQ27.cct': first, 'later.cct': known([42]) } });
  mock.ns.scan = () => ['sigma-cosmetics'];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, [
    ['sigma-cosmetics', 'contract-yyuQ27.cct', 7_914_530],
    ['sigma-cosmetics', 'later.cct', 42],
  ]);
  assert.deepEqual(mock.alerts, []);
  assert.match(mock.output.join('\n'), /ways reward.*cash.*Solved 2/s);
});

test('detailed preview shows the sigma-cosmetics answer and leaves all ten tries intact', async () => {
  let tries = 10;
  const first = { ...waysContract(sigmaWays), numTriesRemaining: () => tries, submit: () => --tries };
  const mock = game({ 'sigma-cosmetics': { 'contract-yyuQ27.cct': first, 'later.cct': known([42]) } });
  mock.ns.scan = () => ['sigma-cosmetics'];
  mock.ns.args = ['--preview', '--details'];
  await contracts.main(mock.ns);
  assert.deepEqual(mock.reads, [
    ['sigma-cosmetics', 'contract-yyuQ27.cct'],
    ['sigma-cosmetics', 'later.cct'],
  ]);
  assert.deepEqual(mock.attempts, []);
  assert.equal(tries, 10);
  assert.deepEqual(mock.alerts, []);
  const report = mock.output.join('\n');
  assert.match(report, /manual submission/i);
  assert.match(report, /^Candidate: 7914530$/m);
  for (const detail of [
    'sigma-cosmetics / contract-yyuQ27.cct',
    waysType,
    first.description,
    JSON.stringify(sigmaWays),
    'Tries remaining: 10',
  ]) {
    assert.ok(report.includes(detail), report);
  }
});

test('malformed Total Ways to Sum II data is reported without blocking a later answer', async () => {
  for (const data of [null, [12], [-1, [3]], [12, []], [12, [0]], [12, [-3]], [12, ['3']]]) {
    assert.equal(await contracts.solveContract(waysType, data), null);
    const bad = { ...unknown, type: waysType, data };
    const mock = game({ home: { 'bad.cct': bad, 'later.cct': known([42]) } });
    await contracts.main(mock.ns);
    assert.deepEqual(mock.attempts, [['home', 'later.cct', 42]]);
    assert.deepEqual(mock.alerts, []);
    assert.match(mock.output.at(-1), /Unresolved 1.*bad\.cct.*Invalid Total Ways/s);
    assert.doesNotMatch(mock.output.join('\n'), /Candidate:/);
  }
});

test('triangle answers preserve all input rows across repeated calls', async () => {
  for (const [data, expected] of [
    [playerPath, 16],
    [[[2], [3, 4], [6, 5, 7], [4, 1, 8, 3]], 11],
    [[[1], [2, 3], [9, 8, 1]], 5],
    [[[7]], 7],
    [[[1], [2, 3]], 3],
    [[[0]], 0],
    [[[2], [3, 3]], 5],
    [[[1], [5, -3]], -2],
  ]) {
    const original = structuredClone(data);
    assert.equal(contracts.minimumPathSumInATriangle(data), expected);
    assert.equal(await contracts.solveContract(pathType, data), expected);
    assert.deepEqual(data, original);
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
  assert.equal(await contracts.solveContract(type, playerPath), null);
  assert.equal(await contracts.solveContract(graphType, playerPath), null);
  assert.equal(await contracts.solveContract(pathType, disconnected), null);
  const bad = { ...unknown, type: graphType, data: [1, 2] };
  const mock = game({ home: { 'bad.cct': bad, 'later.cct': known([42]) } });
  await contracts.main(mock.ns);
  assert.deepEqual(mock.attempts, [['home', 'later.cct', 42]]);
  assert.deepEqual(mock.alerts, []);
  assert.match(mock.output.at(-1), /Graph solver failed/);
  assert.doesNotMatch(mock.output.at(-1), /Candidate:/);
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

test('mixed scans check each type once and submit each answer in file order', async () => {
  const entries = [
    ['path.cct', pathContract(playerPath), 16],
    ['graph.cct', graph(triangle), []],
    ['ways.cct', waysContract(playerWays), 3],
    ['cipher.cct', vigenereContract(syscoreInput), syscoreCiphertext],
    ['sum.cct', known([42]), 42],
    ['zero.cct', pathContract([[0]]), 0],
    ['another.cct', known([0]), 0],
    ['none.cct', waysContract([2, [3, 4, 5]]), 0],
    ['single.cct', graph([1, []]), [0]],
    ['short.cct', vigenereContract(['AZ', 'A']), 'AZ'],
  ];
  for (const order of [entries, entries.toReversed()]) {
    const mock = game({ home: Object.fromEntries(order) });
    const calls = [0, 0, 0, 0, 0];
    const solvers = [type, graphType, pathType, waysType, vigenereType].map((name, index) => (input) => {
      calls[index]++;
      return contracts.SOLVERS[name](input);
    });
    await contracts.scanContracts(mock.ns, ...solvers);
    assert.deepEqual(calls, [6, 4, 4, 4, 4]); // Two files per type, plus four subarray checks and two per other type.
    assert.deepEqual(
      mock.attempts,
      order.map(([file, , answer]) => ['home', file, answer]),
    );
    assert.deepEqual(mock.alerts, []);
    const report = mock.output.join('\n');
    for (const reward of ['cash', 'graph reward', 'path reward', 'ways reward', 'cipher reward']) {
      assert.ok(report.includes(reward));
    }
    assert.match(mock.output.at(-1), /Solved 10/);
  }
});

test('either failed Total Ways to Sum II check skips only that type for the rest of the scan', async () => {
  for (const [answer, expectedCalls] of [
    [0, 1],
    [3, 2],
  ]) {
    const mock = game({
      home: { 'first.cct': known([42]), 'ways.cct': waysContract(playerWays), 'later.cct': known([0]) },
      beta: { 'more.cct': waysContract(sigmaWays) },
    });
    let calls = 0;
    await contracts.scanContracts(mock.ns, fixture, undefined, undefined, () => {
      calls++;
      return answer;
    });
    assert.equal(calls, expectedCalls);
    assert.deepEqual(mock.attempts, [
      ['home', 'first.cct', 42],
      ['home', 'later.cct', 0],
    ]);
    assert.equal(mock.reads.length, 4);
    assert.match(mock.output.at(-1), /Unresolved 2.*2 × Total Ways to Sum II.*ways\.cct.*check failed/is);
    assert.doesNotMatch(mock.output.at(-1), /more\.cct/);
  }
});

test('invalid Total Ways to Sum II answers stop before submission after passing checks', async () => {
  for (const bad of [null, '3', -1, NaN, Infinity, 1.5, 2 ** 53]) {
    const mock = game({ home: { 'ways.cct': waysContract(sigmaWays), 'later.cct': known([0]) } });
    const solve = ([target]) => (target === 198 ? bad : { 12: 3, 2: 0 }[target]);
    await contracts.scanContracts(mock.ns, fixture, undefined, undefined, solve);
    assert.deepEqual(mock.attempts, [['home', 'later.cct', 0]]);
    assert.match(mock.output.at(-1), /invalid Total Ways to Sum II input or answer/i);
  }
});

test('a failed triangle check and a later unsupported contract both appear after rewards', async () => {
  for (const solve of [() => 0, () => 7]) {
    const mock = game({
      home: { 'first.cct': known([42]), 'path.cct': pathContract(playerPath), 'later.cct': unknown },
    });
    await contracts.scanContracts(mock.ns, fixture, undefined, solve);
    assert.deepEqual(mock.attempts, [['home', 'first.cct', 42]]);
    assert.equal(mock.reads.length, 3);
    assert.match(mock.output[0], /cash/);
    assert.match(mock.output.at(-1), /triangle solver check failed.*later\.cct.*No tested solver/is);
  }
});

test('each type must pass its own checks even after another type succeeds', async () => {
  for (const graphFirst of [true, false]) {
    const sum = known([42]);
    const color = graph(triangle);
    const mock = game({
      home: {
        'first.cct': graphFirst ? color : sum,
        'second.cct': graphFirst ? sum : color,
        'later.cct': pathContract([[0]]),
      },
    });
    await contracts.scanContracts(mock.ns, graphFirst ? () => 0 : fixture, graphFirst ? undefined : () => []);
    assert.deepEqual(mock.attempts, [
      ['home', 'first.cct', graphFirst ? [] : 42],
      ['home', 'later.cct', 0],
    ]);
    assert.equal(mock.reads.length, 3);
    assert.deepEqual(mock.alerts, []);
    assert.match(mock.output.at(-1), /check failed/i);
  }
});

test('a solver that colors every graph fails the impossible graph check', async () => {
  const mock = game({ home: { 'bad.cct': graph(disconnected) } });
  await contracts.scanContracts(mock.ns, fixture, (data) => {
    const answer = contracts.proper2ColoringOfAGraph(data);
    return answer.length ? answer : [0, 1, 0];
  });
  assert.deepEqual(mock.attempts, []);
  assert.match(mock.output.at(-1), /check failed/i);
});

test('invalid inputs and try counts skip only the affected contract', async () => {
  for (const bad of [
    ...[null, [0, []], [1.5, []], [1, [], 2], [2, [[0]]], [2, [[0, 2]]], [2, [[-1, 0]]], [2, [[0, 0.5]]]].map(graph),
    known([]),
    known([1, '2']),
    ...[0, -1, 0.5, '1', NaN].map((tries) => ({ ...graph(triangle), numTriesRemaining: () => tries })),
    ...[0, -1, 0.5, '1', NaN].map((tries) => ({ ...pathContract(playerPath), numTriesRemaining: () => tries })),
    ...[0, -1, 0.5, '1', NaN].map((tries) => ({ ...waysContract(playerWays), numTriesRemaining: () => tries })),
  ]) {
    const mock = game({ home: { 'bad.cct': bad, 'later.cct': known([42]) } });
    await contracts.main(mock.ns);
    assert.deepEqual(mock.attempts, [['home', 'later.cct', 42]]);
    assert.match(mock.output.at(-1), /Unresolved 1.*bad\.cct/s);
    assert.deepEqual(mock.alerts, []);
  }
});

test('malformed triangles fail routing without blocking later submissions', async () => {
  for (const data of [
    null,
    [],
    [1],
    [[]],
    [[1, 2]],
    [[1], [2]],
    [[1], [2, '3']],
    [[1.5]],
    [[NaN]],
    [[2 ** 53]],
    [Array(1)],
    Array(1),
  ]) {
    assert.equal(await contracts.solveContract(pathType, data), null);
    const mock = game({ home: { 'bad.cct': pathContract(data), 'later.cct': known([0]) } });
    await contracts.main(mock.ns);
    assert.deepEqual(mock.attempts, [['home', 'later.cct', 0]]);
    assert.match(mock.output.at(-1), /invalid triangle input/i);
  }
});

test('invalid answers and triangle solver exceptions leave the next triangle eligible', async () => {
  for (const bad of [null, '16', NaN, Infinity, 1.5, 2 ** 53, new Error('solver crashed')]) {
    const mock = game({ home: { 'bad.cct': pathContract(playerPath), 'later.cct': pathContract([[0]]) } });
    await contracts.scanContracts(mock.ns, fixture, undefined, (input) => {
      if (input !== playerPath) return contracts.minimumPathSumInATriangle(input);
      if (bad instanceof Error) throw bad;
      return bad;
    });
    assert.deepEqual(mock.attempts, [['home', 'later.cct', 0]]);
    assert.match(mock.output.at(-1), bad instanceof Error ? /solver crashed/ : /invalid triangle answer/i);
  }
});

test('malformed colorings are skipped even when solver checks pass', async () => {
  const input = [4, [[0, 1]]];
  const sparse = [0, 1, 0];
  sparse.length = 4;
  for (const bad of [null, '[]', [0, 1], [0, 1, 2, 0], [1, 1, 0, 0], sparse]) {
    const mock = game({ home: { 'bad.cct': graph(input), 'later.cct': known([0]) } });
    await contracts.scanContracts(mock.ns, fixture, (data) =>
      data === input ? bad : contracts.proper2ColoringOfAGraph(data),
    );
    assert.deepEqual(mock.attempts, [['home', 'later.cct', 0]]);
    assert.deepEqual(mock.alerts, []);
    assert.match(mock.output.at(-1), /invalid/i);
  }
});

test('unknown arguments cannot accidentally spend a try', async () => {
  for (const args of [
    ['--preveiw'],
    ['--details'],
    ['--preview', '--preview'],
    ['--preview', '--details', 'home'],
    ['--preview', '--details', 'home', 'not-a-contract.txt'],
    ['--preview', '--details', 'home', 'sum.cct', 'extra'],
  ]) {
    const mock = game({ home: { 'sum.cct': known([42]) } });
    mock.ns.args = args;
    await contracts.main(mock.ns);
    assert.deepEqual(mock.attempts, []);
    assert.deepEqual(mock.reads, []);
    assert.match(mock.output[0], /usage.*--preview/i);
  }
});

test('detailed preview prints graph and subarray candidates without spending a try', async () => {
  for (const contract of [graph(disconnected), graph(triangle), known([0])]) {
    let tries = 4;
    const first = {
      ...contract,
      numTriesRemaining: () => tries,
      submit: () => --tries,
    };
    const mock = game({ alpha: { 'color.cct': first, 'later.cct': known([42]) } });
    mock.ns.args = ['--preview', '--details'];
    await contracts.main(mock.ns);
    assert.deepEqual(mock.reads, [
      ['alpha', 'color.cct'],
      ['alpha', 'later.cct'],
    ]);
    assert.deepEqual(mock.attempts, []);
    assert.equal(tries, 4);
    assert.deepEqual(mock.alerts, []);
    const report = mock.output.join('\n');
    assert.match(report, /manual submission/i);
    assert.match(report, /later\.cct.*Candidate: 42.*Previewed 2/s);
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

test('both modes finish local and remote work before reporting unsupported contracts', async () => {
  for (const preview of [true, false]) {
    const mock = game({
      home: { 'help.cct': unknown, 'one.cct': known([0], 'reward one') },
      alpha: { 'other.cct': unknown },
      beta: { 'two.cct': known([42], 'reward two') },
    });
    if (preview) mock.ns.args = ['--preview', '--details'];
    await contracts.scanContracts(mock.ns, fixture);
    assert.deepEqual(
      mock.attempts,
      preview
        ? []
        : [
            ['home', 'one.cct', 0],
            ['beta', 'two.cct', 42],
          ],
    );
    assert.deepEqual(mock.scans, ['home', 'alpha', 'beta']);
    assert.equal(mock.reads.length, 4);
    assert.deepEqual(mock.alerts, []);
    const report = mock.output.join('\n');
    assert.match(report, preview ? /Candidate: 0.*Candidate: 42.*Previewed 2/s : /reward one.*reward two.*Solved 2/s);
    if (preview)
      assert.match(report, /Unresolved 2.*home \/ help\.cct.*Square Root.*alpha \/ other\.cct.*Square Root/s);
    else assert.match(report, /Unresolved 2.*2 × Square Root.*home \/ help\.cct/s);
  }
});

test('aliases are reported without spending a try or blocking exact types', async () => {
  for (const alias of [
    { ...known([42]), type: 'SubarrayWithMaximumSum' },
    { ...waysContract(playerWays), type: 'Total Ways to Sum 2' },
  ]) {
    const mock = game({ home: { 'alias.cct': alias, 'later.cct': known([0]) } });
    await contracts.scanContracts(mock.ns, fixture);
    assert.deepEqual(mock.attempts, [['home', 'later.cct', 0]]);
    assert.match(mock.output.at(-1), /alias\.cct.*no tested solver/i);
  }
});

test('a bad check, solver exception, invalid result or exhausted contract leaves other types eligible', async () => {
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
    const mock = game({ home: { 'bad.cct': bad, 'later.cct': pathContract([[0]]) } });
    await contracts.scanContracts(mock.ns, solver);
    assert.deepEqual(mock.attempts, [['home', 'later.cct', 0]]);
    assert.deepEqual(mock.alerts, []);
    assert.match(mock.output.at(-1), expected);
    assert.doesNotMatch(mock.output.at(-1), /Input:/);
  }
});

for (const [contract, answer] of [
  [known([42]), 42],
  [graph(triangle), []],
  [pathContract(playerPath), 16],
  [waysContract(playerWays), 3],
  [vigenereContract(syscoreInput), syscoreCiphertext],
]) {
  test(`a rejected ${contract.type} answer is never retried and the report shows remaining tries`, async () => {
    let tries = 2;
    const rejected = {
      ...contract,
      numTriesRemaining: () => tries,
      submit: () => {
        tries--;
        return '';
      },
    };
    const mock = game({ home: { 'bad.cct': rejected, 'next.cct': known([0]) } });
    await contracts.scanContracts(mock.ns, fixture);
    assert.deepEqual(mock.attempts, [
      ['home', 'bad.cct', answer],
      ['home', 'next.cct', 0],
    ]);
    assert.equal(tries, 1);
    assert.deepEqual(mock.alerts, []);
    assert.match(mock.output.at(-1), /Solved 1.*Unresolved 1.*rejected.*Tries remaining: 1/s);
  });

  test(`${contract.type} reports a thrown submission or lost last try and continues`, async () => {
    for (const throws of [true, false]) {
      let consumed = false;
      const last = {
        ...contract,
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
      const mock = game({ home: { 'last.cct': last }, beta: { 'later.cct': known([0]) } });
      await contracts.scanContracts(mock.ns, fixture);
      assert.deepEqual(mock.attempts, [
        ['home', 'last.cct', answer],
        ['beta', 'later.cct', 0],
      ]);
      assert.deepEqual(mock.lists, ['home', 'alpha', 'beta']);
      assert.deepEqual(mock.alerts, []);
      const report = mock.output.at(-1);
      assert.match(report, /unavailable after submission/);
      if (throws) assert.match(report, /cannot submit/);
      else assert.ok(report.includes(`Answer ${JSON.stringify(answer)} rejected`));
      assert.ok(report.includes(last.type));
      assert.ok(!report.includes(last.description));
    }
  });
}

test('all eligible contracts solved ends with a count and no alerts', async () => {
  const mock = game({ beta: { 'final.cct': known([42]) } });
  await contracts.scanContracts(mock.ns, fixture);
  assert.deepEqual(mock.attempts, [['beta', 'final.cct', 42]]);
  assert.match(mock.output.at(-1), /Scan complete. Solved 1/);
  assert.deepEqual(mock.alerts, []);
});
