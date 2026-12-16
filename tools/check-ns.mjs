import { existsSync } from 'node:fs';

if (!existsSync(new URL('../NetscriptDefinitions.d.ts', import.meta.url))) {
  throw new Error('Missing NetscriptDefinitions.d.ts. Sync the Bitburner definitions first (see README.md).');
}
