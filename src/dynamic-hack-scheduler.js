/**
 * Dynamic hack scheduler
 *
 * Start on home with tracking port 20:
 *   run dynamic-hack-scheduler.js 20
 *
 * Relaunch with the full desired configuration, for example:
 *   run dynamic-hack-scheduler.js 19 --xp --share --status-interval=500
 * Omitted flags revert to defaults. Omit the port (1-20) to disable tracking.
 * Unchanged options keep the current PID. Changed options start a new owner
 * that recovers live prep and batch workers. Reopen the tail on the new PID.
 * The previous port retains its last snapshot and stops receiving updates.
 *
 * Every ten minutes the owner runs a read-only contract preview on home.
 * This spends no tries. A busy scanner skips that interval. Short jobs due
 * to land during a preview leave room on home. A preview can reclaim tagged
 * home XP and share jobs and wait up to five seconds for free RAM.
 * A failed launch or persistent RAM shortage triggers a warning toast.
 *
 * The tail window displays a fixed-width dashboard every two seconds with each
 * target's state, pipeline depth, active prep kind, and next landing time. Target
 * order remains stable, and the latest dispatch failure stays visible until a
 * newer failure replaces it. Detailed job IDs and worker allocations remain in
 * the tracking snapshot and the one-shot report:
 *   run test-scripts/batch-tracking-report.js 20
 *
 * Options:
 *   -h, --help           Show usage and examples without changing the running scheduler.
 *   --version            Print the installed version without changing the running scheduler.
 *   --status-interval=N  Dashboard refresh interval in milliseconds (minimum 250).
 *   --event-only         Disable dashboard refreshes and retain event logging.
 *   --share              Use spare RAM for faction reputation via share.js.
 *   --xp                 Grow joesguns for XP, falling back to n00dles when eligible.
 *
 * The tracking snapshot remains active in dashboard and event-only modes. It
 * contains batches, prep jobs, allocations, target status, the latest failure,
 * dashboard settings, and the 50 most recent dispatch attempts. Both overflow modes yield
 * to prep and pipeline refills. With both flags, share can use all spare RAM until
 * XP is available, then gets up to half per host (whole threads). XP gets the rest.
 * Stop any legacy shareRam.js loop first.
 *
 * Stop the owner with:
 *   kill <PID>
 *
 * Delayed workers are intentionally left running. Use global-killall.js only if
 * all other work should also stop.
 *
 * Operational test:
 *   run test-scripts/part-7-test.js [target] [port=20] [timeout=180000]
 *
 * The test restarts the scheduler, creates a temporary prep condition, applies
 * RAM pressure, injects a launch failure, validates singleton recovery, removes
 * the fault flag, and restores a normal scheduler before exiting.
 *
 * --test-fail-exec-after=N is test-only fault injection. Do not use it during
 * normal scheduling.
 *
 * @param {NS} ns
 */
import {
  getAllServerNames,
  getServerObjects,
  updateTargetFlags,
  refreshServers,
  countAvailablePortOpeners,
  runAvailablePortOpeners,
} from './helpers.js';
import { PREVIEW_FILES, previewPlan } from './contract-preview-plan.js';

/*******************************************************************************\
|* Stock Influence Integration                                                 *|
\*******************************************************************************/

function getStockInfluence(ns, targetName) {
  try {
    // Map server names to stock symbols (you'll need to customize this mapping)
    const serverToStock = {
      foodnstuff: 'FNS',
      'sigma-cosmetics': 'SGC',
      joesguns: 'JGN',
      'nectar-net': 'NWTR',
      'hong-fang-tea': 'HFT',
      'harakiri-sushi': 'HRKS',
      // Add more mappings as needed
    };

    const stockSymbol = serverToStock[targetName];
    if (!stockSymbol) return null;

    const influenceFile = `/stock-influence/${stockSymbol}.txt`;
    if (!ns.fileExists(influenceFile)) return null;

    const content = ns.read(influenceFile);
    if (!content) return null;

    const instructions = JSON.parse(content);
    const age = Date.now() - instructions.timestamp;

    // Instructions expire after 5 minutes
    if (age > 300000) return null;

    return instructions.direction; // 'up' or 'down'
  } catch {
    return null;
  }
}

/*******************************************************************************\
|* Config                                                                      *|
\*******************************************************************************/

const WEAKEN = 'weaken.js';
const GROW = 'grow.js';
const HACK = 'hack.js';
// Increment whenever a deployed scheduler must replace an already-running copy.
export const SINGLETON_VERSION = 15;
const CONTRACT_PREVIEW_INTERVAL = 600_000;
const CONTRACT_PREVIEW_GRACE = 5_000;
const VERSION_ARG = '--scheduler-version=';
const EXEC_FAILURE_ARG = '--test-fail-exec-after=';
const STATUS_INTERVAL_ARG = '--status-interval=';
const EVENT_ONLY_ARG = '--event-only';
const SHARE = 'share.js';
const SHARE_JOB_PREFIX = 'scheduler-share-';
const XP_ARG = '--xp';
const DEFAULT_STATUS_INTERVAL = 2_000;
const MIN_STATUS_INTERVAL = 250;
const XP_TARGETS = ['joesguns', 'n00dles'];

const SECURITY_BUFFER = 5; // how close to min-sec before we say "prepped"
const FUNDING_THRESHOLD = 0.95; // how close to moneyMax before we say "funded"

// Batch timing
const STEP_PAD = 120; // ms padding between steps within the same batch
const CHAIN_SPACER = 200; // ms spacing between *landing times* of consecutive batches on same target
const PIPELINE = 6; // how many overlapping batches we try to keep in-flight per target

// Batch sizing
const STEAL_FRAC = 0.08; // steal ~8% per batch – stable and RAM friendly
const HOME_RAM_FRACTION = 0.8; // cap how much of home we use

// ANSI Colors for tprint
const RED = '\u001b[31m';
const YELLOW = '\u001b[33m';
const RESET = '\u001b[0m';

let idSequence = 0;

/*******************************************************************************\
|* Small utilities                                                             *|
\*******************************************************************************/

function sortWorkers(workers) {
  return [...workers].sort((a, b) => b.data.maxRam - b.data.ramUsed - (a.data.maxRam - a.data.ramUsed));
}

