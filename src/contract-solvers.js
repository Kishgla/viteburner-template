/**
 * run contract-solvers.js submits each tested answer once per scan.
 * Submit manually before running the scanner if desired. A rejection costs one try.
 * Show every reward, then group unresolved contracts by type with one example location.
 * run contract-solvers.js --preview spends no tries. It shows totals in a toast and prints a count if any are solvable.
 * run contract-solvers.js --preview --details shows prompts, inputs, candidates and remaining tries.
 * Append a host and filename to --preview --details to inspect just one contract.
 * Use `node --watch tools/check-subarray.mjs` to test edits without spending tries.
 * @param {NS} ns
 */
export async function main(ns) {
  await scanContracts(ns);
}

const SUBARRAY = 'Subarray with Maximum Sum';
const GRAPH = 'Proper 2-Coloring of a Graph';
const TRIANGLE = 'Minimum Path Sum in a Triangle';
const SUM_II = 'Total Ways to Sum II';
const PRIMES = 'Total Number of Primes';
const VIGENERE = 'Encryption II: Vigenère Cipher';

/** @typedef {[number, [number, number][]]} GraphData */
/** @typedef {[number, number[]]} SumData */
/** @typedef {[string, string]} VigenereData */

/** The compact name is retained for callers of the original registry. */
export const SOLVERS = Object.freeze({
  [SUBARRAY]: subarrayWithMaximumSum,
  SubarrayWithMaximumSum: subarrayWithMaximumSum,
  [GRAPH]: proper2ColoringOfAGraph,
  [TRIANGLE]: minimumPathSumInATriangle,
  [SUM_II]: totalWaysToSumII,
  [PRIMES]: totalNumberOfPrimes,
  [VIGENERE]: encryptionIIVigenereCipher,
});

/**
 * @param {string} type
 * @returns {type is keyof typeof SOLVERS}
 */
export function hasSolver(type) {
  return Object.hasOwn(SOLVERS, type);
}

/**
 * Ignore the original registry alias when reading game files.
 * @param {string} type
 * @returns {type is Exclude<keyof typeof SOLVERS, 'SubarrayWithMaximumSum'>}
 */
export function hasGameSolver(type) {
  return hasSolver(type) && type !== 'SubarrayWithMaximumSum';
}

/**
 * @param {unknown} data
 * @returns {data is GraphData}
 */
function isGraphData(data) {
  if (!Array.isArray(data) || data.length !== 2) return false;
  const [vertices, edges] = data;
  if (!Number.isSafeInteger(vertices) || vertices <= 0 || !Array.isArray(edges)) return false;
  for (const edge of edges) {
    if (!Array.isArray(edge) || edge.length !== 2) return false;
    for (const vertex of edge) {
      if (!Number.isInteger(vertex) || vertex < 0 || vertex >= vertices) return false;
    }
  }
  return true;
}

/**
 * @param {unknown} data
 * @returns {data is number[]}
 */
function isSubarrayData(data) {
  if (!Array.isArray(data) || data.length === 0) return false;
  for (const value of data) {
    if (!Number.isSafeInteger(value)) return false;
  }
  return true;
}

/**
 * @param {unknown} data
 * @returns {data is number[][]}
 */
function isTriangleData(data) {
  if (!Array.isArray(data) || data.length === 0) return false;
  for (const [index, row] of data.entries()) {
    if (!isSubarrayData(row) || row.length !== index + 1) return false;
  }
  return true;
}

/**
 * @param {unknown} data
 * @returns {data is SumData}
 */
function isSumData(data) {
  if (!Array.isArray(data) || data.length !== 2) return false;
  const [target, coins] = data;
  return Number.isSafeInteger(target) && target >= 0 && isSubarrayData(coins) && coins.every((coin) => coin > 0);
}

/**
 * @param {unknown} data
 * @param {typeof totalWaysToSumII} solve
 */
