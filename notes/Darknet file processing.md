# Darknet file processing

The game requires `DarkscapeNavigator.exe` on `home` to unlock the darknet API. Until you buy it through the TOR router, `run automate.js` skips the locked service and a direct launch on home prints an unlock hint and exits. Neither script makes the purchase. After buying it, rerun the launcher or start the agent directly.

Run `run darknet-agent.js` on `home`. The [agent](../src/darknet-agent.js) starts a worker on `darkweb` if needed and stays on `home` to collect reports. A second home launch reports the manager's PID and exits. If `darkweb` is unavailable at startup, the manager can still collect reports from existing workers.

## Cache rewards

Workers automatically open every `.cache` and `.d.cache` they find. [Opening consumes the cache](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/NetscriptFunctions/Darknet.ts#L286-L300) and [reduces karma](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/DarkNet/effects/cacheFiles.ts#L657-L727). Each success prints the filename, host, reward message and karma change to the terminal and shows the same message in a five-second toast. The worker suppresses the game's default toast. A failed attempt produces a log warning and the worker retries if the cache is still present.

Look for status `opened` in the local map or home inventory. The `receipt` contains `openedAt` and the game's reward details, including `message`, `karmaLoss` and any generated file paths. The worker can resend a saved receipt after the cache has disappeared without repeating either notification. Newly generated readable files enter the ordinary scan on the next pass.

When upgrading, restart the previous home manager to load the new code. The cache API adds [2 GB of script RAM](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/ScriptEditor/NetscriptDefinitions.d.ts#L4878-L4887). If the old and new workers cannot fit at the same time, stop the old worker before relaunching.

## Home inventory

On `home`, use `cat /darknet/inventory.json` after the first report. Each entry records the source host, original path, status, first observation time at home, length when available and the path of the saved copy. The inventory keeps earlier versions. A null path means only metadata was collected.

The manager writes new copies under `/darknet/files/`. It checks the home root, the original path and the archive for matching names and compares the complete text, including whitespace and case. It checks all numbered copies before choosing the first free suffix. For example, three agents can report the same name and produce just two files.

| Source | Original | Contents | Saved path |
| --- | --- | --- | --- |
| darkweb | `notes.txt` | `alpha` | `/darknet/files/notes.txt` |
| beta | `notes.txt` | `ALPHA` | `/darknet/files/notes-1.txt` |
| gamma | `notes.txt` | `alpha` | `/darknet/files/notes.txt` |

The manager reuses exact matches, including files already on `home`. New archive names use the basename and replace characters outside letters, digits, dots, hyphens and underscores with underscores. Text and JSON keep their extensions. Literature and messages are saved as raw text with an extra `.txt` extension. Cache receipts and oversized file metadata go in the index only. Viteburner excludes the inventory and archive from downloads to the project.

Workers send reports over [Netscript port](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/NetscriptFunctions/Port.ts) **4850**. Reserve that port for this script. A full port delays delivery until a later scan. Workers resend currently present files when they restart or detect a new home manager. Home checks the queue once per second, processes up to 32 reports at a time and removes each valid report after saving it. If the index is unreadable, a write fails or another script's message is at the head of the queue, the manager warns and retries. The queue is temporary and resets when the game restarts.

## Local discoveries

Each worker keeps its own `/darknet-map.txt`. Look under `map[hostname].files[filename]` for the latest observation. A clue's `server` field identifies the server named in the clue. The map key identifies where the agent found it. File findings do not trigger solver attempts.

## Handling rules

| File | Purpose and handling |
| --- | --- |
| `.cache` | Claim the reward on the host, print it to the terminal, show a toast and send the receipt to `home`. |
| `.txt` | Read labeled notes and [Bitburner's generated clues](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/DarkNet/effects/effects.ts). Keep named passwords, unnamed reminders, partial hints and common password candidates distinct. |
| `.lit` | Strip markup and look for labeled clues in the literature. Never render the HTML. |
| `.msg` | Read messages as plain text and look for the same labels as in notes. |
| `.json` | Parse JSON and collect recognized fields from each object, including nested objects and arrays. On a syntax error, save the exact input in `raw` with status `invalid-json`. |

Recognized fields include `server`, `modelId`, `password`, `passwordHint`, `passwordLength`, `passwordFormat` and `data`. Text labels accept `:` or `=`. The agent also accepts `hostname`, `model`, `hint` and `clue` as aliases. It stores results in `findings` and leaves the original readable files intact. Logs show file names and counts or status, without clue values.

## Refresh and recovery

- A scan visits each supported path once and excludes the root map. The agent reads text and JSON again when creation or modification time changes. It ignores access time. [Netscript metadata](https://github.com/bitburner-official/bitburner-src/blob/v3.0.2/src/NetscriptFunctions.ts#L1053-L1083) is unavailable for messages and literature, so the agent tracks these fixed game assets by name.
- When a file disappears, its last observation stays in the map with `missing: true`. Reappearance triggers a fresh observation. Use the stored status to distinguish empty files and files longer than 65,536 UTF-16 code units. The length check happens after reading because metadata omits file size. Oversized content is neither parsed nor stored.
- A read failure leaves the last good observation intact. The agent retries on the next scan and warns once per failure. If the map is unreadable or has an unexpected structure, the agent leaves it untouched and keeps discoveries in memory. They persist across restarts only after a successful save.

Run `node --test tools/darknet*.test.mjs` for the simulated Netscript checks.