function schedulerVersion(args) {
  const marker = args.find((arg) => String(arg).startsWith(VERSION_ARG));
  if (marker === undefined) return 0;
  const version = Number(String(marker).slice(VERSION_ARG.length));
  return Number.isInteger(version) ? version : 0;
}

/**
 * Bootstrap a version-tagged singleton and replace incompatible owners without
 * touching their worker processes. Returns ownership details only for the persistent owner.
 * @param {NS} ns
 * @param {ReturnType<typeof schedulerOptions>} options
 */
function claimSchedulerSingleton(ns, options) {
  const scriptName = ns.getScriptName();
  const currentVersion = schedulerVersion(ns.args);
  const schedulers = getAllServerNames(ns, false).flatMap((host) =>
    ns
      .ps(host)
      .filter((process) => process.filename === scriptName && process.pid !== ns.pid)
      .map((process) => ({ host, ...process, version: schedulerVersion(process.args) })),
  );

  const newerOwner = schedulers.find((process) => process.version > SINGLETON_VERSION);
  if (newerOwner) {
    ns.tprint(`${scriptName}: newer scheduler v${newerOwner.version} is already running as PID ${newerOwner.pid}.`);
    return false;
  }

  const currentOwner = schedulers.find((process) => process.version === SINGLETON_VERSION);
  const previous = currentOwner && schedulerOptions(currentOwner.args);
  if (previous && JSON.stringify(previous) === JSON.stringify(options)) {
    ns.tprint(`${scriptName}: scheduler v${SINGLETON_VERSION} is already running as PID ${currentOwner.pid}.`);
    return false;
  }

  if (currentVersion === 0) {
    // Only this untagged launcher calls spawn. The tagged owner never needs its RAM.
    const ramOverride = ns.getScriptRam(scriptName) - ns.getFunctionRamCost('spawn');
    ns.spawn(scriptName, { threads: 1, spawnDelay: 0, ramOverride }, ...ns.args, `${VERSION_ARG}${SINGLETON_VERSION}`);
    return false;
  }

  // A newer concurrent launch takes precedence. Never dispatch alongside a live owner.
  if (schedulers.some((p) => p.version === currentVersion && p.pid > ns.pid)) return false;
  for (const process of schedulers) {
    if (!ns.kill(process.pid) && ns.isRunning(process.pid)) {
      ns.tprint(`${scriptName}: could not replace PID ${process.pid}.`);
      return false;
    }
  }
  if (schedulers.length) ns.tprint(`Scheduler v${SINGLETON_VERSION} replaced previous scheduler. New PID ${ns.pid}.`);
  return {
    rebalance:
      schedulers.length > 0 &&
      (previous?.xpEnabled !== options.xpEnabled || previous?.shareEnabled !== options.shareEnabled),
  };
}

/** The scanner can use all free home RAM, including the reserve kept for non-worker scripts.
 * @param {NS} ns
 * @param {ReturnType<NS['ps']>} processes
 * @param {number} required
 */
function makePreviewRoom(ns, processes, required) {
  const { maxRam, ramUsed } = ns.getServer('home');
  let free = maxRam - ramUsed;
  if (free >= required) return free;

  // Stop as few workers as possible, and none if even all of them couldn't free enough.
  const overflow = processes
    .filter(overflowMode)
    .map(({ pid, filename, threads }) => ({ pid, ram: threads * ns.getScriptRam(filename, 'home') }))
    .sort((a, b) => b.ram - a.ram);
  let reclaimable = overflow.reduce((sum, worker) => sum + worker.ram, 0);
  for (const { pid, ram } of overflow) {
    if (free >= required || free + reclaimable < required) break;
    ns.kill(pid);
    reclaimable -= ram;
    free = maxRam - ns.getServer('home').ramUsed;
  }
  return free;
}

/** Returns false only while waiting for RAM. Never retry an exec within the same interval.
 * @param {NS} ns
 * @param {boolean} eventOnly
 * @param {boolean} canWait
 */
function launchContractPreview(ns, eventOnly, canWait) {
  let reason = 'launch failed';
  let detail = '';
  try {
    const processes = ns.ps('home');
    if (processes.some((process) => PREVIEW_FILES.includes(process.filename))) return true;
    const { file, ram: required } = previewPlan(ns);
    if (!required) {
      reason = 'scanner unavailable';
    } else {
      const free = makePreviewRoom(ns, processes, required);
      if (free < required) {
        if (canWait) return false;
        reason = `insufficient RAM (${free.toFixed(2)} GiB free, ${required.toFixed(2)} GiB needed)`;
      } else if (ns.exec(file, 'home', 1, '--preview')) {
        return true;
      }
    }
  } catch (error) {
    detail = ` ${error}`;
  }
  const message = `Contract preview skipped on home: ${reason}.`;
  ns.toast(message, 'warning', 5_000);
  if (eventOnly) ns.print(`WARN: ${message}${detail}`);
  return true;
}

function times(ns, target) {
  return {
    h: ns.getHackTime(target),
    g: ns.getGrowTime(target),
    w: ns.getWeakenTime(target),
  };
}