function checkedSumAnswer(data, solve) {
  if (!isSumData(data)) return null;
  const answer = solve(data);
  return Number.isSafeInteger(answer) && answer >= 0 ? answer : null;
}

/**
 * @param {unknown} data
 * @param {typeof totalNumberOfPrimes} solve
 */
function checkedPrimeAnswer(data, solve) {
  if (!Array.isArray(data) || data.length !== 2) return null;
  const [start, end] = data;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end)) return null;
  if (start < 0 || start > 5_000_000 || end < start || end - start > 1_000_000) return null;
  const answer = solve([start, end]);
  return Number.isSafeInteger(answer) && answer >= 0 && answer <= end - start + 1 ? answer : null;
}

/** @param {unknown} value @returns {value is string} */
function isUppercaseWord(value) {
  return typeof value === 'string' && /^[A-Z]+$/.test(value);
}

/**
 * @param {unknown} data
 * @param {typeof encryptionIIVigenereCipher} solve
 */
function checkedVigenereAnswer(data, solve) {
  if (!Array.isArray(data) || data.length !== 2) return null;
  const [plaintext, keyword] = data;
  if (!isUppercaseWord(plaintext) || !isUppercaseWord(keyword)) return null;
  const answer = solve([plaintext, keyword]);
  return isUppercaseWord(answer) && answer.length === plaintext.length ? answer : null;
}

/**
 * @param {GraphData} data
 * @param {(0 | 1)[]} answer
 */
function isColoring([vertices, edges], answer) {
  if (!Array.isArray(answer) || answer.length !== vertices) return false;
  for (const color of answer) {
    if (color !== 0 && color !== 1) return false;
  }
  return edges.every(([u, v]) => answer[u] !== answer[v]);
}

/**
 * @param {string} type
 * @param {number[] | GraphData | number[][] | SumData | VigenereData} data
 * @param {Pick<NS, 'print'>} [ns]
 */
export async function solveContract(type, data, ns) {
  if (!hasSolver(type)) return null;
  try {
    if (type === GRAPH) return isGraphData(data) ? await SOLVERS[type](data) : null;
    if (type === TRIANGLE) return isTriangleData(data) ? await SOLVERS[type](data) : null;
    if (type === SUM_II) return checkedSumAnswer(data, SOLVERS[type]);
    if (type === PRIMES) return checkedPrimeAnswer(data, SOLVERS[type]);
    if (type === VIGENERE) return checkedVigenereAnswer(data, SOLVERS[type]);
    return isSubarrayData(data) ? await SOLVERS[type](data) : null;
  } catch (err) {
    ns?.print(`Error running solver for ${type}: ${err}`);
    return null;
  }
}

/** Run the same examples locally and before the first automatic attempt in a scan. */
export function checkSubarray(solve = SOLVERS[SUBARRAY]) {
  return [
    { input: [7], expected: 7 },
    { input: [-4, -2, -8], expected: -2 },
    { input: [-5, 3, 4], expected: 7 },
    { input: [-2, 4, -1, 2, -5], expected: 5 },
  ].map(({ input, expected }) => ({ input, expected, actual: solve([...input]) }));
}

/** @param {typeof proper2ColoringOfAGraph} solve */
function checkGraph(solve) {
  /** @type {GraphData} */
  const disconnected = [
    4,
    [
      [0, 1],
      [2, 3],
    ],
  ];
  const triangleAnswer = solve([
    3,
    [
      [0, 1],
      [1, 2],
      [2, 0],
    ],
  ]);
  if (!isColoring(disconnected, solve(disconnected)) || !Array.isArray(triangleAnswer) || triangleAnswer.length !== 0) {
    throw new Error('Graph solver check failed. No attempt made.');
  }
}

/** @param {typeof minimumPathSumInATriangle} solve */
function checkTriangle(solve) {
  if (solve([[2], [3, 4], [6, 5, 1]]) !== 7 || solve([[0]]) !== 0) {
    throw new Error('Triangle solver check failed. No attempt made.');
  }
}

