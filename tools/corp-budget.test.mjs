import assert from 'node:assert/strict';
import test from 'node:test';
import { main } from '../src/corp-automator.js';

// Two divisions, each requesting 90 units at $2 per city over ten seconds.
async function cycle(args, exporting = false) {
  const stop = new Error('end of cycle');
  const orders = new Map();
  const routes = [];
  let snapshot;
  const noop = () => {};
  const corporation = {
    hasCorporation: () => true,
    hasUnlock: (name) => name === 'Warehouse API' || (exporting && name === 'Export'),
    getCorporation: () => ({ funds: 1000, divisions: ['A', 'B'] }),
    getDivision: () => ({ cities: exporting ? ['East', 'West'] : ['East'] }),
    hasWarehouse: () => true,
    getWarehouse: () => ({ size: 100, sizeUsed: 0 }),
    getIndustryData: () => ({ hardwareFactor: 1, requiredMaterials: {} }),
    getMaterialData: () => ({ size: 1 }),
    getMaterial: () => ({ stored: 0, marketPrice: 2, exports: [] }),
    buyMaterial: (division, city, name, rate) => {
      if (name === 'Hardware') orders.set(division, rate);
    },
    sellMaterial: noop,
    exportMaterial: (...values) => routes.push(values.at(-1)),
  };
  await assert.rejects(
    main({
      args: [...args, '--telemetry'],
      corporation,
      getScriptName: () => 'corp-automator.js',
      ps: () => [],
      disableLog: noop,
      print: (message) => assert.doesNotMatch(message, /Could not/),
      read: () => '',
      write: (_, data) => {
        snapshot = JSON.parse(data);
      },
      sleep: async () => {
        throw stop;
      },
    }),
    stop,
  );
  return { rates: [...orders.values()], routes, snapshot };
}

test('default orders are unchanged and the shared cap scales both divisions', async () => {
  assert.deepEqual((await cycle([])).rates, [9, 9]);
  const limited = await cycle(['--boost-budget', '1.8e2']);
  assert.deepEqual(limited.rates, [4.5, 4.5]);
  assert.equal(limited.snapshot.boostBudget.planned, 180);
  assert.equal(limited.snapshot.divisions[0].plannedBoostPurchaseCostRate, 9);
});

test('reserve constrains the budget and associated export routes', async () => {
  const limited = await cycle(['--boost-budget', 300, '--cash-reserve', 820], true);
  assert.deepEqual(limited.rates, [4.5, 4.5]);
  assert.deepEqual(limited.routes, [2.25, 2.25]);
  assert.deepEqual((await cycle(['--cash-reserve', 1100])).rates, [0, 0]);
  assert.deepEqual((await cycle(['--boost-budget', 0])).rates, [0, 0]);
});

test('reject malformed limits before replacing an existing instance', async () => {
  for (const args of [
    ['--boost-budget'],
    ['--cash-reserve', -1],
    ['--boost-budget=0'],
    ['--boost-budget', 5, '--boost-budget', 6],
  ]) {
    let message;
    await main({
      args,
      tprint: (text) => {
        message = text;
      },
    });
    assert.match(message, /ERROR/);
  }
});
