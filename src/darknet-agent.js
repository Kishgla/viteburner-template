// ANSI Colors
const RED = '\u001b[31m';
const GREEN = '\u001b[32m';
const YELLOW = '\u001b[33m';
const RESET = '\u001b[0m';

const MAP_FILE = '/darknet-map.txt';
const MAX_FILE_LENGTH = 65_536;
const INVENTORY_PORT = 4850;
const INVENTORY_FILE = '/darknet/inventory.json';
const INVENTORY_FORMAT = 'darknet-inventory-v1';
const ARCHIVE = 'darknet/files/';

/**
 * Version of the darknet agent. Used to prevent multiple instances of the agent from running on the same node.
 * Increment this when deploying a new version of the agent to ensure that old instances are terminated and replaced with the new version.
 */
const AGENT_VERSION = 4;

/** @typedef {Record<string, string | number>} Finding */
/** @typedef {import('@ns').CacheResult & {openedAt: number}} CacheReceipt */
/** @typedef {{status: string, findings: Finding[], length?: number, raw?: string, btime?: number, mtime?: number, missing?: boolean, receipt?: CacheReceipt}} FileRecord */
/** @typedef {Record<string, FileRecord>} FileIndex */
/** @typedef {Record<string, {lastSeen: number, neighbors: string[], files?: FileIndex}>} DarknetMap */
/** @typedef {{host: string, name: string, status: string, length?: number, receipt?: CacheReceipt}} Discovery */
/** @typedef {Discovery & {format: string, text?: string}} Report */
/** @typedef {Discovery & {path: string | null, firstSeen: number}} InventoryEntry */

// Only recognize game fields. Never merge an untrusted JSON object into the map.
const GAME_FIELDS = new Map([
  ['server', 'server'],
  ['hostname', 'server'],
  ['model', 'modelId'],
  ['modelid', 'modelId'],
  ['hint', 'passwordHint'],
  ['clue', 'passwordHint'],
  ['passwordhint', 'passwordHint'],
  ['password', 'password'],
  ['passwordlength', 'passwordLength'],
  ['passwordformat', 'passwordFormat'],
  ['data', 'data'],
]);

/** @param {string} key */
function gameField(key) {
  return GAME_FIELDS.get(key.toLowerCase().replace(/[ _-]/g, ''));
}

/** @param {unknown} root @returns {Finding[]} */
function jsonFindings(root) {
  const pending = [root];
  const findings = [];
  // An iterative walk also handles deeply nested input without overflowing the stack.
  while (pending.length) {
    const node = pending.pop();
    if (!node || typeof node !== 'object') continue;
    /** @type {Finding} */
    const fields = {};
    for (const [key, value] of Object.entries(node)) {
      if (value && typeof value === 'object') {
        pending.push(value);
        continue;
      }
      const field = gameField(key);
      if (field && (typeof value === 'string' || Number.isFinite(value))) fields[field] = value;
    }
    if (Object.keys(fields).length) findings.push(fields);
  }
  return findings;
}

/** @param {string} text @returns {Finding[]} */
function textFindings(text) {
  /** @type {Finding[]} */
  const findings = [];
  for (const row of new Set(text.split(/\r?\n/))) {
    const line = row.trim();
    if (!line) continue;
    // Bitburner's .data.txt clues can name a different server, or no server at all.
    const named = /^Server: (\S+) Password: "(.*)"$/.exec(line);
    const partial = /^The password for (\S+) (contains .+)$/.exec(line);
    if (named) {
      findings.push({ server: named[1], password: named[2] });
    } else if (partial) {
      findings.push({ server: partial[1], passwordHint: partial[2] });
    } else if (line.startsWith('Remember this password: ')) {
      findings.push({ password: line.slice('Remember this password: '.length) });
    } else if (line.startsWith('Some common passwords include ')) {
      for (const candidate of line.slice('Some common passwords include '.length).split(', ')) {
        findings.push({ candidate });
      }
    } else {
      const label = /^([\w -]+)[:=]\s*(.+)$/.exec(line);
      const field = label && gameField(label[1]);
      if (field) findings.push({ [field]: label[2] });
    }
  }
  return findings;
}