/** @param {typeof totalWaysToSumII} solve */
function checkSumII(solve) {
  if (solve([12, [3, 4, 5]]) !== 3 || solve([2, [3, 4, 5]]) !== 0) {
    throw new Error('Total Ways to Sum II solver check failed. No attempt made.');
  }
}

/** @param {typeof totalNumberOfPrimes} solve */
function checkPrimes(solve) {
  if (solve([0, 20]) !== 8 || solve([11, 29]) !== 6 || solve([49, 49]) !== 0) {
    throw new Error('Total Number of Primes solver check failed. No attempt made.');
  }
}

/** @param {typeof encryptionIIVigenereCipher} solve */
function checkVigenere(solve) {
  if (solve(['R', 'K']) !== 'B' || solve(['DASHBOARD', 'LINUX']) !== 'OIFBYZIEX') {
    throw new Error('Vigenère solver check failed. No attempt made.');
  }
}

/** @param {typeof subarrayWithMaximumSum} solve */
function verifySubarray(solve) {
  const checks = checkSubarray(solve);
  if (!checks.length) throw new Error('No solver checks available. No attempt made.');
  const failed = checks.find(({ expected, actual }) => actual !== expected);
  if (failed) {
    throw new Error(
      `Solver check failed on [${failed.input}]. Expected ${failed.expected}, got ${failed.actual}. No attempt made.`,
    );
  }
}

/**
 * Visit newly discovered hosts in order, even when a neighbor's contract list is unavailable.
 * @param {NS} ns
 * @param {string[]} hostErrors
 */
export function* findContracts(ns, hostErrors) {
  const hosts = new Set(['home']);
  for (const host of hosts) {
    try {
      for (const neighbor of ns.scan(host)) hosts.add(neighbor);
    } catch (error) {
      hostErrors.push(`${host} — Could not scan neighbors. ${error}`);
    }
    try {
      for (const file of new Set(ns.ls(host, '.cct'))) {
        if (file.endsWith('.cct')) yield { host, file };
      }
    } catch (error) {
      hostErrors.push(`${host} — Could not list contracts. ${error}`);
    }
  }
}

/**
 * Share the per-type runtime checks between full scans and low-RAM previews.
 * @param {typeof subarrayWithMaximumSum} [solve] Substitute a fixture for local scanner tests.
 * @param {typeof proper2ColoringOfAGraph} [solveGraph] Substitute a graph solver for local scanner tests.
 * @param {typeof minimumPathSumInATriangle} [solveTriangle] Substitute a triangle solver for local scanner tests.
 * @param {typeof totalWaysToSumII} [solveSumII] Substitute a sum solver for local scanner tests.
 * @param {typeof encryptionIIVigenereCipher} [solveVigenere] Substitute a cipher solver for local scanner tests.
 * @param {typeof totalNumberOfPrimes} [solvePrimes] Substitute a prime counter for local scanner tests.
 */
