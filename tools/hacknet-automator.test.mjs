import assert from 'node:assert/strict';
import test from 'node:test';
import { main } from '../src/hacknet-automator.js';

function fixture({ nodes = 1, cash = 10_000, earned = 0, spent = 100, costs = { level: 25 } } = {}) {
  const ledger = { hacknet: earned, hacknet_expenses: -spent };
  const purchases = [];
  const stop = new Error('end of round');
  function buy(kind) {
    const price = costs[kind];
    assert.ok(price > 0 && price <= cash);
    cash -= price;
    ledger.hacknet_expenses -= price;
    purchases.push(kind);
    return kind === 'node' ? nodes++ : true;
  }
  const ns = {
    getServerMoneyAvailable(host) {
      assert.equal(host, 'home');
      return cash;
    },
    getMoneySources: () => ({
      sinceInstall: { ...ledger, hacking: 1e9 },
      sinceStart: { hacknet: 1e9, hacknet_expenses: 0 },
    }),
    hacknet: {
      numNodes: () => nodes,
      getNodeStats: () => ({ level: 1, ram: 1, cores: 1, totalProduction: 1e9 }),
      getPurchaseNodeCost: () => costs.node ?? Infinity,
      getLevelUpgradeCost: () => costs.level ?? Infinity,
      getRamUpgradeCost: () => costs.ram ?? Infinity,
      getCoreUpgradeCost: () => costs.core ?? Infinity,
      purchaseNode: () => buy('node'),
      upgradeLevel: () => buy('level'),
      upgradeRam: () => buy('ram'),
      upgradeCore: () => buy('core'),
    },
    print() {},
  };
  async function run(rounds = 1, afterRound = () => {}) {
    let round = 0;
    ns.sleep = async (ms) => {
      assert.ok(ms > 0);
      afterRound(++round);
      if (round === rounds) throw stop;
    };
    await assert.rejects(main(ns), stop);
  }
  return { ns, ledger, purchases, run };
}

test('buys one affordable starter and waits for its cost plus the first upgrade', async () => {
  const { ledger, purchases, run } = fixture({ nodes: 0, spent: 0, cash: 500, costs: { node: 100, level: 25 } });
  const earnings = [0, 90, 100, 124.99, 125];
  await run(earnings.length, (round) => {
    assert.deepEqual(purchases, round === earnings.length ? ['node', 'level'] : ['node']);
    if (round < earnings.length) ledger.hacknet = earnings[round];
  });
});

test('only the starter can use the entire cash balance', async () => {
  const { purchases, run } = fixture({ nodes: 0, spent: 0, cash: 100, costs: { node: 100 } });
  await run(2);
  assert.deepEqual(purchases, ['node']);
});

test('waits when the first node costs more than available cash', async () => {
  const { purchases, run } = fixture({ nodes: 0, spent: 0, cash: 99, costs: { node: 100 } });
  await run();
  assert.deepEqual(purchases, []);
});

for (const kind of ['level', 'ram', 'core', 'node']) {
  test(`${kind} purchases cannot reuse earnings within a round or after restarting`, async () => {
    const { purchases, ledger, run } = fixture({ earned: 150, costs: { [kind]: 25 } });
    await run();
    assert.deepEqual(purchases, [kind, kind]);
    assert.equal(ledger.hacknet_expenses, -150);
    await run();
    assert.equal(purchases.length, 2);
  });
}

test('manual spending counts against earnings even when other income is high', async () => {
  const { ledger, purchases, run } = fixture({ earned: 124 });
  await run(3, (round) => {
    if (round === 1) {
      ledger.hacknet_expenses -= 50;
      ledger.hacknet = 150;
    }
    if (round === 2) ledger.hacknet = 175;
    assert.equal(purchases.length, round === 3 ? 1 : 0);
  });
});

test('the existing 10% cash limit still caps a profitable round', async () => {
  const { purchases, run } = fixture({ cash: 500, earned: 1e6 });
  await run();
  assert.equal(purchases.length, 2);
});

test('a failed purchase yields before retrying and spends nothing', async () => {
  const { ns, ledger, run } = fixture({ earned: 125 });
  let attempts = 0;
  ns.hacknet.upgradeLevel = () => {
    assert.equal(++attempts, 1);
    return false;
  };
  await run();
  assert.equal(attempts, 1);
  assert.equal(ledger.hacknet_expenses, -100);
});
