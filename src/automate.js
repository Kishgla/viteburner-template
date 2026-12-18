/** @param {NS} ns */
export async function main(ns) {
  const host = "home";

  const scripts = [
    { file: "dynamic-hack-scheduler.js", args: ["--xp"] },
    { file: "hacknet-automator.js", args: [] },
    { file: "purchase-servers.js", args: [] },
    { file: "gang-manager.js", args: [] },
    { file: "Stock-trader.js", args: [] },
    { file: "bitnode-progress.js", args: [] },
    { file: "darknet-agent.js", args: [] },
  ];

  const processes = ns.ps(host);
  let started = 0;
  let alreadyRunning = 0;
  let failed = 0;

  for (const script of scripts) {
    // Treat the script as running regardless of arguments.
    const existing = processes.find((process) => process.filename === script.file);

    if (existing) {
      ns.tprint(
        `SKIP  ${script.file} is already running (PID ${existing.pid})`
      );
      alreadyRunning++;
      continue;
    }

    if (!ns.fileExists(script.file, host)) {
      ns.tprint(`ERROR ${script.file} does not exist on ${host}`);
      failed++;
      continue;
    }

    const requiredRam = ns.getScriptRam(script.file, host);
    const freeRam =
      ns.getServerMaxRam(host) - ns.getServerUsedRam(host);

    if (requiredRam > freeRam) {
      ns.tprint(
        `ERROR Cannot start ${script.file}: ` +
        `requires ${ns.format.ram(requiredRam)}, ` +
        `${ns.format.ram(freeRam)} available`
      );
      failed++;
      continue;
    }

    const pid = ns.exec(script.file, host, 1, ...script.args);

    if (pid === 0) {
      ns.tprint(`ERROR Failed to start ${script.file}`);
      failed++;
    } else {
      ns.tprint(`START ${script.file} (PID ${pid})`);
      started++;
    }
  }

  ns.tprint(
    `Automation complete: ${started} started, ` +
    `${alreadyRunning} already running, ${failed} failed.`
  );
}