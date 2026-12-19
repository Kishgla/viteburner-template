import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadConfigFromFile } from 'vite';

test('Vite loads the dev server config and preserves Viteburner sync settings', async () => {
  const root = fileURLToPath(new URL('../', import.meta.url));
  const loaded = await loadConfigFromFile({ command: 'serve', mode: 'development' }, undefined, root);
  assert.ok(loaded, 'Vite should find the project config');
  const { watch, download } = loaded.config.viteburner;
  assert.ok(watch.some(({ pattern, transform }) => pattern === 'src/**/*.{js,ts}' && transform));
  assert.equal(download.location('contract-solvers.js'), 'src/contract-solvers.js');
  assert.equal(download.location('/darknet/inventory.json'), null);
  assert.equal(download.location('stock-influence/example.txt'), null);
});
