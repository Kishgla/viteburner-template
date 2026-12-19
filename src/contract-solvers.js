/**
 * Usage: run contract-solvers.js
 * Scan once from home. Print the first contract without a tested solver and exit.
 * Preview graph answers for manual submission and stop without spending a graph attempt.
 * Automatically submit tested subarray answers. A rejection costs one attempt and stops the scan.
 * Use `node --watch tools/check-subarray.mjs` to test edits without spending tries.
 * @param {NS} ns
 */
export async function main(ns) {
  await scanContracts(ns);
}

const SUBARRAY = 'Subarray with Maximum Sum';
const GRAPH = 'Proper 2-Coloring of a Graph';

/** @typedef {[number, [number, number][]]} GraphData */

/** The compact name is retained for callers of the original registry. */
export const SOLVERS = Object.freeze({
  [SUBARRAY]: subarrayWithMaximumSum,
  SubarrayWithMaximumSum: subarrayWithMaximumSum,
  [GRAPH]: proper2ColoringOfAGraph,
});

/**
 * @param {string} type
 * @returns {type is keyof typeof SOLVERS}
 */
export function hasSolver(type) {
  return Object.hasOwn(SOLVERS, type);
}

/**
 * @param {number[] | GraphData} data
 * @returns {data is GraphData}
 */
function isGraphData(data) {
  return data.length === 2 && Array.isArray(data[1]);
}

/**
 * @param {string} type
 * @param {number[] | GraphData} data
 * @param {Pick<NS, 'print'>} [ns]
 */
export async function solveContract(type, data, ns) {
  if (!hasSolver(type)) return null;
  try {
    if (type === GRAPH) return isGraphData(data) ? await SOLVERS[type](data) : null;
    return isGraphData(data) ? null : await SOLVERS[type](data);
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

/**
 * The Set iterator visits newly added hosts in insertion order and ignores duplicates.
 * @param {NS} ns
 * @param {typeof subarrayWithMaximumSum} [solve] Substitute a fixture for local scanner tests.
 */
export async function scanContracts(ns, solve = SOLVERS[SUBARRAY]) {
  const hosts = new Set(['home']);
  let location = 'home';
  let details = '';
  let solved = 0;
  try {
    for (const host of hosts) {
      location = host;
      for (const file of ns.ls(host, '.cct')) {
        if (!file.endsWith('.cct')) continue;
        location = `${host} / ${file}`;
        const contract = ns.codingcontract.getContract(file, host);
        const tries = contract.numTriesRemaining();
        details = describeContract(contract, tries);
        // Registration alone never grants permission to spend a try.
        if (contract.type === GRAPH) {
          const answer = await solveContract(contract.type, contract.data, ns);
          if (answer === null) throw new Error('Graph solver failed. No attempt made.');
          ns.tprint(`Preview for manual submission at ${location}\n${details}\nCandidate: ${JSON.stringify(answer)}`);
          return;
        }
        if (contract.type !== SUBARRAY) {
          ns.tprint(`No tested solver for ${location}\n${details}`);
          return;
        }
        if (!Number.isInteger(tries) || tries <= 0) throw new Error('No tries remaining.');
        if (solved === 0) {
          const checks = checkSubarray(solve);
          if (!checks.length) throw new Error('No solver checks available. No attempt made.');
          const failed = checks.find(({ expected, actual }) => actual !== expected);
          if (failed) {
            throw new Error(
              `Solver check failed on [${failed.input}]. Expected ${failed.expected}, got ${failed.actual}. No attempt made.`,
            );
          }
        }
        const answer = await solve([...contract.data]);
        if (!Number.isSafeInteger(answer)) throw new Error('Invalid solver answer. No attempt made.');
        const reward = contract.submit(answer);
        if (!reward) {
          try {
            details = describeContract(contract, contract.numTriesRemaining());
          } catch {
            // The contract can disappear after the last attempt.
            details = describeContract(contract, 'unavailable after submission');
          }
          throw new Error(`Answer ${answer} rejected. Stopping without retry.`);
        }
        ns.tprint(`Solved ${location} (${contract.type}). Reward: ${reward}`);
        solved++;
        details = '';
        location = host;
      }
      for (const neighbor of ns.scan(host)) hosts.add(neighbor);
    }
    ns.tprint(solved ? `Scan complete. Solved ${solved}.` : 'Scan complete. No coding contracts found.');
  } catch (error) {
    const message = `Stopped at ${location}: ${error}`;
    ns.tprint(details ? `${message}\n${details}` : message);
    ns.alert(message);
  }
}

/**
 * @param {import('@ns').CodingContractObject} contract
 * @param {number | string} tries
 */
function describeContract(contract, tries) {
  const { type, description, data } = contract;
  const input = typeof data === 'bigint' ? String(data) : JSON.stringify(data);
  return `Type: ${type}\nTries remaining: ${tries}\n${description}\nInput: ${input}`;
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

/** EncryptionIIVigenereCipher
 * 	@param
 * 	@return
 */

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

/** MinimumPathSumInATriangle
 * 	@param
 * 	@return
 */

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
      for (let current = start; current < end; current++) {
        subSum += array[current];
      }
      if (subSum > largestSum) largestSum = subSum;
    }
  }
  //ns.tprint(`Largest sum = ${largestSum}`);
  return largestSum;
}

/** TotalWaysToSum
 * 	@param
 * 	@return
 */

/** TotalWaysToSumII
 * 	@param
 * 	@return
 */

/** UniquePathsInAGridI
 * 	@param
 * 	@return
 */

/** UniquePathsInAGridII
 * 	@param
 * 	@return
 */