export function createAnswerChecker(
  solve = SOLVERS[SUBARRAY],
  solveGraph = SOLVERS[GRAPH],
  solveTriangle = SOLVERS[TRIANGLE],
  solveSumII = SOLVERS[SUM_II],
  solveVigenere = SOLVERS[VIGENERE],
  solvePrimes = SOLVERS[PRIMES],
) {
  // Only exact game types with a runtime check can spend a try.
  const checks = {
    [SUBARRAY]: () => verifySubarray(solve),
    [GRAPH]: () => checkGraph(solveGraph),
    [TRIANGLE]: () => checkTriangle(solveTriangle),
    [SUM_II]: () => checkSumII(solveSumII),
    [VIGENERE]: () => checkVigenere(solveVigenere),
    [PRIMES]: () => checkPrimes(solvePrimes),
  };
  /** @type {Map<string, Error | null>} */
  const checkResults = new Map();

  /** @param {import('@ns').CodingContractObject | {type: string, data: unknown, submit?: never}} contract */
  async function prepareAnswer(contract) {
    const { type } = contract;
    if (!hasGameSolver(type) || !Object.hasOwn(checks, type)) throw new Error('No tested solver.');
    // A failed check rules out this type for the scan. Other solvers can still run.
    if (!checkResults.has(type)) {
      try {
        checks[type]();
        checkResults.set(type, null);
      } catch (error) {
        checkResults.set(type, error instanceof Error ? error : new Error(String(error)));
      }
    }
    const failure = checkResults.get(type);
    if (failure) throw failure;

    if (contract.type === PRIMES) {
      const answer = checkedPrimeAnswer(contract.data, solvePrimes);
      if (answer === null) throw new Error('Invalid Total Number of Primes input or answer. No attempt made.');
      return { answer, submit: () => contract.submit?.(answer) };
    }
    if (contract.type === VIGENERE) {
      const answer = checkedVigenereAnswer(contract.data, solveVigenere);
      if (answer === null) throw new Error('Invalid Vigenère input or answer. No attempt made.');
      return { answer, submit: () => contract.submit?.(answer) };
    }
    if (contract.type === SUM_II) {
      const answer = checkedSumAnswer(contract.data, solveSumII);
      if (answer === null) throw new Error('Invalid Total Ways to Sum II input or answer. No attempt made.');
      return { answer, submit: () => contract.submit?.(answer) };
    }
    if (contract.type === GRAPH) {
      if (!isGraphData(contract.data)) throw new Error('Graph solver failed. Invalid input. No attempt made.');
      const answer = solveGraph(contract.data);
      if (!Array.isArray(answer) || (answer.length !== 0 && !isColoring(contract.data, answer))) {
        throw new Error('Invalid graph answer. No attempt made.');
      }
      return { answer, submit: () => contract.submit?.(answer) };
    }
    if (contract.type === TRIANGLE) {
      if (!isTriangleData(contract.data)) throw new Error('Invalid triangle input. No attempt made.');
      const answer = solveTriangle(contract.data);
      if (!Number.isSafeInteger(answer)) throw new Error('Invalid triangle answer. No attempt made.');
      return { answer, submit: () => contract.submit?.(answer) };
    }
    if (contract.type === SUBARRAY) {
      if (!isSubarrayData(contract.data)) throw new Error('Invalid subarray input. No attempt made.');
      const answer = await solve([...contract.data]);
      if (!Number.isSafeInteger(answer)) throw new Error('Invalid solver answer. No attempt made.');
      return { answer, submit: () => contract.submit?.(answer) };
    }
    throw new Error(`Missing scanner for ${type}. No attempt made.`);
  }
  return prepareAnswer;
}

/** @param {NS} ns @param {number} ready @param {number} unresolved @param {number} hostErrors */
export function reportPreview(ns, ready, unresolved, hostErrors) {
  const errors = `${hostErrors} host error${hostErrors === 1 ? '' : 's'}`;
  const summary = `Contract preview | ${ready + unresolved} found | ${ready} ready | ${unresolved} unresolved | ${errors}`;
  ns.toast(summary, hostErrors ? 'warning' : 'info', 6000);
  if (ready > 0) ns.tprint(`INFO: ${ready} solvable contract${ready === 1 ? '' : 's'}.`);
}

