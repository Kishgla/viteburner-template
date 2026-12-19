// From the project root, run: node --watch tools/check-subarray.mjs
import { checkSubarray } from '../src/contract-solvers.js';

for (const { input, expected, actual } of checkSubarray()) {
  const passed = actual === expected;
  console.log(`${passed ? 'PASS' : 'FAIL'} [${input.join(', ')}] expected ${expected}, got ${actual}`);
  if (!passed) process.exitCode = 1;
}
