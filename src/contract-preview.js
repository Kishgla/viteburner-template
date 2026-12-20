import { findContracts, hasGameSolver, reportPreview } from './contract-solvers.js';

/**
 * run contract-preview.js --preview
 * Read types first, then replace this process with the checker so their RAM costs never overlap.
 * Only pass locations and types of candidates, never prompts or contract data.
 * @param {NS} ns
 */
export async function main(ns) {
  if (ns.args.length !== 1 || ns.args[0] !== '--preview') return;
  /** @type {string[]} */
  const hostErrors = [];
  const candidates = [];
  let found = 0;
  for (const { host, file } of findContracts(ns, hostErrors)) {
    found++;
    try {
      const type = ns.codingcontract.getContractType(file, host);
      if (hasGameSolver(type)) candidates.push({ host, file, type });
    } catch {
      // An unreadable contract still contributes to the unresolved count.
    }
  }
  const errors = hostErrors.length;
  if (!candidates.length) return reportPreview(ns, 0, found, errors);
  const payload = JSON.stringify({ candidates, found, errors });
  ns.spawn('contract-preview-check.js', { threads: 1, spawnDelay: 0 }, '--preview', payload);
}