/** @param {NS} ns @param {Parameters<typeof createAnswerChecker>} solvers */
export async function scanContracts(ns, ...solvers) {
  const options = scanOptions(ns.args ?? []);
  if (!options) {
    ns.tprint('Usage: run contract-solvers.js [--preview [--details [host file.cct]]]');
    return;
  }
  const { preview, detailed, selected } = options;
  const prepareAnswer = createAnswerChecker(...solvers);

  /** @type {Map<string, {count: number, example: string}>} */
  const groups = new Map();
  /** @type {string[]} */
  const hostErrors = [];
  const details = [];
  let unresolved = 0;
  let completed = 0;
  const locations = selected ? [selected] : findContracts(ns, hostErrors);
  for (const { host, file } of locations) {
    const location = `${host} / ${file}`;
    let contract;
    let tries;
    let attempted = false;
    try {
      contract = ns.codingcontract.getContract(file, host);
      tries = contract.numTriesRemaining();
      if (!Number.isInteger(tries) || tries <= 0) throw new Error('No tries remaining.');
      const { answer, submit } = await prepareAnswer(contract);
      if (detailed) {
        const description = describeContract(contract, tries);
        ns.tprint(`Preview for manual submission at ${location}\n${description}\nCandidate: ${JSON.stringify(answer)}`);
      } else if (!preview) {
        attempted = true;
        const reward = submit();
        if (!reward) throw new Error(`Answer ${JSON.stringify(answer)} rejected.`);
        ns.tprint(`Solved ${location} (${contract.type}). Reward: ${reward.replace(/\s+/g, ' ').trim()}`);
      }
      completed++;
    } catch (error) {
      unresolved++;
      if (preview && !detailed) continue;
      if (attempted && contract) {
        try {
          tries = contract.numTriesRemaining();
        } catch {
          // The contract can disappear after the last attempt.
          tries = 'unavailable after submission';
        }
      }
      const reason = error instanceof Error ? error.message : String(error);
      const message = `${location} — ${attempted ? 'Submission failed. ' : ''}${reason}`;
      if (detailed) {
        details.push(contract ? `${message}\n${describeContract(contract, tries ?? 'unavailable')}` : message);
      } else {
        const type = contract?.type ?? 'Unreadable contract';
        const group = groups.get(type);
        if (group) group.count++;
        else groups.set(type, { count: 1, example: `${oneLine(message)}  Tries remaining: ${tries ?? 'unavailable'}` });
      }
    }
  }

  if (preview && !detailed) {
    reportPreview(ns, completed, unresolved, hostErrors.length);
    return;
  }
  const status = hostErrors.length ? 'Scan incomplete' : 'Scan complete';
  const totals = `${preview ? 'Previewed' : 'Solved'} ${completed}. Unresolved ${unresolved}.`;
  const report = [`${status}. ${totals}`, ...details];
  if (!completed && !unresolved && !hostErrors.length) report.push('No coding contracts found.');
  for (const [type, group] of groups) {
    report.push(`${group.count} × ${type} — ${group.example}`);
  }
  if (groups.size) report.push('Inspect one: run contract-solvers.js --preview --details <host> <file>');
  if (hostErrors.length) {
    report.push(`Host errors (${hostErrors.length})`, ...(detailed ? hostErrors : hostErrors.slice(0, 3).map(oneLine)));
  }
  ns.tprint(report.join(detailed ? '\n\n' : '\n'));
}

/** @param {NS['args']} args */
function scanOptions(args) {
  if (!args.length) return { preview: false, detailed: false, selected: null };
  const [mode, format, host, file] = args;
  if (mode !== '--preview') return null;
  if (args.length === 1) return { preview: true, detailed: false, selected: null };
  if (format !== '--details') return null;
  if (args.length === 2) return { preview: true, detailed: true, selected: null };
  if (args.length !== 4 || typeof host !== 'string' || !host || typeof file !== 'string' || !file.endsWith('.cct')) {
    return null;
  }
  return { preview: true, detailed: true, selected: { host, file } };
}

/** @param {string} text */
function oneLine(text) {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > 140 ? line.slice(0, 137) + '...' : line;
}

/**
 * @param {import('@ns').CodingContractObject} contract
 * @param {number | string} tries
 */
function describeContract(contract, tries) {
  try {
    const { type, description, data } = contract;
    const input = typeof data === 'bigint' ? String(data) : JSON.stringify(data);
    return `Type: ${type}\nTries remaining: ${tries}\n${description}\nInput: ${input}`;
  } catch (error) {
    // Even a broken contract description must not prevent the rest of the report.
    return `Tries remaining: ${tries}\nContract details unavailable. ${error}`;
  }
}

/** AlgorithmicStockTraderI
 * 	@param
 * 	@return
 */

