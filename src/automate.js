import { previewPlan } from './contract-preview-plan.js';

/**
 * run automate.js starts missing services on home in order. Once the scheduler is
 * running, leave room for a read-only preview when this launcher exits.
 * Keep the terminal visible for the Matrix background's first launch.
 * @param {NS} ns
 */
export async function main(ns) {
  const host = 'home';
  const scheduler = 'dynamic-hack-scheduler.js';

  const scripts = [
    { file: scheduler, args: ['--xp'] },
    { file: 'hacknet-automator.js', args: [] },
    { file: 'purchase-servers.js', args: [] },
    { file: 'gang-manager.js', args: [] },
    { file: 'Stock-trader.js', args: [] },
    { file: 'bitnode-progress.js', args: [] },
    { file: 'darknet-agent.js', args: [], requires: 'DarkscapeNavigator.exe' },
    {
      file: 'lib/matrix-bg.js',
      args: ['-c', 116, '-S', 120, '-b', 2, '-o', 50, '--no-pause', '--init-color', 0, '-d', 50],
    },
  ];

  const processes = ns.ps(host);
  const launcherThreads = processes.find(({ pid }) => pid === ns.pid)?.threads ?? 0;
  const launcherRam = launcherThreads * ns.ramOverride();
  let previewRam = 0;
  let started = 0;
  let alreadyRunning = 0;
  let deferred = 0;
  let locked = 0;
  let failed = 0;

  for (const script of scripts) {
    // Treat the script as running regardless of arguments.
    const existing = processes.find((process) => process.filename === script.file);

    if (existing) {
      if (script.file === scheduler) previewRam = previewPlan(ns).ram;
      ns.tprint(`SKIP  ${script.file} is already running (PID ${existing.pid})`);
      alreadyRunning++;
      continue;
    }

    if (!ns.fileExists(script.file, host)) {
      ns.tprint(`ERROR ${script.file} does not exist on ${host}`);
      failed++;
      continue;
    }

    if (script.requires && !ns.fileExists(script.requires, host)) {
      ns.tprint(
        `SKIP  ${script.file} is locked. Purchase ${script.requires} through your TOR router and rerun automate.js.`,
      );
      locked++;
      continue;
    }

    const requiredRam = ns.getScriptRam(script.file, host);
    const freeRam = Math.round((ns.getServerMaxRam(host) - ns.getServerUsedRam(host)) * 100) / 100;

    if (requiredRam > freeRam) {
      ns.tprint(
        `ERROR Cannot start ${script.file}: ` +
          `requires ${ns.format.ram(requiredRam)}, ` +
          `${ns.format.ram(freeRam)} available`,
      );
      failed++;
      continue;
    }

    // Launches must fit right now. The preview can also use this launcher's RAM later.
    const freeAfterExit = Math.round((freeRam - requiredRam + launcherRam) * 100) / 100;
    if (freeAfterExit < previewRam) {
      ns.tprint(`SKIP  ${script.file} to keep ${ns.format.ram(previewRam)} available for contract previews.`);
      deferred++;
      continue;
    }

    const pid = ns.exec(script.file, host, 1, ...script.args);

    if (pid === 0) {
      ns.tprint(`ERROR Failed to start ${script.file}`);
      failed++;
    } else {
      if (script.file === scheduler) previewRam = previewPlan(ns).ram;
      ns.tprint(`START ${script.file} (PID ${pid})`);
      started++;
    }
  }

  ns.tprint(
    `Automation complete: ${started} started, ` +
      (deferred ? `${deferred} skipped for previews, ` : '') +
      (locked ? `${locked} locked, ` : '') +
      `${alreadyRunning} already running, ${failed} failed.`,
  );
}
