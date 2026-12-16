import { spawnSync } from 'node:child_process';

// Report every category even when an earlier check found issues.
const failed = [];
for (const task of ['lint', 'typecheck', 'format:check']) {
  const result = spawnSync(process.execPath, [process.env.npm_execpath, 'run', task], { stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) failed.push(task);
}
if (failed.length) {
  console.error('Checks with findings:', failed.join(', '));
  process.exitCode = 1;
}