/** AlgorithmicStockTraderII
 * 	@param
 * 	@return
 */

/** AlgorithmicStockTraderIII
 * 	@param
 * 	@return
 */

/** AlgorithmicStockTraderIV
 * 	@param
 * 	@return
 */

/** ArrayJumpingGame
 * 	@param
 * 	@return
 */

/** ArrayJumpingGameII
 * 	@param
 * 	@return
 */

/** CompressionIIILZCompression
 * 	@param
 * 	@return
 */

/** CompressionIILZDecompression
 * 	@param
 * 	@return
 */

/** CompressionIRLECompression
 * 	@param
 * 	@return
 */

/** EncryptionICaesarCipher
 * 	@param
 * 	@return
 */

/**
 * Encrypt uppercase letters with a repeating keyword.
 * @param {VigenereData} data
 */
export function encryptionIIVigenereCipher([plaintext, keyword]) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let ciphertext = '';
  for (let i = 0; i < plaintext.length; i++) {
    const keywordIndex = i % keyword.length;
    const shift = alphabet.indexOf(keyword[keywordIndex]);
    const plaintextIndex = alphabet.indexOf(plaintext[i]);
    ciphertext += alphabet[(plaintextIndex + shift) % alphabet.length];
  }
  return ciphertext;
}

/** FindAllValidMathExpressions
 * 	@param
 * 	@return
 */

/** FindLargestPrimeFactor
 * 	@param
 * 	@return
 */

/** GenerateIPAddresses
 * 	@param
 * 	@return
 */

/** HammingCodesEncodedBinaryToInteger
 * 	@param
 * 	@return
 */

/** HammingCodesIntegerToEncodedBinary
 * 	@param {number} input
 * 	@return {string}
 */
export function hammingCodesIntegerToEncodedBinary(data) {
  const dataBits = data.toString(2).padStart(4, '0').split('').map(Number);

  // Create array with positions for hamming code (1-indexed, so we use index 0 as dummy)
  // Positions: [0, p1, p2, d1, p3, d2, d3, d4]
  //            [0,  1,  2,  3,  4,  5,  6,  7]
  const hamming = new Array(8).fill(0);

  // Place data bits at positions 3, 5, 6, 7
  hamming[3] = dataBits[0]; // d1
  hamming[5] = dataBits[1]; // d2
  hamming[6] = dataBits[2]; // d3
  hamming[7] = dataBits[3]; // d4

  // Calculate parity bits
  // p1 (position 1): covers positions 1,3,5,7 (all odd positions)
  hamming[1] = hamming[3] ^ hamming[5] ^ hamming[7];

  // p2 (position 2): covers positions 2,3,6,7 (binary: x1x where x can be 0 or 1)
  hamming[2] = hamming[3] ^ hamming[6] ^ hamming[7];

  // p3 (position 4): covers positions 4,5,6,7 (binary: 1xx where x can be 0 or 1)
  hamming[4] = hamming[5] ^ hamming[6] ^ hamming[7];

  // Return as binary string (skip index 0)
  return hamming.slice(1).join('');
}

/** MergeOverlappingIntervals
 * 	@param
 * 	@return
 */

/**
 * @param {number[][]} triangle
 * @returns {number} Minimum path sum from the top to the bottom row.
 */
export function minimumPathSumInATriangle(triangle) {
  const copy = triangle.map((row) => [...row]);
  for (let row = copy.length - 2; row >= 0; row--) {
    for (let i = 0; i < copy[row].length; i++) {
      copy[row][i] = Math.min(copy[row + 1][i], copy[row + 1][i + 1]) + copy[row][i];
    }
  }
  return copy[0][0];
}

/**
 * @param {GraphData} data
 * @returns {(0 | 1)[]} One color per vertex, or [] if no coloring exists.
 */
