export const FULL_SCANNER = 'contract-solvers.js';
export const DISCOVERY = 'contract-preview.js';
export const CHECKER = 'contract-preview-check.js';
export const PREVIEW_FILES = [FULL_SCANNER, DISCOVERY, CHECKER];

/**
 * Use the smaller read-only pair when installed. A zero-delay spawn releases
 * discovery's RAM immediately, so the checker must fit in the same space.
 * @param {NS} ns
 */
export function previewPlan(ns) {
  /** @param {string} file */
  const cost = (file) => (ns.fileExists(file, 'home') ? ns.getScriptRam(file, 'home') : 0);
  const full = cost(FULL_SCANNER);
  const discovery = cost(DISCOVERY);
  const checker = cost(CHECKER);
  if (checker > 0 && checker <= discovery && discovery < full) return { file: DISCOVERY, ram: discovery };
  return { file: FULL_SCANNER, ram: full };
}