/** Create a process-unique ID. The sequence prevents collisions within one tick. */
function createJobId(ns, kind, targetName) {
  idSequence += 1;
  const safeTarget = targetName.replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${kind}-${safeTarget}-${Date.now().toString(36)}-${ns.pid}-${idSequence}`;
}

const SCRIPT_LIST = [WEAKEN, GROW, HACK];
function ensureScripts(ns, host) {
  const missing = SCRIPT_LIST.filter((s) => !ns.fileExists(s, host));
  if (missing.length) {
    const ok = ns.scp(missing, host, 'home');
    if (!ok) {
      ns.tprint(`${RED}⚠️ Failed to copy ${missing.join(', ')} to ${host}${RESET}`);
      return false;
    }
  }
  return true;
}

/**
 * @param {NS} ns
 * @param {string} host
 * @param {number} [reserve] Space needed on home for a scheduled preview.
 */
function freeRam(ns, host, reserve = 0) {
  const s = ns.getServer(host);
  const cap = host === 'home' ? Math.min(s.maxRam * HOME_RAM_FRACTION, s.maxRam - reserve) : s.maxRam;
  return Math.max(0, cap - s.ramUsed);
}

/** Reserve worker RAM for every operation before any part of a batch is launched.
 * @param {NS} ns
 * @param {{name: string, data: {maxRam: number, ramUsed: number}, previewAt?: number}[]} workers
 * @param {{phase: string, file: string, threads: number, actionTime: number, end: number}[]} operationSpecs
 */
function planBatchDispatch(ns, workers, operationSpecs) {
  const sortedWorkers = sortWorkers(workers);
  const remainingRam = new Map();
  const lastLanding = Math.max(...operationSpecs.map((spec) => spec.end));
  // Only hold space for work that would still be running at preview time.
  // A job longer than an entire interval can never avoid the overlap, so let it run.
  const canFinishBetweenScans = lastLanding - Date.now() < CONTRACT_PREVIEW_INTERVAL;
  for (const worker of sortedWorkers) {
    const overlaps = worker.name === 'home' && canFinishBetweenScans && lastLanding >= worker.previewAt;
    const reserve = overlaps ? previewPlan(ns).ram : 0;
    remainingRam.set(worker.name, freeRam(ns, worker.name, reserve < worker.data.maxRam ? reserve : 0));
  }
  const allocations = [];

  for (const spec of operationSpecs) {
    const ramPerThread = ns.getScriptRam(spec.file, 'home');
    let remainingThreads = spec.threads;
    const workerAllocations = [];

    for (const worker of sortedWorkers) {
      const availableRam = remainingRam.get(worker.name) ?? 0;
      const availableThreads = Math.floor(availableRam / ramPerThread);
      if (availableThreads <= 0) continue;
      const threads = Math.min(availableThreads, remainingThreads);
      workerAllocations.push({ host: worker.name, threads });
      remainingRam.set(worker.name, availableRam - threads * ramPerThread);
      remainingThreads -= threads;
      if (remainingThreads === 0) break;
    }

    if (remainingThreads > 0) {
      return { complete: false, allocations: [], missing: { phase: spec.phase, threads: remainingThreads } };
    }
    allocations.push({ ...spec, workers: workerAllocations });
  }

  return { complete: true, allocations, missing: null };
}

/** @param {NS['args']} args */
function configuredExecFailure(args) {
  const marker = args.find((arg) => String(arg).startsWith(EXEC_FAILURE_ARG));
  if (marker === undefined) return null;
  const value = String(marker).slice(EXEC_FAILURE_ARG.length);
  return /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null;
}

function schedulerHelp() {
  return `Dynamic hack scheduler v${SINGLETON_VERSION}
run dynamic-hack-scheduler.js [port] [options]

  port                 Publish tracking snapshots on port 1-20. Omit to disable tracking.
  --xp                 Grow ${XP_TARGETS[0]} for XP, falling back to ${XP_TARGETS[1]}.
                       Both require root access and the target's hacking level.
  --share              Use spare RAM for faction reputation. Requires ${SHARE} on home.
  --status-interval=N  Refresh the dashboard every N ms (default ${DEFAULT_STATUS_INTERVAL}, minimum ${MIN_STATUS_INTERVAL}).
  --event-only         Log events instead of refreshing the dashboard. Tracking stays active.
  --version            Print the installed version and exit.
  -h, --help           Show this help and exit.

With both --share and --xp, sharing can use all spare RAM until XP is available.
Then sharing gets up to half the spare RAM and XP gets the rest.
Relaunch with all desired options. Omitted settings return to their defaults.

Examples
  run dynamic-hack-scheduler.js --xp
  run dynamic-hack-scheduler.js 20 --xp --share --status-interval=500`;
}

/** @param {NS['args']} args */
function schedulerOptions(args) {
  let trackingPort = null;
  let interval = DEFAULT_STATUS_INTERVAL;
  const seen = new Set();
  for (const arg of args) {
    const text = String(arg);
    const key = text.split('=')[0];
    if (seen.has(key)) return { error: `${key} may only be supplied once.` };
    seen.add(key);
    if ([XP_ARG, '--share', EVENT_ONLY_ARG].includes(text)) continue;
    if (text.startsWith(STATUS_INTERVAL_ARG)) {
      interval = Number(text.slice(STATUS_INTERVAL_ARG.length));
      if (!Number.isSafeInteger(interval) || interval < MIN_STATUS_INTERVAL) {
        return { error: `${STATUS_INTERVAL_ARG} must be an integer of at least ${MIN_STATUS_INTERVAL} milliseconds.` };
      }
      continue;
    }
    if (text === VERSION_ARG + SINGLETON_VERSION) continue;
    if (text.startsWith(EXEC_FAILURE_ARG) && configuredExecFailure(args) !== null) continue;
    if (!/^\d+$/.test(text) || trackingPort !== null || Number(text) < 1 || Number(text) > 20) {
      return { error: `Invalid argument "${text}". Supply at most one tracking port (1-20) and supported flags.` };
    }
    trackingPort = Number(text);
  }
  return {
    trackingPort,
    eventOnly: args.includes(EVENT_ONLY_ARG),
    interval,
    xpEnabled: args.includes(XP_ARG),
    shareEnabled: args.includes('--share'),
    failAfter: configuredExecFailure(args),
  };
}

/** @param {string} target */
function xpJobPrefix(target) {
  return `xp-${target}-`;
}

/** Only reclaim our tagged overflow. A manual share.js process has no scheduler ID.
 * @param {ReturnType<NS['ps']>[number]} process
 */
function overflowMode(process) {
  if (process.filename === SHARE && String(process.args[0] ?? '').startsWith(SHARE_JOB_PREFIX)) return 'share';
  if (process.filename === GROW) {
    const target = String(process.args[0]);
    if (XP_TARGETS.includes(target) && String(process.args[3] ?? '').startsWith(xpJobPrefix(target))) return 'xp';
  }
  return null;
}

/**
 * @param {NS} ns
 * @param {{name: string}[]} workers
 * @param {string | null} xpTarget
 * @param {boolean} shareEnabled
 * @param {boolean} needsRam
 */
function reclaimOverflow(ns, workers, xpTarget, shareEnabled, needsRam) {
  for (const { name } of workers) {
    for (const process of ns.ps(name)) {
      const mode = overflowMode(process);
      if (!mode) continue;
      const keep = mode === 'xp' ? process.args[0] === xpTarget : shareEnabled;
      if (needsRam || !keep) ns.kill(process.pid);
    }
  }
}

function schedulerNeedsRam(ns, viableTargets, trackedBatches, trackedPreps) {
  for (const target of viableTargets) {
    const batches = activeBatchesForTarget(trackedBatches, target.name);
    const prep = activePrepForTarget(trackedPreps, target.name);
    if (!isPrepped(ns, target)) {
      if (batches.length === 0 && prep === null) return true;
    } else if (prep === null && batches.length < PIPELINE) {
      return true;
    }
  }
  return false;
}

/**
 * @param {NS} ns
 * @param {{name: string}[]} workers
 * @param {string | null} xpTarget
 * @param {boolean} shareEnabled
 */
function fillOverflow(ns, workers, xpTarget, shareEnabled) {
  const stats = { xpTarget, xpWorkers: 0, xpThreads: 0, shareWorkers: 0, shareThreads: 0 };
  const xpCost = xpTarget ? ns.getScriptRam(GROW, 'home') : 0;
  const shareCost = shareEnabled ? ns.getScriptRam(SHARE, 'home') : 0;
  for (const { name } of workers) {
    let sharing = 0;
    let growing = 0;
    for (const process of ns.ps(name)) {
      const mode = overflowMode(process);
      if (mode === 'share') {
        sharing += process.threads;
        stats.shareWorkers++;
      } else if (mode === 'xp') {
        growing += process.threads;
        stats.xpWorkers++;
      }
    }
    stats.shareThreads += sharing;
    stats.xpThreads += growing;
    if (!shareCost && !xpCost) continue;
    let free = freeRam(ns, name);
    // Include existing workers so staggered completions don't skew the split.
    const pool = free + sharing * shareCost + growing * xpCost;
    const shareTarget = xpCost ? pool / 2 - sharing * shareCost : free;
    const threads = shareCost > 0 ? Math.floor(Math.min(free, shareTarget) / shareCost) : 0;
    if (threads > 0 && (ns.fileExists(SHARE, name) || ns.scp(SHARE, name, 'home'))) {
      const id = SHARE_JOB_PREFIX + Date.now().toString(36) + '-' + name + '-' + idSequence++;
      if (ns.exec(SHARE, name, threads, id)) {
        stats.shareWorkers++;
        stats.shareThreads += threads;
        free -= threads * shareCost;
      }
    }
    const xpThreads = xpCost > 0 ? Math.floor(free / xpCost) : 0;
    if (xpTarget && xpThreads > 0) {
      const id = xpJobPrefix(xpTarget) + Date.now().toString(36) + '-' + name + '-' + idSequence++;
      if (ns.exec(GROW, name, xpThreads, xpTarget, false, 0, id)) {
        stats.xpWorkers++;
        stats.xpThreads += xpThreads;
      }
    }
  }
  return stats;
}

function launchBatchPlan(ns, targetName, batchId, plan) {
  const operations = [];
  const influence = getStockInfluence(ns, targetName);
  const failAfter = configuredExecFailure(ns.args);

  for (const allocation of plan.allocations) {
    const delay = Math.max(0, Math.floor(allocation.end - allocation.actionTime - Date.now()));
    let stock = false;
    if (influence === 'up') stock = allocation.file === GROW;
    if (influence === 'down') stock = allocation.file === HACK;

    for (const worker of allocation.workers) {
      const injectFailure = failAfter !== null && operations.length >= failAfter;
      const pid = injectFailure
        ? 0
        : ns.exec(allocation.file, worker.host, worker.threads, targetName, stock, delay, batchId);
      if (pid === 0) {
        // RAM can change between planning and exec. Roll back prior launches so an
        // unexpected race does not deliberately leave an incomplete HWGW batch.
        for (const operation of operations) ns.kill(operation.pid, operation.host);
        const survivors = operations.filter((operation) => ns.isRunning(operation.pid, operation.host));
        return { status: survivors.length > 0 ? 'partial' : 'failed', operations: survivors };
      }
      operations.push({
        pid,
        host: worker.host,
        file: allocation.file,
        threads: worker.threads,
        operation: operationName(allocation.file),
        phase: allocation.phase,
      });
    }
  }

  return { status: 'complete', operations };
}

function operationName(file) {
  if (file === HACK) return 'hack';
  if (file === GROW) return 'grow';
  return 'weaken';
}

function batchCreatedAt(batchId, fallback) {
  const match = batchId.match(/-([0-9a-z]+)-\d+-\d+$/);
  if (!match) return fallback;
  const timestamp = parseInt(match[1], 36);
  return Number.isFinite(timestamp) ? timestamp : fallback;
}

/**
 * Reconstructed landing times can be a few milliseconds early because batch IDs
 * are created just before the worker delays are calculated. Preserve the known
 * scheduler invariant when rebuilding state after a restart.
 */
function normalizeRecoveredLandings(trackedBatches) {
  const batchesByTarget = new Map();
  for (const batch of trackedBatches.values()) {
    if (!batch.recovered || batch.operations.length === 0) continue;
    const batches = batchesByTarget.get(batch.target) ?? [];
    batches.push(batch);
    batchesByTarget.set(batch.target, batches);
  }

  for (const batches of batchesByTarget.values()) {
    batches.sort((a, b) => a.expectedLanding - b.expectedLanding || a.id.localeCompare(b.id));
    for (let i = 1; i < batches.length; i++) {
      batches[i].expectedLanding = Math.max(batches[i].expectedLanding, batches[i - 1].expectedLanding + CHAIN_SPACER);
    }
  }
}

/** Reconcile tracked state with worker process tables, including after a restart. */
function reconcileBatches(ns, trackedBatches, workers) {
  const now = Date.now();
  const liveBatches = new Map();

  // A partial record means the immediate rollback could not kill every launch.
  // Retry cleanup before rebuilding the live process view and never refill it.
  for (const batch of trackedBatches.values()) {
    if (batch.dispatchStatus !== 'partial') continue;
    for (const operation of batch.operations) ns.kill(operation.pid, operation.host);
  }

  for (const worker of workers) {
    for (const process of ns.ps(worker.name)) {
      if (!SCRIPT_LIST.includes(process.filename)) continue;
      const batchId = String(process.args[3] ?? '');
      if (!batchId.startsWith('batch-')) continue;

      const target = String(process.args[0] ?? '');
      const delay = Math.max(0, Number(process.args[2]) || 0);
      const createdAt = batchCreatedAt(batchId, now);
      const actionTime =
        process.filename === HACK
          ? ns.getHackTime(target)
          : process.filename === GROW
            ? ns.getGrowTime(target)
            : ns.getWeakenTime(target);
      const operation = {
        pid: process.pid,
        host: worker.name,
        file: process.filename,
        threads: process.threads,
        operation: operationName(process.filename),
      };

      if (!liveBatches.has(batchId)) {
        liveBatches.set(batchId, {
          id: batchId,
          target,
          expectedLanding: createdAt + delay + actionTime,
          operations: [],
          recovered: true,
        });
      }
      const batch = liveBatches.get(batchId);
      batch.expectedLanding = Math.max(batch.expectedLanding, createdAt + delay + actionTime);
      batch.operations.push(operation);
    }
  }

  for (const [batchId, batch] of trackedBatches) {
    const live = liveBatches.get(batchId);
    if (live) {
      batch.operations = live.operations;
      if (batch.recovered) batch.expectedLanding = live.expectedLanding;
      liveBatches.delete(batchId);
    } else {
      // No matching PID remains, so the record is complete, killed, or otherwise stale.
      trackedBatches.delete(batchId);
    }
  }

  for (const [batchId, batch] of liveBatches) trackedBatches.set(batchId, batch);
  normalizeRecoveredLandings(trackedBatches);
}

/** Rebuild prep ownership from the process table so restarts cannot duplicate prep work. */
function reconcilePreps(ns, trackedPreps, workers) {
  const now = Date.now();
  const livePreps = new Map();
  for (const prep of trackedPreps.values()) {
    if (prep.dispatchStatus !== 'partial') continue;
    for (const operation of prep.operations) ns.kill(operation.pid, operation.host);
  }
  for (const worker of workers) {
    for (const process of ns.ps(worker.name)) {
      const prepId = String(process.args[3] ?? '');
      if (!SCRIPT_LIST.includes(process.filename) || !prepId.startsWith('prep-')) continue;
      const target = String(process.args[0] ?? '');
      const delay = Math.max(0, Number(process.args[2]) || 0);
      const createdAt = batchCreatedAt(prepId, now);
      const actionTime =
        process.filename === GROW
          ? ns.getGrowTime(target)
          : process.filename === HACK
            ? ns.getHackTime(target)
            : ns.getWeakenTime(target);
      const operation = {
        pid: process.pid,
        host: worker.name,
        file: process.filename,
        threads: process.threads,
        operation: operationName(process.filename),
      };
      const prep = livePreps.get(prepId) ?? {
        id: prepId,
        target,
        kind: prepId.startsWith('prep-grow-') ? 'grow' : 'weaken',
        expectedLanding: createdAt + delay + actionTime,
        operations: [],
        recovered: true,
      };
      prep.expectedLanding = Math.max(prep.expectedLanding, createdAt + delay + actionTime);
      prep.operations.push(operation);
      livePreps.set(prepId, prep);
    }
  }
  trackedPreps.clear();
  for (const [prepId, prep] of livePreps) trackedPreps.set(prepId, prep);
}

function activePrepForTarget(trackedPreps, targetName) {
  return [...trackedPreps.values()].find((prep) => prep.target === targetName && prep.operations.length > 0) ?? null;
}

function activeBatchesForTarget(trackedBatches, targetName) {
  const batches = [];
  for (const batch of trackedBatches.values()) {
    if (batch.target === targetName && batch.operations.length > 0) batches.push(batch);
  }
  return batches;
}

function publishTrackingSnapshot(
  ns,
  trackedBatches,
  trackedPreps,
  targetStatuses,
  port,
  dispatchAttempts = [],
  latestFailure = null,
  dashboard = {},
) {
  if (port === null) return;
  const snapshot = {
    schedulerPid: ns.pid,
    schedulerVersion: SINGLETON_VERSION,
    timestamp: Date.now(),
    batches: [...trackedBatches.values()],
    preps: [...trackedPreps.values()],
    targets: targetStatuses,
    dispatchAttempts,
    latestFailure,
    dashboard,
  };
  ns.clearPort(port);
  ns.writePort(port, JSON.stringify(snapshot));
}

/** Calculate batch threads for a self-contained HWGW batch.
 * We compute hack threads to steal ~stealFrac of CURRENT money,
 * grow threads to restore to max, and two weaken sets to cover sec.
 */
function calcBatch(ns, target, stealFrac = STEAL_FRAC) {
  const name = target.name ?? target; // accepts string or your server obj
  const s = ns.getServer(name);
  const cur = Math.max(1, s.moneyAvailable);
  const max = Math.max(1, s.moneyMax);

  // Hack
  const stealAmt = Math.max(1, Math.floor(cur * Math.min(0.99, Math.max(0.001, stealFrac))));
  // Use the same per-thread fraction for sizing and recovery instead of paying for two analysis APIs.
  const hackPct = ns.hackAnalyze(name);
  let hackT = Math.floor(stealAmt / (cur * hackPct));
  if (!isFinite(hackT) || hackT < 1) hackT = 1;

  // Estimate post-hack money
  const afterHack = Math.max(1, cur - Math.floor(cur * hackPct * hackT));

  // Grow back to max from post-hack
  const growMult = Math.max(1, max / afterHack);
  let growT = Math.ceil(ns.growthAnalyze(name, growMult));
  if (!isFinite(growT) || growT < 1) growT = 1;

  // Security effects (Bitburner defaults)
  const secFromHack = hackT * 0.002;
  const secFromGrow = growT * 0.004;
  const weakenPerThread = 0.05;

  const w1 = Math.ceil(secFromHack / weakenPerThread);
  const w2 = Math.ceil(secFromGrow / weakenPerThread);

  return { hackT, growT, w1, w2, cur, max };
}

function tryGainRootAccess(ns, target) {
  if (target.data.hasAdminRights) return true;
  const availablePortOpeners = countAvailablePortOpeners(ns);
  if (availablePortOpeners >= target.data.numOpenPortsRequired) {
    runAvailablePortOpeners(ns, target.name);

    try {
      if (!ns.nuke(target.name) || !ns.hasRootAccess(target.name)) return false;
      ns.tprint(`🌐 Gained root on ${target.name}`);
    } catch (e) {
      ns.tprint(`${YELLOW}⚠️ Failed to nuke ${target.name}${RESET}`);
      ns.tprint(`${RED}   Error: ${e}${RESET}`);
      return false;
    }
  }

  return ns.hasRootAccess(target.name);
}

/** Check if target is "prepped enough" for batching */
function isPrepped(ns, target) {
  const s = ns.getServer(target.name);
  const secGood = s.hackDifficulty <= s.minDifficulty + SECURITY_BUFFER;
  const moneyGood = s.moneyAvailable >= s.moneyMax * FUNDING_THRESHOLD;
  return secGood && moneyGood;
}

/** Plan and launch one complete prep step, then retain it until all workers land. */
function runPrepStep(ns, target, workers) {
  const name = target.name;
  const s = ns.getServer(name);
  const { g, w } = times(ns, name);

  if (s.hackDifficulty > s.minDifficulty + SECURITY_BUFFER) {
    const prepId = createJobId(ns, 'prep-weaken', name);
    const weakenNeeded = Math.ceil((s.hackDifficulty - s.minDifficulty) / 0.05);
    const end = Date.now() + w + STEP_PAD;
    return launchPrep(ns, name, prepId, 'weaken', workers, [
      { phase: 'prep-weaken', file: WEAKEN, threads: weakenNeeded, actionTime: w, end },
    ]);
  }

  if (s.moneyAvailable < s.moneyMax * FUNDING_THRESHOLD) {
    const prepId = createJobId(ns, 'prep-grow', name);
    // grow to max and cover security
    const growMult = Math.max(1, s.moneyMax / Math.max(1, s.moneyAvailable));
    const growT = Math.max(1, Math.ceil(ns.growthAnalyze(name, growMult)));
    const w2 = Math.ceil((growT * 0.004) / 0.05);

    const end = Date.now() + w + STEP_PAD;
    return launchPrep(ns, name, prepId, 'grow', workers, [
      { phase: 'prep-weaken', file: WEAKEN, threads: w2, actionTime: w, end },
      { phase: 'prep-grow', file: GROW, threads: growT, actionTime: g, end: end - STEP_PAD },
    ]);
  }

  return null;
}

function launchPrep(ns, targetName, prepId, kind, workers, specs) {
  const plan = planBatchDispatch(ns, workers, specs);
  if (!plan.complete) {
    return { status: 'failed', prep: null, reason: 'insufficient-ram', missing: plan.missing };
  }
  const launch = launchBatchPlan(ns, targetName, prepId, plan);
  const expectedLanding = specs.reduce((latest, spec) => Math.max(latest, spec.end), 0);
  return {
    status: launch.status,
    reason: launch.status === 'complete' ? null : 'launch-failed',
    prep:
      launch.operations.length === 0
        ? null
        : {
            id: prepId,
            target: targetName,
            kind,
            expectedLanding,
            operations: launch.operations,
            threadAllocation: plan.allocations.map(({ phase, file, threads, workers: allocation }) => ({
              phase,
              file,
              threads,
              workers: allocation,
            })),
            dispatchStatus: launch.status,
            recovered: false,
          },
  };
}

/** Schedule a single HWGW batch to LAND together at latestEnd (with STEP_PAD staggers) */
function scheduleBatch(ns, targetName, workers, stealFrac, latestEnd, batchId) {
  const { h, g, w } = times(ns, targetName);
  const { hackT, growT, w1, w2 } = calcBatch(ns, targetName, stealFrac);

  const specs = [
    { phase: 'weaken-grow', file: WEAKEN, threads: w2, actionTime: w, end: latestEnd },
    { phase: 'grow', file: GROW, threads: growT, actionTime: g, end: latestEnd - STEP_PAD },
    { phase: 'weaken-hack', file: WEAKEN, threads: w1, actionTime: w, end: latestEnd - 2 * STEP_PAD },
    { phase: 'hack', file: HACK, threads: hackT, actionTime: h, end: latestEnd - 3 * STEP_PAD },
  ];
  const plan = planBatchDispatch(ns, workers, specs);
  if (!plan.complete) {
    return {
      status: 'failed',
      batch: null,
      dispatch: {
        id: batchId,
        target: targetName,
        status: 'failed',
        reason: 'insufficient-ram',
        missing: plan.missing,
      },
    };
  }

  const threadAllocation = plan.allocations.map((allocation) => ({
    phase: allocation.phase,
    file: allocation.file,
    threads: allocation.threads,
    workers: allocation.workers,
  }));
  const launch = launchBatchPlan(ns, targetName, batchId, plan);
  const batch =
    launch.operations.length > 0
      ? {
          id: batchId,
          target: targetName,
          expectedLanding: latestEnd,
          operations: launch.operations,
          threadAllocation,
          dispatchStatus: launch.status,
          recovered: false,
        }
      : null;
  return {
    status: launch.status,
    batch,
    dispatch: {
      id: batchId,
      target: targetName,
      status: launch.status,
      reason: launch.status === 'complete' ? null : 'launch-failed',
    },
  };
}

/** Attempt to keep up to PIPELINE batches in-flight for target.
 * We *project* stable state by making each batch self-contained (restore & re-weaken),
 * which allows safe overlap with only a CHAIN_SPACER between batch landings.
 */
function fillPipeline(
  ns,
  targetName,
  workers,
  stealFrac,
  trackedBatches,
  nextLandingByTarget,
  dispatchAttempts,
  operationalState,
) {
  const activeBatches = activeBatchesForTarget(trackedBatches, targetName);
  const openSlots = Math.max(0, PIPELINE - activeBatches.length);
  if (openSlots === 0) return 0;

  let scheduled = 0;
  const { w } = times(ns, targetName);
  const earliestLanding = Date.now() + w + 3 * STEP_PAD;
  const latestActiveLanding = activeBatches.reduce((latest, batch) => Math.max(latest, batch.expectedLanding), 0);
  // The cursor survives loop iterations. The active-batch fallback reconstructs
  // safe spacing when the scheduler starts while workers are already running.
  let latestEnd = Math.max(
    earliestLanding,
    nextLandingByTarget.get(targetName) ?? 0,
    latestActiveLanding > 0 ? latestActiveLanding + CHAIN_SPACER : 0,
  );

  for (let i = 0; i < openSlots; i++) {
    const batchId = createJobId(ns, 'batch', targetName);
    const result = scheduleBatch(ns, targetName, workers, stealFrac, latestEnd, batchId);
    recordAttempt(dispatchAttempts, result.dispatch, operationalState);
    if (result.batch) trackedBatches.set(batchId, result.batch);
    if (result.status !== 'complete') break;
    scheduled++;
    latestEnd += CHAIN_SPACER;
    nextLandingByTarget.set(targetName, latestEnd);
  }
  return scheduled;
}

// The bare name "attempt" incurs the 10 GiB codingcontract.attempt charge in the game's RAM analyzer.
function recordAttempt(dispatchAttempts, dispatch, operationalState) {
  const recorded = { ...dispatch, timestamp: Date.now() };
  dispatchAttempts.push(recorded);
  if (dispatchAttempts.length > 50) dispatchAttempts.shift();
  if (recorded.status !== 'complete') operationalState.latestFailure = recorded;
}

function formatAllocation(allocations = []) {
  return allocations
    .map(
      (allocation) =>
        `${allocation.phase}:${allocation.threads}[${allocation.workers
          .map((w) => `${w.host}x${w.threads}`)
          .join(',')}]`,
    )
    .join(' ');
}

function logLaunch(ns, kind, job) {
  ns.print(
    `${kind} ${job.id} target=${job.target} landing=${new Date(
      job.expectedLanding,
    ).toLocaleTimeString()} ${formatAllocation(job.threadAllocation)}`,
  );
}

function fitColumn(value, width) {
  const text = String(value ?? '-');
  if (text.length <= width) return text.padEnd(width);
  return `${text.slice(0, Math.max(0, width - 1))}…`;
}

function formatLanding(timestamp) {
  if (!Number.isFinite(timestamp)) return '-';
  return new Date(timestamp).toLocaleTimeString();
}

function boundedFailure(failure, width = 65) {
  if (!failure) return 'Latest failure: none';
  const missing = failure.missing ? ` ${failure.missing.phase}:${failure.missing.threads}` : '';
  const text = `Latest failure: ${failure.target ?? '-'} ${failure.reason ?? failure.status}${missing}`;
  return text.length <= width ? text : `${text.slice(0, width - 1)}…`;
}

function renderStatus(ns, targetStatuses, trackedBatches, trackedPreps, latestFailure, overflow) {
  ns.clearLog();
  ns.print(`Dynamic scheduler v${SINGLETON_VERSION} | batches=${trackedBatches.size} preps=${trackedPreps.size}`);
  ns.print(
    `Overflow: xp=${overflow.xpWorkers}/${overflow.xpThreads}t target=${overflow.xpTarget ?? '-'} share=${overflow.shareWorkers}/${overflow.shareThreads}t`,
  );
  ns.print(
    `${fitColumn('TARGET', 20)} ${fitColumn('STATE', 12)} ${fitColumn('PIPE', 6)} ${fitColumn('PREP', 8)} ${fitColumn(
      'NEXT LANDING',
      15,
    )}`,
  );
  for (const status of targetStatuses.slice(0, 20)) {
    ns.print(
      `${fitColumn(status.target, 20)} ${fitColumn(status.state, 12)} ${fitColumn(
        `${status.pipeline}/${PIPELINE}`,
        6,
      )} ${fitColumn(status.prepKind, 8)} ${fitColumn(formatLanding(status.nextLanding), 15)}`,
    );
  }
  ns.print('-'.repeat(65));
  ns.print(boundedFailure(latestFailure));
}

/*******************************************************************************\
|* Main Loop                                                                   *|
\*******************************************************************************/
export async function main(ns) {
  if (ns.args.includes('--help') || ns.args.includes('-h')) {
    ns.tprint(schedulerHelp());
    return;
  }
  if (ns.args.length === 1 && ns.args[0] === '--version') {
    ns.tprint(`Installed scheduler v${SINGLETON_VERSION}`);
    return;
  }
  const options = schedulerOptions(ns.args);
  if ('error' in options) {
    ns.tprint(`${ns.getScriptName()}: ${options.error} Use --help for usage.`);
    return;
  }
  const { xpEnabled, shareEnabled, trackingPort, eventOnly, interval } = options;
  if (shareEnabled && !ns.fileExists(SHARE, 'home')) {
    ns.tprint('ERROR: --share requires share.js on home.');
    return;
  }
  const owner = claimSchedulerSingleton(ns, options);
  if (!owner) return;

  // The live dashboard owns the tail contents. Netscript API calls otherwise
  // append their own lines immediately after every refresh and displace it.
  ns.disableLog('ALL');

  // This registry intentionally lives outside the loop so state persists between iterations.
  const trackedBatches = new Map();
  const trackedPreps = new Map();
  const nextLandingByTarget = new Map();
  const dispatchAttempts = [];
  const operationalState = { latestFailure: null };
  const targetOrder = new Map();
  let nextTargetOrder = 0;
  let lastStatusAt = 0;
  let nextContractPreviewAt = Date.now() + CONTRACT_PREVIEW_INTERVAL;
  let initialRecoveryPass = true;

  while (true) {
    // Check before new allocations. A brief RAM shortage can clear on a normal scheduler tick.
    const now = Date.now();
    if (now >= nextContractPreviewAt) {
      const canWait = now - nextContractPreviewAt < CONTRACT_PREVIEW_GRACE;
      if (launchContractPreview(ns, eventOnly, canWait)) nextContractPreviewAt = now + CONTRACT_PREVIEW_INTERVAL;
    }

    // Discover everything and root if possible
    const serverNames = getAllServerNames(ns, false);
    const serverObjects = getServerObjects(ns, serverNames, SECURITY_BUFFER, FUNDING_THRESHOLD);
    const hackingLevel = ns.getHackingLevel();

    for (const t of serverObjects) {
      tryGainRootAccess(ns, t);
    }

    // Workers = all rooted servers with RAM
    const workers = serverObjects.filter((s) => s.data.hasAdminRights && s.data.maxRam > 0);
    for (const w of workers) {
      if (w.name === 'home') w.previewAt = nextContractPreviewAt;
      ensureScripts(ns, w.name);
    }
    reconcileBatches(ns, trackedBatches, workers);
    reconcilePreps(ns, trackedPreps, workers);

    // Targets we can hack
    const viableTargets = serverObjects.filter(
      (s) => s.data.hasAdminRights && s.data.moneyMax > 0 && s.data.requiredHackingSkill <= hackingLevel,
    );

    // Refresh your metadata (does not alter our pipeline logic)
    refreshServers(ns, viableTargets);
    updateTargetFlags(viableTargets, SECURITY_BUFFER, FUNDING_THRESHOLD);

    // Rank targets (simple baseline). You can swap in formulas later.
    viableTargets.sort((a, b) => {
      const scoreA = a.maxMoney / Math.max(1, a.minSecurity);
      const scoreB = b.maxMoney / Math.max(1, b.minSecurity);
      return scoreB - scoreA;
    });

    const xpTarget = xpEnabled
      ? (XP_TARGETS.find(
          (host) => ns.hasRootAccess(host) && (ns.getServer(host).requiredHackingSkill ?? Infinity) <= hackingLevel,
        ) ?? null)
      : null;
    const needsRam =
      (xpTarget !== null || shareEnabled) && schedulerNeedsRam(ns, viableTargets, trackedBatches, trackedPreps);
    reclaimOverflow(ns, workers, xpTarget, shareEnabled, needsRam || (initialRecoveryPass && owner.rebalance));

    const targetStatuses = [];
    // Finish existing batches, prep exactly once, then refill the pipeline.
    for (const target of viableTargets) {
      const activeBatches = activeBatchesForTarget(trackedBatches, target.name);
      const activePrep = activePrepForTarget(trackedPreps, target.name);
      const recoveredWork =
        activeBatches.some((batch) => batch.recovered) || (activePrep !== null && activePrep.recovered);
      // Publish one clean reconstruction snapshot before dispatching anything
      // new for a target inherited from the previous scheduler owner.
      if (initialRecoveryPass && recoveredWork) {
        targetStatuses.push({ target: target.name, state: 'recovering', pipeline: activeBatches.length });
        continue;
      }
      if (!isPrepped(ns, target)) {
        if (activeBatches.length > 0) {
          targetStatuses.push({ target: target.name, state: 'draining', pipeline: activeBatches.length });
          continue;
        }
        if (activePrep) {
          targetStatuses.push({ target: target.name, state: `prep-${activePrep.kind}`, pipeline: 0 });
          continue;
        }
        const result = runPrepStep(ns, target, workers);
        if (result) {
          recordAttempt(
            dispatchAttempts,
            {
              id: result.prep?.id ?? `prep-${target.name}`,
              target: target.name,
              status: result.status,
              reason: result.reason,
              missing: result.missing,
              kind: 'prep',
            },
            operationalState,
          );
          if (result.prep) {
            trackedPreps.set(result.prep.id, result.prep);
            if (eventOnly) logLaunch(ns, 'PREP', result.prep);
          }
          if (eventOnly && result.status !== 'complete') {
            ns.print(`WARN: prep dispatch for ${target.name} ${result.status}: ${result.reason}`);
          }
        }
        targetStatuses.push({
          target: target.name,
          state: result?.status === 'complete' ? 'prep-new' : 'prep-wait',
          pipeline: 0,
        });
        continue;
      }
      // Do not enter batching until every worker in the last prep step has landed.
      if (activePrep) {
        targetStatuses.push({ target: target.name, state: `prep-${activePrep.kind}`, pipeline: activeBatches.length });
        continue;
      }
      const before = new Set(activeBatches.map((batch) => batch.id));
      fillPipeline(
        ns,
        target.name,
        workers,
        STEAL_FRAC,
        trackedBatches,
        nextLandingByTarget,
        dispatchAttempts,
        operationalState,
      );
      const currentBatches = activeBatchesForTarget(trackedBatches, target.name);
      for (const batch of currentBatches) {
        if (eventOnly && !before.has(batch.id)) logLaunch(ns, 'BATCH', batch);
      }
      targetStatuses.push({ target: target.name, state: 'batching', pipeline: currentBatches.length });
    }

    for (const status of targetStatuses) {
      if (!targetOrder.has(status.target)) targetOrder.set(status.target, nextTargetOrder++);
      const prep = activePrepForTarget(trackedPreps, status.target);
      const batches = activeBatchesForTarget(trackedBatches, status.target);
      const landings = [...batches, ...(prep ? [prep] : [])].map((job) => job.expectedLanding).filter(Number.isFinite);
      status.prepKind = prep?.kind ?? '-';
      status.nextLanding = landings.length > 0 ? Math.min(...landings) : null;
    }
    targetStatuses.sort((a, b) => targetOrder.get(a.target) - targetOrder.get(b.target));
    const overflow = fillOverflow(ns, workers, xpTarget, shareEnabled);
    publishTrackingSnapshot(
      ns,
      trackedBatches,
      trackedPreps,
      targetStatuses,
      trackingPort,
      dispatchAttempts,
      operationalState.latestFailure,
      {
        eventOnly,
        statusInterval: interval,
        xpEnabled,
        shareEnabled,
        ...overflow,
      },
    );
    initialRecoveryPass = false;
    if (!eventOnly && Date.now() - lastStatusAt >= interval) {
      renderStatus(ns, targetStatuses, trackedBatches, trackedPreps, operationalState.latestFailure, overflow);
      lastStatusAt = Date.now();
    }

    await ns.sleep(250); // tight loop; we’re using delays for timing
  }
}