export function proper2ColoringOfAGraph(data) {
  const n = data[0];
  const edges = data[1];
  const colors = new Array(n).fill(-1); // -1: uncolored, 0: color A, 1: color B

  /** @type {number[][]} */
  const neighbors = Array.from({ length: n }, () => []);
  for (const [u, v] of edges) {
    neighbors[u].push(v);
    neighbors[v].push(u);
  }

  for (let i = 0; i < n; i++) {
    if (colors[i] === -1) {
      colors[i] = 0; // Start coloring with color A
      const queue = [i];

      for (let head = 0; head < queue.length; head++) {
        const u = queue[head];
        for (const v of neighbors[u]) {
          if (colors[v] === -1) {
            colors[v] = 1 - colors[u];
            queue.push(v);
          } else if (colors[v] === colors[u]) {
            return [];
          }
        }
      }
    }
  }
  return colors;
}

/** SanitizeParenthesesInExpression
 * 	@param
 * 	@return
 */

/** ShortestPathInAGrid
 * 	@param
 * 	@return
 */

/** SpiralizeMatrix
 * 	@param
 * 	@return
 */

/** SquareRoot
 * 	@param
 * 	@return
 */

/** SubarrayWithMaximumSum
 * 	@param {number[]} array
 * 	@return {number} largestSum
 */
export function subarrayWithMaximumSum(array) {
  let largestSum = -Infinity;

  for (let start = 0; start < array.length; start++) {
    for (let end = start; end < array.length; end++) {
      let subSum = 0;
      for (let current = start; current <= end; current++) {
        subSum += array[current];
      }
      if (subSum > largestSum) {
        largestSum = subSum;
      }
    }
  }
  return largestSum;
}

/**
 * @param {[number, number]} input Inclusive lower and upper bounds.
 * @returns {number} Count of primes in the range.
 */
export function totalNumberOfPrimes(input) {
  const start = Math.max(2, input[0]);
  const end = input[1];

  if (end < start) return 0;

  const length = end - start + 1;
  const isPrime = new Array(length).fill(true);
  const lastPrime = Math.floor(Math.sqrt(end));
  const knownPrimes = new Array(lastPrime + 1).fill(true);
  knownPrimes[0] = knownPrimes[1] = false;

  for (let prime = 2; prime <= lastPrime; prime++) {
    if (knownPrimes[prime]) {
      const firstMultiple = Math.max(start + ((prime - (start % prime)) % prime), prime ** 2);
      for (let multiple = firstMultiple; multiple <= end; multiple += prime) {
        isPrime[multiple - start] = false;
      }
      for (let multiple = prime ** 2; multiple <= lastPrime; multiple += prime) {
        knownPrimes[multiple] = false;
      }
    }
  }

  let totalPrimes = 0;
  for (let i = 0; i < length; i++) {
    if (isPrime[i]) {
      totalPrimes++;
    }
  }
  return totalPrimes;
}

/** TotalWaysToSum
 * 	@param
 * 	@return
 */

/**
 * @param {SumData} data
 * @returns {number} Distinct ways to reach the target with unlimited uses of each coin.
 */
export function totalWaysToSumII([target, values]) {
  const coins = [...new Set(values)].sort((a, b) => b - a);
  /** @type {Map<string, number>} */
  const counts = new Map();

  /**
   * @param {number} remaining
   * @param {number} start Index of the largest coin still allowed.
   * @returns {number}
   */
  function countWays(remaining, start) {
    if (remaining === 0) return 1;

    // The same remainder can have different answers when different coins are allowed.
    const key = `${remaining},${start}`;
    const cached = counts.get(key);
    if (cached !== undefined) return cached;

    let ways = 0;
    for (let i = start; i < coins.length; i++) {
      const coin = coins[i];
      // Passing i keeps this coin and all smaller ones available on this branch.
      if (coin <= remaining) ways += countWays(remaining - coin, i);
    }
    counts.set(key, ways);
    return ways;
  }

  return countWays(target, 0);
}

/** UniquePathsInAGridI
 * 	@param
 * 	@return
 */

/** UniquePathsInAGridII
 * 	@param
 * 	@return
 */
