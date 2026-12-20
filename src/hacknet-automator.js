const CASH_FRACTION = 0.1;

/**
 * @param {number} cash
 * @param {{hacknet: number, hacknet_expenses: number}} sources
 */
function reinvestmentBudget(cash, sources) {
  // The game records expenses as negative amounts, including the starter node.
  const unspent = sources.hacknet - Math.abs(sources.hacknet_expenses);
  return Math.max(0, Math.min(unspent, cash * CASH_FRACTION));
}

/**
 * @param {number} level
 * @param {number} ram
 * @param {number} cores
 */
function estimateProduction(level, ram, cores) {
  const ramMult = Math.pow(1.035, ram - 1);
  const coreMult = 1 + (cores - 1) / 5;
  return level * ramMult * coreMult;
}

/**
 * @param {NS} ns
 * @param {number} i
 */
function getBestUpgradeForNode(ns, i) {
  const { level, ram, cores } = ns.hacknet.getNodeStats(i);
  const currentProd = estimateProduction(level, ram, cores);
  const options = [
    {
      cost: ns.hacknet.getLevelUpgradeCost(i, 1),
      gain: estimateProduction(level + 1, ram, cores) - currentProd,
      buy: () => ns.hacknet.upgradeLevel(i, 1),
    },
    {
      cost: ns.hacknet.getRamUpgradeCost(i, 1),
      gain: estimateProduction(level, ram + 1, cores) - currentProd,
      buy: () => ns.hacknet.upgradeRam(i, 1),
    },
    {
      cost: ns.hacknet.getCoreUpgradeCost(i, 1),
      gain: estimateProduction(level, ram, cores + 1) - currentProd,
      buy: () => ns.hacknet.upgradeCore(i, 1),
    },
  ];
  return options.reduce((best, option) => (option.gain / option.cost > best.gain / best.cost ? option : best));
}

/** @param {NS} ns */
function getBestHacknetUpgrade(ns) {
  const numNodes = ns.hacknet.numNodes();
  let best = null;
  for (let i = 0; i < numNodes; i++) {
    const upgrade = getBestUpgradeForNode(ns, i);
    if (!best || upgrade.gain / upgrade.cost > best.gain / best.cost) best = upgrade;
  }

  const node = {
    cost: ns.hacknet.getPurchaseNodeCost(),
    gain: estimateProduction(1, 1, 1),
    buy: () => ns.hacknet.purchaseNode() !== -1,
  };
  return !best || node.gain / node.cost > best.gain / best.cost ? node : best;
}

/**
 * Run hacknet-automator.js to buy one starter node, then reinvest only Hacknet
 * cash earnings left after all Hacknet expenses since the last augmentation install.
 * @param {NS} ns
 */
export async function main(ns) {
  while (true) {
    const cash = ns.getServerMoneyAvailable('home');
    const starter = ns.hacknet.numNodes() === 0;
    let budget = starter ? cash : reinvestmentBudget(cash, ns.getMoneySources().sinceInstall);

    while (budget > 0) {
      const upgrade = getBestHacknetUpgrade(ns);
      if (!(upgrade.cost > 0 && upgrade.cost <= budget)) break;
      if (!upgrade.buy()) {
        ns.print(`ERROR Hacknet purchase failed. Budget $${budget.toFixed(2)}, cost $${upgrade.cost.toFixed(2)}.`);
        break;
      }
      if (starter) break;
      budget -= upgrade.cost;
    }
    await ns.sleep(1000);
  }
}
