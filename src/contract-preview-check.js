import { createAnswerChecker, reportPreview } from './contract-solvers.js';

/**
 * Second half of contract-preview.js --preview. Only reads tries and inputs.
 * @param {NS} ns
 */
export async function main(ns) {
  const [flag, payload] = ns.args;
  if (flag !== '--preview' || typeof payload !== 'string') return;
  const { candidates, found, errors } = JSON.parse(payload);
  const prepareAnswer = createAnswerChecker();
  let ready = 0;
  for (const { host, file, type } of candidates) {
    try {
      const tries = ns.codingcontract.getNumTriesRemaining(file, host);
      if (!Number.isInteger(tries) || tries <= 0) continue;
      await prepareAnswer({ type, data: ns.codingcontract.getData(file, host) });
      ready++;
    } catch {
      // A failed check or a contract that disappeared between stages stays unresolved.
    }
  }
  reportPreview(ns, ready, found - ready, errors);
}