/** @param {string} name @param {string} text @returns {FileRecord} */
function processText(name, text) {
  const length = text.length;
  if (length > MAX_FILE_LENGTH) return { status: 'oversized', length, findings: [] };
  if (!text.trim()) return { status: 'empty', length, findings: [] };

  let findings;
  if (name.endsWith('.json')) {
    try {
      findings = jsonFindings(JSON.parse(text));
    } catch {
      return { status: 'invalid-json', length, raw: text, findings: [] };
    }
  } else {
    // Literature is HTML. Treat it as inert text and never render it.
    const plainText = name.endsWith('.lit')
      ? text.replace(/<(?:br|\/p|\/li|\/div)\b[^<>]*>/gi, '\n').replace(/<[^<>]*>/g, '')
      : text;
    findings = textFindings(plainText);
  }
  return { status: 'processed', length, findings };
}

/**
 * A cache is a consumable reward. Literature and messages are fixed game assets.
 * Only text and JSON support file metadata in Bitburner 3.0.2.
 * @param {NS} ns
 * @param {string} name
 * @param {FileRecord | undefined} previous
 * @returns {{record: FileRecord, text?: string}}
 */
function inspectFile(ns, name, previous) {
  if (name.endsWith('.cache')) {
    // An older agent may have catalogued this cache without claiming it.
    if (previous?.receipt) return { record: previous };
    const reward = ns.dnet.openCache(name, true);
    if (!reward.success) throw new Error('Cache was not opened');
    return { record: { status: 'opened', findings: [], receipt: { ...reward, openedAt: Date.now() } } };
  }
  let times;
  if (name.endsWith('.lit') || name.endsWith('.msg')) {
    if (previous) return { record: previous };
  } else {
    const metadata = ns.getFileMetadata(name);
    if (!metadata) throw new Error('File unavailable');
    const { btime, mtime } = metadata;
    if (previous && previous.btime === btime && previous.mtime === mtime) return { record: previous };
    times = { btime, mtime };
  }
  const text = ns.read(name);
  return { record: { ...processText(name, text), ...times }, text };
}

/** Accept existing host maps, but leave unrelated or damaged files untouched.
 * @param {NS} ns
 * @returns {DarknetMap | null}
 */
function readMap(ns) {
  try {
    /** @type {DarknetMap} */
    const map = JSON.parse(ns.read(MAP_FILE));
    if (!map || typeof map !== 'object' || Array.isArray(map)) return null;
    const hosts = Object.values(map);
    if (!hosts.length) return null;
    for (const host of hosts) {
      if (!Number.isFinite(host?.lastSeen) || !Array.isArray(host.neighbors)) return null;
      const files = host.files;
      if (files === undefined) continue; // Maps from before file processing.
      if (!files || typeof files !== 'object' || Array.isArray(files)) return null;
      for (const record of Object.values(files)) {
        if (typeof record?.status !== 'string' || !Array.isArray(record.findings)) return null;
      }
    }
    return map;
  } catch {
    return null;
  }
}

/**
 * Keep the last good file records in memory even when the local map cannot be saved.
 * @param {NS} ns
 * @param {string} hostname
 */
function createMapUpdater(ns, hostname) {
  /** @type {FileIndex} */
  let files = {};
  // Port queues reset with the game. Replay the current inventory once per home owner.
  const sent = new Set();
  let owner = 0;
  const failures = new Set();
  /** @param {string} key @param {string} message */
  function warnOnce(key, message) {
    if (!failures.has(key)) ns.print(`WARN: ${message}`);
    failures.add(key);
  }

  /** @param {string[]} neighbors */
  return function updateMap(neighbors) {
    let names;
    try {
      names = new Set(ns.ls(hostname).map((name) => name.replace(/^\//, '')));
      failures.delete('list');
    } catch {
      warnOnce('list', 'Cannot list files on ' + hostname);
      return;
    }

    // ns.ls returns root-relative names. Never catalog our own output.
    const map = names.delete(MAP_FILE.slice(1)) ? readMap(ns) : {};
    const manager = ns.ps('home').find((proc) => proc.filename === ns.getScriptName());
    if (owner !== (manager?.pid ?? 0)) {
      owner = manager?.pid ?? 0;
      sent.clear();
    }
    // A previously unreadable map may contain discoveries from an earlier run.
    files = { ...map?.[hostname]?.files, ...files };
    for (const name of new Set([...names, ...Object.keys(files)])) {
      if (!/\.(cache|txt|lit|msg|json)$/.test(name)) continue;
      const previous = files[name];
      const present = names.has(name);
      if (!present) {
        previous.missing = true;
        // A consumed cache disappears immediately. Its receipt may still need delivery.
        if (!previous.receipt || !name.endsWith('.cache')) continue;
      }
      try {
        const { record, text } = present
          ? inspectFile(ns, name, previous?.missing ? undefined : previous)
          : { record: previous, text: undefined };
        if (record !== previous) {
          files[name] = record;
          sent.delete(name);
          if (record.receipt) {
            const { message, karmaLoss } = record.receipt;
            const notification = `Opened ${name} on ${hostname}. ${message} (karma ${karmaLoss})`;
            ns.tprint(notification);
            ns.toast(notification, 'success', 5000);
          }
          const info = record.status === 'processed' ? `${record.findings.length} findings` : record.status;
          ns.print(`[files] ${name} - ${info}`);
        }
        if (owner && !sent.has(name) && !ns.port.isFull(INVENTORY_PORT)) {
          const { status, length, receipt } = record;
          const metadataOnly = name.endsWith('.cache') || status === 'oversized';
          const report = {
            format: INVENTORY_FORMAT,
            host: hostname,
            name,
            status,
            length,
            receipt,
            text: metadataOnly ? undefined : (text ?? ns.read(name)),
          };
          if (ns.port.tryWrite(INVENTORY_PORT, report)) sent.add(name);
        }
        failures.delete(name);
      } catch {
        warnOnce(name, `Cannot process or report ${name}. Will retry.`);
      }
    }

    if (!map) {
      warnOnce('map', `Leaving unreadable or unrecognized ${MAP_FILE} untouched. Keeping results in memory.`);
      return;
    }
    failures.delete('map');
    map[hostname] = { ...map[hostname], lastSeen: Date.now(), neighbors, files };
    try {
      ns.write(MAP_FILE, JSON.stringify(map), 'w');
      failures.delete('write');
    } catch {
      warnOnce('write', `Cannot save ${MAP_FILE}. Keeping results in memory.`);
    }
  };
}

/**
 * Search the whole name family before filling a gap. A later suffix may already
 * hold the exact text. Only home writes archive files, with no await between
 * checking the destination and writing it.
 * @param {NS} ns
 * @param {Set<string>} paths
 * @param {string} name
 * @param {string} text
 */
function archiveText(ns, paths, name, text) {
  const original = name.slice(name.lastIndexOf('/') + 1);
  const safeName = original.replace(/[^A-Za-z0-9_.-]/g, '_');
  const filename = /\.(lit|msg)$/.test(original) ? safeName + '.txt' : safeName;
  const dot = filename.lastIndexOf('.');
  const stem = filename.slice(0, dot);
  const extension = filename.slice(dot);
  const occupied = new Set();
  for (const path of paths) {
    if (path === INVENTORY_FILE.slice(1)) continue;
    const candidate = path.startsWith(ARCHIVE) ? path.slice(ARCHIVE.length) : path;
    const numbered =
      candidate.startsWith(stem) &&
      candidate.endsWith(extension) &&
      /^-[1-9]\d*$/.test(candidate.slice(stem.length, -extension.length));
    if (candidate !== filename && !numbered && path !== original && path !== name) continue;
    if (ns.read('/' + path) === text) return '/' + path;
    occupied.add(candidate);
  }

  let target = filename;
  for (let i = 1; occupied.has(target); i++) target = stem + '-' + i + extension;
  const path = '/' + ARCHIVE + target;
  ns.write(path, text, 'w');
  paths.add(path.slice(1));
  return path;
}

/** @param {NS} ns @param {Set<string>} paths */
function loadInventory(ns, paths) {
  if (!paths.has(INVENTORY_FILE.slice(1))) return { format: INVENTORY_FORMAT, entries: [] };
  /** @type {{format: string, entries: InventoryEntry[]}} */
  const data = JSON.parse(ns.read(INVENTORY_FILE));
  if (
    data?.format !== INVENTORY_FORMAT ||
    !Array.isArray(data.entries) ||
    !data.entries.every(
      (entry) =>
        typeof entry?.host === 'string' &&
        typeof entry.name === 'string' &&
        typeof entry.status === 'string' &&
        (entry.path === null || typeof entry.path === 'string'),
    )
  ) {
    throw new Error('Unrecognized inventory');
  }
  return data;
}

/** @param {Report} report */
function validReport(report) {
  if (typeof report.host !== 'string' || !report.host || typeof report.name !== 'string') return false;
  if (report.name.endsWith('.cache')) {
    if (report.text !== undefined) return false;
    if (report.status === 'cache') return !report.receipt; // Older workers during an upgrade.
    return report.status === 'opened' && report.receipt?.success === true && Number.isFinite(report.receipt.openedAt);
  }
  if (report.receipt !== undefined) return false;
  if (!/\.(txt|json|lit|msg)$/.test(report.name)) return false;
  if (report.status === 'oversized') return report.text === undefined;
  return (
    ['processed', 'empty', 'invalid-json'].includes(report.status) &&
    typeof report.text === 'string' &&
    report.text.length <= MAX_FILE_LENGTH
  );
}

/** @param {NS} ns */
function collectReports(ns) {
  if (ns.port.isEmpty(INVENTORY_PORT)) return;
  const paths = new Set(ns.ls('home').map((name) => name.replace(/^\//, '')));
  const inventory = loadInventory(ns, paths);
  for (let i = 0; i < 32 && !ns.port.isEmpty(INVENTORY_PORT); i++) {
    /** @type {Report} */
    const report = ns.port.peek(INVENTORY_PORT);
    // Leave unrelated port traffic alone.
    if (report?.format !== INVENTORY_FORMAT) throw new Error('Port in use');
    if (!validReport(report)) {
      ns.print('WARN: Ignoring an invalid Darknet file report.');
      ns.port.read(INVENTORY_PORT);
      continue;
    }
    const { host, name, status, length, text, receipt } = report;
    const path = text === undefined ? null : archiveText(ns, paths, name, text);
    const known = inventory.entries.some(
      (entry) =>
        entry.host === host &&
        entry.name === name &&
        entry.path === path &&
        entry.status === status &&
        entry.receipt?.openedAt === receipt?.openedAt,
    );
    if (!known) {
      inventory.entries.push({ host, name, status, length, path, receipt, firstSeen: Date.now() });
      ns.write(INVENTORY_FILE, JSON.stringify(inventory, null, 2), 'w');
      ns.print('[inventory] ' + host + '/' + name + ' -> ' + (path ?? status));
    }
    // A failed archive or inventory write leaves the report queued for retry.
    ns.port.read(INVENTORY_PORT);
  }
}

/**
 * Checks if an instance of the agent is already running on the current node.
 * @param {import("@ns").NS} ns - The Netscript environment.
 */
function alreadyRunningHere(ns) {
  const filename = ns.getScriptName();
  const host = ns.getHostname();

  return ns.ps(host).find((proc) => proc.filename === filename && proc.pid !== ns.pid);
}

/**
 * Solves the authentication challenge for a given server.
 * @param {import("@ns").NS} ns - The Netscript environment.
 * @param {string} server - The hostname of the server to solve.
 * @returns {Promise<boolean | undefined>} - True if the solver confirmed success.
 */
async function serverSolver(ns, server) {
  // read the modelId and hint to identify a guessing strategy for the password
  const details = ns.dnet.getServerDetails(server);
  switch (details.modelId) {
    case 'ZeroLogon': {
      const result = await ns.dnet.authenticate(server, '');
      if (result.success === false) {
        const log = await ns.dnet.heartbleed(server, { peek: true });
        ns.print(`${YELLOW}Heartbleed log for ${server}: ${log.logs.join('\n')}${RESET}`);
      }
      return result.success;
    }
    case 'FreshInstall_1.0':
      // handle known FreshInstall_1.0 authentication cases
      if (details.passwordFormat === 'alphabetic') {
        if (details.passwordLength === 8) {
          await ns.dnet.authenticate(server, 'password');
        }
      }
      break;
    default:
      ns.print(`${RED}Unknown model: ${details.modelId}${RESET}`);
      return false;
  }
}

/** @param {NS} ns @param {string} host */
function hasCurrentAgent(ns, host) {
  return ns.ps(host).some((proc) => proc.filename === ns.getScriptName() && Number(proc.args[0] ?? 0) >= AGENT_VERSION);
}

/** @param {NS} ns */
async function manageInventory(ns) {
  const owner = alreadyRunningHere(ns);
  if (owner) {
    ns.tprint(`Darknet inventory already running on home (PID ${owner.pid}).`);
    return;
  }
  const program = 'DarkscapeNavigator.exe';
  if (!ns.ls('home', program).some((name) => name.replace(/^\//, '') === program)) {
    ns.tprint(`Darknet inventory is locked. Purchase ${program} through your TOR router and rerun darknet-agent.js.`);
    return;
  }
  if (!ns.dnet.probe().includes('darkweb')) {
    ns.tprint('Cannot reach darkweb. Home will still collect file reports.');
  } else if (!hasCurrentAgent(ns, 'darkweb')) {
    const script = ns.getScriptName();
    if (
      !ns.scp(script, 'darkweb') ||
      !ns.exec(script, 'darkweb', { threads: 1, preventDuplicates: true }, AGENT_VERSION)
    ) {
      ns.tprint('Cannot start agent on darkweb. Home will still collect file reports.');
    }
  }
  ns.tprint(`Darknet inventory listening on port ${INVENTORY_PORT}. Index: ${INVENTORY_FILE}`);
  ns.disableLog('sleep');
  let blocked = false;
  while (true) {
    try {
      collectReports(ns);
      blocked = false;
    } catch {
      if (!blocked) ns.print(`WARN: Inventory paused. Check port ${INVENTORY_PORT} and ${INVENTORY_FILE}. Will retry.`);
      blocked = true;
    }
    await ns.sleep(1000);
  }
}

/** @param {NS} ns */
export async function main(ns) {
  const hostname = ns.getHostname();
  if (hostname === 'home') return manageInventory(ns);

  // If another agent is already running on this node,
  const proc = alreadyRunningHere(ns);
  if (proc) {
    const existingVersion = Number(proc.args[0] ?? 0);
    ns.print(`${YELLOW}Prior instance detected.${RESET}`);
    // check its version and terminate it if it's an older version.
    if (existingVersion < AGENT_VERSION) {
      ns.kill(proc.pid);
    } else {
      // otherwise, exit this instance of the agent.
      return;
    }
  }

  const updateMap = createMapUpdater(ns, hostname);
  while (true) {
    // check neighboring nodes for potential new connections
    const neighbors = ns.dnet.probe();

    updateMap(neighbors);

    // connect to new nodes
    for (const neighbor of neighbors) {
      if (neighbor === 'home') continue;
      const details = ns.dnet.getServerDetails(neighbor);
      if (!details.isConnectedToCurrentServer) {
        // if we can't connect to the node, skip it
        continue;
      }

      // if the node is offline, skip it
      if (!details.isOnline) {
        continue;
      }

      // if the agent is already running on this node with the same or newer version, skip it
      if (hasCurrentAgent(ns, neighbor)) {
        continue;
      }

      // if we don't have a session on the node, try to establish one by attempting the authentication challenge
      if (!details.hasSession) {
        // try to solve the server first
        if (!(await serverSolver(ns, neighbor))) {
          ns.print(`${RED}Failed to solve server: ${neighbor}${RESET}`);
          continue;
        }
      }

      // copy the agent onto the new node
      if (!ns.scp(ns.getScriptName(), neighbor)) {
        ns.print(`${RED}Failed to copy script to: ${neighbor}${RESET}`);
        continue;
      }

      // then execute it
      const pid = ns.exec(ns.getScriptName(), neighbor, { threads: 1, preventDuplicates: true }, AGENT_VERSION);
      if (pid === 0) {
        ns.print(`${RED}Failed to execute script on: ${neighbor}${RESET}`);
      } else {
        ns.print(`${GREEN}Successfully executed script on: ${neighbor}${RESET}`);
      }
    }

    await ns.sleep(5000);
  }
}
