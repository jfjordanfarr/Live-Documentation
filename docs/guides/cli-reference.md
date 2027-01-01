# CLI Reference

_Updated 2026-12-19._

[Set up the CLI](getting-started.md#cli-installation) with Node.js 26 or newer. Try `live-documentation --help` or add `--help` to any command. With a copied CLI, replace `live-documentation` with `node /path/to/cli/live-documentation.cjs` and keep `assets/` beside the script.

In a checkout, append `--` and the options to the npm shortcut below. From another folder use `npm --prefix /path/to/checkout run <script>`. On Windows PowerShell 5.1 use `npm.cmd`.

Paths are relative to where you run the command. Without `--workspace` a workspace command looks for the nearest `.live-documentation.config.json` in that folder or its parents, then falls back to your current folder. Use `--config` to choose a different file. Errors go to `stderr` and exit 1. Add `--stack` for details. See the exit codes for `inspect` and `scan history` below.

`--version` prints the version. The portable CLI’s `--help` also identifies both builds. Compare **Explorer build** with the `generator` meta tag in the HTML source.

## Command Summary

| Compiled CLI | Checkout `npm run` alias | Purpose |
| --- | --- | --- |
| `live-documentation scan` | `npm run live-documentation:generate` | Scan a workspace and write the compact binary stored form (`<root>/scan.fpk` by default) |
| `live-documentation scan history` | `npm run live-documentation:history` | Compute and cache sampled mainline commit history (`<root>/history/history.fpk`) |
| `live-documentation scan leave-out` | `npm run live-documentation:leave-out` | Preview, compose, explain, and save a pre-scan one-list leave-out filter |
| `live-documentation scan board` | `npm run live-documentation:board` | Validate a World Map board and join scans from several folders (an estate) |
| `live-documentation scan lint` | `npm run live-documentation:lint` | Verify `<root>/scan.fpk` integrity, warn about disconnected code files, and count rows without own addresses |
| `live-documentation inspect` | `npm run live-documentation:inspect` | Query dependency paths, neighbours, reachability, held sets, reading stops, groups, communities, history, or shared links (`--view`) |
| `live-documentation link` | `npm run live-documentation:link` | Print an Explorer URL (link format version 4) (`/?s=` / `file://...#s=`) or offline `ld:` view code |
| `live-documentation pack` | `npm run live-documentation:visualize` | Build a static Explorer site bundle (or single-file HTML from `.fpk`); pass `--blank` or `pack scanner` (`live-documentation:scanner`) for the zero-CLI blank browser scanner |
| `live-documentation export` | `npm run live-documentation:export-markdown` | Export canonical Live Doc Markdown on demand from `<root>/scan.fpk` or an explicit `.fpk` file |
| `live-documentation export song` | none | Save the history that a map carries as a song (MP3) or as its notes (MIDI) |
| *(checkout shorthand)* | `npm run live-documentation` | Run `live-documentation:generate` followed by `live-documentation:lint` |

---

## Generation and Pre-Scan Leave-Out

### `live-documentation scan`

Scans a workspace and atomically writes the verified compact binary stored form (`<root>/scan.fpk` by default, or an explicit path via `--stored-form <file>`).

```bash
# Scan in memory and print summary stats without writing
live-documentation scan --dry-run

# Verify that the existing <root>/scan.fpk matches source (exits 1 if missing or different)
live-documentation scan --check

# Preview the Git-modified files with full workspace resolution context
live-documentation scan --changed --dry-run

# Scan another folder into an explicit .fpk file using a leave-out list
live-documentation scan --workspace <folder> --leave-out .live-documentation-leave-out --stored-form scan.fpk
```

| Flag | Description |
| --- | --- |
| `--workspace <path>` | Folder to document (default: nearest ancestor holding `.live-documentation.config.json`, else current directory) |
| `--config <file>` | Configuration file (default: `<workspace>/.live-documentation.config.json` when present) |
| `--root <path>` | Override configured `root` (controls `<root>/scan.fpk` and `<root>/cache/`) |
| `--glob <pattern>` | Override configured `glob` (repeatable; bare positional arguments are treated the same, and a folder such as `.` or `src` means all there is in it) |
| `--include <pattern>` | Include only matching files while keeping full workspace resolution context (repeatable) |
| `--leave-out <file>` | Read a one-list leave-out file (`.gitignore` syntax), bypassing Git ignore discovery |
| `--ignore-case` | Match `--leave-out` pattern names case-insensitively (default on Windows, matching `scan leave-out`) |
| `--case-sensitive` | Match `--leave-out` pattern names case-sensitively (default on Linux/macOS) |
| `--stored-form <file>` | Write the compact binary stored form (`.fpk`) to `<file>` instead of `<root>/scan.fpk` |
| `--dry-run` | Scan in memory and report summary stats without writing (exits `0`) |
| `--check` | Compare a fresh scan against the existing `.fpk` on disk without writing; exit `1` if missing or different |
| `--changed` | Scan only the source files that differ from the last commit, using full workspace context (requires Git). Git says what the last commit holds; the tool compares the files itself, so every committed file below the folder is read once |
| `--cache <file>` | Read and write the local per-file extraction cache at `<file>` |
| `--no-cache` | Ignore and do not write the local per-file extraction cache at `<root>/cache/` |
| `--verbose` | After each reader notice summary, list the affected subjects |
| `-v, --version` | Print the generator's version |

A partial scan (`--changed`, `--include`, or a narrow `--glob`) replaces the saved map when written to the default path. Use `--dry-run` to preview it or `--stored-form ../subset.fpk` to save it separately.

**Ignore and discovery behaviour:**

- An explicit `--leave-out` list replaces automatic ignore handling. The tool always omits its own output directory and `.git`. The scan records counts without the paths or patterns. Each system in an estate has its own list. Check the other systems too if they reference omitted paths.
- In a Git repository, the default is Git’s ignore verdict for untracked files, including nested `.gitignore` files, `.git/info/exclude` and global rules. Git is never invoked inside submodules, nested repositories or symlinked folders. Those paths use the outer rules and plain-text `.gitignore` files. If Git is unavailable or distrusts the folder’s owner, the CLI warns and falls back to plain-text rules. Tracked files may then be excluded, and Git’s global and private exclusions no longer apply.
- Outside Git, discovery reads `.gitignore` files throughout the tree and applies configured `exclude` rules.
- **Unreadable folders:** skipped if ignored by Git or fully covered by `exclude`; otherwise the run stops and names the folder, OS error, and remediation options.
- Links leaving the folder are skipped and counted. A linked output directory stops the scan.
- Lock files (`package-lock.json`, `Cargo.lock`, `uv.lock` and the like) are never on the map, since a tool writes them from a manifest that is.
- What was left out is counted in one line (`Left out: git ignore 12; lock files 2.`), which the scan keeps and the Knowledge Center shows. `skipped` counts something else: files the run took up and could not map.
- For `--changed` and history, the CLI reads the files itself and [limits what it asks Git](../../SECURITY.md#the-scanned-folder-is-read-never-run).
- `<root>/cache/extraction-v1.json` stores local per-file facts. Every scan resolves cross-file references afresh. A tool fingerprint, file stats, a two-second guard for recent changes and content hashes govern reuse. The cache ignores itself in Git. `--dry-run` and `--check` leave it alone on disk. `--no-cache` bypasses it. See [what the cache retains](../../SECURITY.md#local-scans-and-sharing).

**End-of-run coverage report:**

Every run ends by reporting files that could not be fully analyzed:
- **Unsupported** (`archetype: unsupported`): files no reader handles, or files whose extension matches a reader that rejects their contents (such as a non-DataSet `.xsd` or non-.NET `.config`). Binary media (images, fonts, audio) are not counted.
- **Not read:** files of a supported kind where the reader read zero lines (`- Unread Lines: 1-N (the whole file)`).
- **Partly read:** files with specific unread line spans (`- Unread Lines: ...`).

---

### `live-documentation export`

Renders canonical Live Doc Markdown on demand directly from `<root>/scan.fpk` (or an explicit `.fpk` file). Each document is checked against the grammar. A directory export rejects unsafe paths, Windows device names and collisions after case folding or Unicode normalization before writing.

```bash
# Print one scanned file's Live Doc Markdown from <root>/scan.fpk to stdout
live-documentation export --file src/app.ts

# Export every scanned file from <root>/scan.fpk into a directory
live-documentation export --output ./exported-docs

# Write one scanned file's Live Doc Markdown from an explicit .fpk scan to a specific file
live-documentation export --from-stored-form scan.fpk --file src/app.ts --output ./app.md

# Export flat into a directory with a custom suffix and emit a machine-readable JSON summary
live-documentation export scan.fpk --output ./exported-docs --extension .doc.md --json
```

| Flag | Description |
| --- | --- |
| `--from-stored-form <file>` | The `.fpk` scan file, or the saved `.html` map of one folder, to read (may also be given positionally; defaults to `<root>/scan.fpk`) |
| `--workspace <path>` | Workspace root used to locate `<root>/scan.fpk` when no `.fpk` file is passed |
| `--config <file>` | Configuration file used to locate `<root>/scan.fpk` when no `.fpk` file is passed |
| `--file <path>` | Export a single scanned file (exact code path or unique case-insensitive match); prints to stdout unless `--output <file>` is also given |
| `-o, --output <path>` | Without `--file`: export all scanned files flat into directory `<path>` as `<path>/<codePath><ext>`. With `--file`: write that single file's Markdown to `<path>` |
| `--extension <suffix>` | File suffix appended to each exported Markdown file (default: `.md`) |
| `--json` | Emit structured JSON (`{ kind: "export-markdown", mode: "file", codePath, docPath, markdown }` or `{ kind: "export-markdown", mode: "directory", storedForm, outputDir, filesWritten, location }`) |
| `-v, --version` | Print the generator's version |

---

### `live-documentation export song`

Saves the history of a map as a song, as the button beside the speed does on the page: the same map gives the same file, byte for byte. It reads a page or the folder of a site that was made with `pack --scene --history all`, and asks neither Git nor a browser.

```bash
# The whole history at the speed that comes nearest to three minutes
live-documentation export song my-project.html

# A week to a beat, under a name of your own
live-documentation export song my-project.html --speed months --output my-project.mp3

# The notes, for a music program
live-documentation export song dist/explorer --output my-project.mid
```

| Flag | Description |
| --- | --- |
| `--speed <years\|months\|weeks\|days\|each>` | How fast the calendar goes by. Without it, whichever comes nearest to three minutes. The command says which speeds a history can have |
| `--settings <file>` | How it is tuned and what plays: the text that **Copy** gives at the map’s sound desk, in a file. A voice at 0 is silent, as a hidden kind of file is on the page |
| `-o, --output <file>` | Where to write it. A name that ends in `.mid` has the notes, any other the sound. Without it, a file in this folder, named for the project, its span and the speed |

---

### `live-documentation scan leave-out`

Preview the rules without reading source file bodies. **A saved list replaces automatic ignore handling.** Include `--use-found` to start with the folder’s ignore files. Check the result before [using the same list for scanning and packing](getting-started.md#choose-what-to-leave-out).

```bash
# Propose evidence-based build/package exclusions for a folder
live-documentation scan leave-out --workspace ../my-project --use-found --propose

# Seed from discovered .gitignore / .tfignore files and save the flattened list
live-documentation scan leave-out --workspace ../my-project --use-found --propose --write .live-documentation-leave-out

# Explain why a specific file is kept or left out as JSON
live-documentation scan leave-out --workspace ../my-project --leave-out .live-documentation-leave-out --explain src/app.ts --json
```

| Flag | Description |
| --- | --- |
| `--workspace <path>` | Folder to inspect (default: nearest ancestor holding `.live-documentation.config.json`, else current directory) |
| `--leave-out <file>` | Read initial patterns (`.gitignore` syntax) from `<file>` |
| `--use-gitignore`, `--use-found` | Seed the list by flattening discovered `.gitignore` and `.tfignore` files |
| `--propose` | Append evidence-based starting lines for build output (`bin/`, `obj/`) and package folders (`packages/`, `node_modules/`) |
| `--ignore-case` | Match pattern names case-insensitively |
| `--case-sensitive` | Match pattern names case-sensitively (default on Linux) |
| `--own-output <folder>` | Treat `<folder>` as the tool's own output, always left out (repeatable; defaults to configured `root`) |
| `--explain <path>` | Explain why a workspace-relative path is kept or left out (and by which rule/line) |
| `--write <file>` | Write the resulting pattern list text to `<file>` |
| `--json` | Emit structured JSON instead of the plain-text summary |

---

## Validation

### `live-documentation scan lint`

Verifies the stored-form scan (`<root>/scan.fpk` or `--from-stored-form <file>`) and warns about disconnected code files in deterministic path order.

```bash
live-documentation scan lint
live-documentation scan lint --workspace <folder>
live-documentation scan lint --from-stored-form scan.fpk
```

| Flag | Description |
| --- | --- |
| `--workspace <path>`, `--config <file>`, `--root <path>` | Locate `<root>/scan.fpk` (same defaults as `live-documentation scan`) |
| `--from-stored-form <file>` | Check an explicit `.fpk` scan file, or the scan inside a saved `.html` map, instead of `<root>/scan.fpk` |
| `-v, --version` | Print the engine's version |

- **Enforced (exits `1`):** the `.fpk` scan exists and passes canonical `readScan` verification (which enforces canonical relative workspace paths on every target).
- **Warned (exits `0`):** disconnected code files with no dependencies or dependents, and rows that have no address of their own (prints the exact count on every run and lists the files and names when there are any).

---

## Inspection, Pathfinding, and Communities

### `live-documentation inspect`

Traces dependency paths, neighbours, reachability, disconnected groups, Leiden communities, and historical diffs over the Live Doc graph.

```bash
# Shortest path between two files (searches outbound, then inbound)
live-documentation inspect --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts

# Symbol path to the type of the options parameter
live-documentation inspect --from packages/generator/src/generator.ts#generateLiveDocs --to packages/generator/src/generatorCore.ts#GenerateLiveDocsOptions --json

# Direct inbound consumers of a file
live-documentation inspect --from packages/engine/src/config/liveDocumentationConfig.ts --direction inbound

# Everything reachable from a file, both ways
live-documentation inspect --from packages/generator/src/generator.ts --reachable --direction both

# Entry points, reachability, unreachable files, unsupported/unread files, and left-unlinked reasons
live-documentation inspect --reachable

# Disconnected components or emergent Leiden Flow communities of the main component
live-documentation inspect --groups
live-documentation inspect --communities --json

# Connections among a set of held files, folders, symbols, or file internals
live-documentation inspect --held packages/generator/src/generator.ts#generateLiveDocs --held packages/generator/src/generatorCore.ts --beyond

# What a data model is made of, through every file that declares a part of it, down to plain types
live-documentation inspect --made-of packages/explorer/src/shared/types.ts#ExplorerGraphPayload

# Where the name of one field goes on, from the contract to the database column
live-documentation inspect --follow Contracts/PaymentRequest.cs#PaymentRequest/Amount

# Decode a shared Format 4 link or ld: view code against this scan (or pipe directly from `link --view-code`)
live-documentation link --pin packages/explorer/src/client/palette.ts --view-code | live-documentation inspect --view --json

# Query directly from an explicit .fpk scan file, or a map that somebody sent you
live-documentation inspect --from-stored-form scan.fpk --reachable --json
live-documentation inspect --from-stored-form map.html --from src/app.ts --to src/db.ts
```

| Flag | Description |
| --- | --- |
| `--from-stored-form <file>` | Read an explicit `.fpk` scan file instead of `<root>/scan.fpk`, or a saved `.html` map: the scans inside it are read as data and nothing of the page runs. A map of several folders is read as its page shows it, joined. Cannot be combined with `--at`, `--between`, or `--root` |
| `--from <path[#symbol]>` | Starting artifact: file, directory (all files under it; requires `--to` or `--reachable`), or symbol (`path#Symbol`; requires `--to`). Alone, the path of a file that is not there answers with the files that name it (`{ kind: "missing", path, namedBy }` with `--json`) |
| `--to <path[#symbol]>` | Destination artifact: file, directory, or symbol |
| `--reachable` | List every file reachable from `--from` by hop count; without `--from`, report entry points, reached files, unreachable files, unsupported/unread files, test-only files, and `leftUnlinked` reasons |
| `--stops` | Unified reading-stop inventory across the whole scan (or scoped to `--from <file\|dir>`), grouped into the eight closed reasons (`Unanswered`, `Ambiguous`, `Runtime value`, `Internal code`, `Not read`, `Unsupported`, `Left out` [count only], `Unresolved`) |
| `--held <address>` | List every scanned reference among one or more held items (repeat `--held` for each file, directory, `path#Symbol`, or `internals:path`) and count connections beyond them (`{ kind: "held", held, files, among, beyond, notRead }` with `--json`) |
| `--beyond` | With `--held`, list the references to and from files outside the held set instead of only counting them |
| `--made-of <address>` | What a symbol (`path#Symbol`), or each symbol of a file, is made of: a type's fields, what a function takes and gives, the values an enumeration allows, a table's columns, a JSON file's keys. Each has its type, followed through the files that declare it to the last plain one, or to `--max-depth`. It shows no values (`{ kind: "made-of", symbols: [{ address, symbolKind, parts }] }` with `--json`) |
| `--follow <address>` | Where the name of one part of a symbol goes on (`path#Symbol/part`, as `--made-of` lists them): the same name in any case and spelling, in the files that use one another, each under the one it was come to from, with the files between them that do not have it. A likeness of names, and no proof that the value goes there (`{ kind: "same-name", start, places: [{ address, part, type, from, through }] }` with `--json`) |
| `--view [link\|-]` | Decode a shared view against this scan. Omit the value or use `-` for stdin. A differing scan tag produces a note. Retired settings are listed as skipped. See exit codes below. |
| `--groups` | Standalone: list all disconnected components of today's graph |
| `--communities` | Standalone: partition the main connected component into emergent Leiden communities (the same computation 3D Flow uses) |
| `--at <commit>` | Inspect a recorded historical commit (`--from`, `--from` + `--to`, or `--reachable`; takes no `--direction`) |
| `--words` | With `--at` and `--from`, print the file's descriptions and symbol summaries at that commit |
| `--between <a> <b>` | Compare two recorded historical commits (standalone; takes no `--from`, `--to`, `--reachable`, or `--direction`) |
| `--landmarks` | The first step of the history and its largest, by [how much moved on the map](../architecture/change-over-time.md#how-much-a-step-moved), as the Explorer's bar of time marks them. With `--from <dir>`, those of that folder, under every name it had (standalone otherwise; needs a [history](#history)) |
| `--packages` | What the manifests ask for, step by step: which packages came, left, or are asked for at another version. With `--from <dir>`, those of that folder, under every name it had (standalone otherwise; needs a [history](#history)). What comes along with another package is not in it, since only a lock file says that |
| `--direction <outbound\|inbound\|both>` | Traversal direction (`outbound` default for `--from` alone and `--reachable`; with `--to`, omitting `--direction` checks `outbound` then `inbound`) |
| `--max-depth <n>` | Maximum hops. By default `--to` searches without a depth limit and `--reachable` stops at 25 hops. |
| `--json` | Emit machine-readable JSON |
| `--verbose` | Include full symbol lists in output (default: slim) |
| `--workspace`, `--config`, `--root`, `-v`/`--version` | Locate `<root>/scan.fpk` and print engine version |

**Query semantics:**

- **Direct neighbours (`--from` alone):** lists outbound and/or inbound neighbours sorted by path, capped at 200 per direction with any remainder counted. Also prints `Left Unlinked` reasons (`leftUnlinked` in `--json`), author documentation references (`documentation.names` and `documentation.namedBy`, which `--reachable` and paths never traverse), and related Markdown (`Cites:` / `Cited by:`, `documents` in `--json`).
- **Two-way paths (`--from` + `--to`) and exit codes:** without `--direction`, checks `outbound` first and then `inbound`, telling the shortest chain from `--from` to `--to` with `each file uses the next` or `each file is used by the next` (`direction`, `each`, and `verdict` in `--json`). Each step then lists the names that join it, six at most and the rest counted. Request `--direction both` for separate answers in each direction (`forward` and `reverse`; for named queries `kind: "dual-direction-symbol"`). Exit codes for `--to`:
  - `0` — Found at the asked precision (row-to-row for a named query, file-to-file for files or directories; with `--direction both`, the best outcome of the two directions decides).
  - `2` — Found, files only (a named symbol query where the files connect but the scan does not confirm row-to-row evidence).
  - `4` — No path found (walk completed with no route; `3` stays reserved for `history --stop-after`). With an explicit single `--direction`, prints the reverse command when a route runs the other way.
  - `1` — Could not ask (unknown or ambiguous name, invalid flags, unreadable scan, or both ends are the same files).
- **Named endpoints** accept row addresses (`#Get(string)`, `#Order.OrderId`, `#Name~kind`), unique displayed names or stored anchors. Both `inspect` and `link` list candidates for ambiguous names. Quote spaces and escape `#` as `%23`, `'` as `%27` and `%` as `%25`. Use `--held internals:<file>` for references the scan cannot assign to a named row.
- Where several paths are equally short, the answer shows the first one found and says how many there are (`shortestPaths` in JSON).
- Symbol paths need evidence at each end and continuity through intermediate rows. All permitted directions are tried before falling back to files. JSON includes `{ address, kind, path }` for each end, `hops[].references` and a `verdict` of `found-rows`, `found-files` or `no-path`. `--verbose` adds row descriptors. A file-only fallback gives `found: false`, `filePath` and `unconfirmed` (`from`, `to` or `through`). See [worked examples](tracing-impact.md#symbol-level-pathfinding).
- When a path falls short, check the reported reading gaps. For a pipeline rule forbidding a path, require exit 4 and zero counts throughout `notRead`. Terminal text escapes control and bidi override characters.
- **Directory endpoints:** trailing slashes are optional and `.` / `./` names the scan root. Case-insensitive matching resolves unique directories and refuses ambiguous case collisions. When one directory contains the other, the outer directory excludes the inner one so the path crosses the boundary cleanly (`asked` in `--json`).
- `--at` and `--between` use `scan history`. Past commits store file neighbours without full row details or unread-line records. The CLI first matches a row by address, heading or anchor. If only one row matched today’s name and kind at that commit, it can use that name with a warning about overloads. Ambiguity stops the query. Historical symbol paths can at best confirm files (exit 2). Without `notRead` counts they cannot pass an exclusion check.
- `inspect --view` reads Format 4 links (`?s=`, `#s=`, `ld:` or bare code) and plain Explorer addresses. `--json` includes `kind`, `format`, `scan`, `currentScan`, `scanMatches`, `summary`, `state`, `resolved`, `notFound`, `ambiguous` and `droppedSettings`. Its `state` matches `link --json`. Plain text escapes terminal controls and shortens very long missing names. JSON keeps the complete names. Exit 0 means every name resolved uniquely. Exit 5 means the result contains missing or ambiguous names. Invalid, outdated or oversized input exits 1 with empty stdout and a diagnostic that omits the link.

---

## History

### `live-documentation scan history`

Computes a sampled timeline of Live Doc graphs across mainline Git history into one append-only chunked binary companion (`<root>/history/history.fpk`), caching per-commit summaries and content-addressed prose under `<root>/history/<lens>/`.

```bash
live-documentation scan history --step day --since 2026-10-01
live-documentation scan history --every 5 --jobs 4 --remove-superseded
NODE_OPTIONS=--max-old-space-size=8192 live-documentation scan history
```

| Flag | Description |
| --- | --- |
| `--workspace`, `--config` | Target repository and configuration |
| `--step <commit\|day\|week\|month\|tag>` | Mainline commit sampling cadence |
| `--every <n>` | Sample every `n`-th commit (applies only with `--step commit`) |
| `--since <date>` | Earliest commit date to include |
| `--jobs <n>` | Worker process count (default: auto-sized from half available memory and CPU count − 1) |
| `--keep-workers` | Reuse worker processes across consecutive commits (experimental speed-up; cached under a separate lens and marked non-canonical on exit) |
| `--keep-index` | Retain each commit's gzipped derived graph JSON inside the history cache |
| `--no-authors` | Omit commit author names from `history.fpk` |
| `--remove-superseded` | Prune cache folders from older lenses (never removes the companion `--keep-workers` / fresh-worker lens for the same code) |
| `--check-head` | Assert that the final commit's rows, words, and links match `<root>/scan.fpk` (automatic when the working tree is clean at `HEAD`, no `--config` override is passed, and `<root>/scan.fpk` exists) |
| `--rederive` | Re-derive every step from cached summaries instead of resuming from `history-resume.json` |
| `--stop-after <minutes>` | Stop starting new commits after `<minutes>`, keep cached summaries, write no `history.fpk`, and exit `3` |
| `--json` | Emit sequence header followed by one JSON line per step |

**Caching, workers, and failure handling:**

- **Lens keying:** keyed by configuration, non-test engine/generator sources, lockfile entries for packages loaded by summarization, and the runtime's Unicode version (unrelated devDependencies and Node minor bumps preserve the cache).
- **Incremental resume:** when mainline history only grows under an unchanged lens and intact `history-resume.json`, derivation continues from the last written commit; damaged records fall back to full re-derivation automatically.
- **Fresh-worker isolation:** by default each commit runs in a fresh worker process so summaries carry no cross-commit state. Machine failures (disk full, `EMFILE`) are never written into a commit summary: the commit retries once in a fresh worker and aborts the run if it fails again.
- **Unwritten & unmapped lists:** entries a commit tree cannot materialize (dangling symlinks, non-UTF-8 or invalid paths) are logged to `<root>/history/unwritten.txt`; files the generator could not map are logged to `<root>/history/unmapped.txt`.
- **Memory & output:** `NODE_OPTIONS=--max-old-space-size=<MB>` is forwarded to worker processes. Only one history run writes to a history folder at a time. The history directory is derived, self-ignoring, and never committed. See [Change over Time](https://github.com/jfjordanfarr/Live-Documentation/blob/main/docs/architecture/change-over-time.md).

---

## Boards, Explorer Bundles, Scanner, and Share Links

### `live-documentation scan board`

Validates a World Map board markdown file, joins it to the Live Docs, and prints its systems, doors, wires and edge bases, and its stories step by step, with every step that stands on nothing any more.

```bash
live-documentation scan board
live-documentation scan board path/to/board.md --files
live-documentation scan board --json
```

- Reads `[<board.md>]` or the configured `board` (`board.md` in this repo). Accepts `--workspace <path>`, `--config <file>`, and `--files` (lists up to 20 files per system and 20 file edges per wire).
- Board JSON includes `boardPath`, `title`, `scans` (folders, file counts, scanners and omissions), `joined` links, `unjoined` ambiguous names with candidates, `things` with files, `wires` and `issues`. Each wire gives direction, basis and `lines` with file paths, kind, label and any known anchors, parameter or type-only flag. Declared wires have no scanned lines. A declared dependency sets `dependency: true`. Host systems mark test and sample facts and wires as `incidental`. A system rooted in a sample describes the sample itself.
- Syntax or lint faults exit `1`. Missing external scans or unserved declared doors appear under `Wanting` in text or `issues` in JSON and exit `0`. Each folder's leave-out list applies only to that folder's scan: if another folder references paths left out in a neighbour, apply the same rules to both. See [Boards](https://github.com/jfjordanfarr/Live-Documentation/blob/main/docs/architecture/boards.md).

### `live-documentation pack --blank`

Builds the single self-contained HTML scanning page that runs directly from `file://` with zero server and an embedded Tree-sitter runtime and eight language grammars.

```bash
# Build a blank scanning page (default: dist/scanner/live-documentation-scanner.html)
live-documentation pack scanner

# Pre-fill the single-file page from a verified .fpk scan
live-documentation pack scanner --embed scan.fpk --name my-project --output dist/scanner/my-project.html
```

| Flag | Description |
| --- | --- |
| `-o, --output <file>` | Output HTML path (default: `dist/scanner/live-documentation-scanner.html` in the current directory) |
| `--embed <file.fpk>` | Verify and embed a stored-form scan so the file opens directly on the Explorer |
| `--read-only` | With `--embed`, omit the scanner worker and grammars for a smaller snapshot |
| `--name <folderName>` | Display name for the embedded scan (defaults to the `.fpk` basename) |

### `live-documentation pack`

A site needs HTTP. A single HTML file opens directly from disk. A site includes `live-documentation-scanner.html` by default. Both include the whole scan. Subset packing (`--scope`) is unavailable.

```bash
live-documentation pack --output ./public --pretty
live-documentation pack --workspace <folder>
live-documentation pack --from-stored-form scan.fpk --single-file dist/my-map.html
live-documentation pack --workspace . --from-stored-form .live-documentation/scan.fpk --board board.md --single-file dist/Live-Documentation.html --read-only
npx --no-install http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1  # or any static file server
```

| Flag | Description |
| --- | --- |
| `--workspace <path>` | Folder whose `<root>/scan.fpk` to read |
| `--from-stored-form <file>` | Read the graph from an explicit scan. Repeat with `--single-file` for several scans in one HTML file |
| `--single-file <file.html>` | Write a single self-contained HTML Explorer that opens from `file://` (requires `--from-stored-form`; supports `--history` with `--workspace` to embed a lazy base64 `history.fpk`; cannot be combined with `--no-scanner`) |
| `--read-only` | With `--single-file`, omit the scanner worker and grammars |
| `--scanner <address>` | With `--single-file --read-only`, where the empty scanner lies beside a map that is put on a site, such as `./live-documentation-scanner.html` (made by `pack --blank`). **Scan** and **Blank copy** lead there while the map is read over the web |
| `-o, --output <dir>` | Output directory for multi-file site builds (default: `dist/explorer/` in the current directory) |
| `--config <file>` | Configuration override |
| `--leave-out <file>` | Apply a leave-out list alongside today's ignore rules when bundling workspace documents and verifying history. The list applies from the workspace root and from each scan’s root |
| `--ignore-case`, `--case-sensitive` | Repeat the case choice used with `--leave-out`. Without a choice, both ways of matching must keep a path. This includes exceptions such as `!docs/guide.md` |
| `--board <file>` | Include this board (parsed and syntax-checked) and open on World Map. Paths start at the workspace, or the invocation directory for a stored scan without `--workspace`. A site built from a workspace uses its configured board by default. A single file includes a board only when explicitly requested |
| `--history <none\|all\|since <date>\|last <n>>` | History to include. A site includes all available history by default. A single file includes none by default |
| `--scene` | Prepare [the one scene](visualizing-codebase.md#one-scene) of a site ahead of time, with every day of the history it carries and the sound of every change. Takes a minute or two for a long history. Without it the page places today's files itself. With `--single-file` the page opens on it |
| `--no-scanner` | Omit `live-documentation-scanner.html` beside `index.html` |
| `-p, --pretty` | Pretty-print exported JSON data |

With `--from-stored-form` alone, `pack` reads the scan plus any explicit `--board` or `--config`. Use `--workspace` to gather documents or history from disk. Either `--workspace` or `--config` identifies configured samples. Board text includes notes.

**What a site build reads beside the scan:**

- **Scans, links, and account.** A build lists every scan it carries with its number of files, and reads nothing (scan, board, document, or history) through a link that leads out of the workspace.
- A workspace build gathers the full text of scanned documents (Markdown, reStructuredText, AsciiDoc, and plain-text ones such as `LICENSE` and `AUTHORS`) and linked documents omitted solely by `exclude`. Use `bundleExclude` to trim extra documents. Both the path and symlink target must pass current ignore rules. The report counts skipped documents without naming them. Repeat `--leave-out` when packing. The scan stores counts, never the list. Where a count records list omissions and the list is missing, the packer limits documents to files in that scan. Packaging carries the saved scan intact. Rescan after changing the list.
- **History.** A build refuses to export a history whose path table names files that are on disk and that the scan leaves out (even when they appeared only in an earlier step). The refusal gives the count, never the names. A supplied list also applies to names of deleted files in history. `scan history` does not take a leave-out list. Use `--history none` when sharing if those exclusions matter.
- **A prepared scene (`--scene`).** Made from what the build carries. Where it carries a history, git is also asked when each change was made, in what words, and how many lines of which files it touched. Only files that the scan or the carried history names are named. A part of a history says nothing of the time before it.

### `live-documentation link`

Print a share URL (`/?s=…` or `file://…#s=…`) or `ld:…` view code. Links include an eight-digit scan tag when available. Unknown names and conflicting options exit 1. Palette and Mirror stay local.

```bash
live-documentation link --pin packages/explorer/src/client/palette.ts --base http://localhost:8766
live-documentation link --pin packages/engine/src/live-docs/graph.ts#GraphFile --open packages/explorer/src/shared
live-documentation link --pin packages/explorer/src/client/palette.ts --3d --docs hidden
live-documentation link --pin scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts --step 2 --json
live-documentation link --made-of packages/explorer/src/shared/types.ts#ExplorerGraphPayload/nodes/entries
live-documentation link --from-stored-form scan.fpk --pin src/app.ts --3d --layout flow --without-tuning
live-documentation link --pin packages/engine/src/live-docs/graph.ts --3d --layout flow --connected
```

| Flag | Description |
| --- | --- |
| `--from-stored-form <file>` | Read an explicit `.fpk` scan file, or a saved `.html` map, instead of `<root>/scan.fpk` (cannot be combined with `--root`) |
| `--pin <path[#symbol]>` | Pin a file, an exposed symbol (`path#Symbol`), or file internals (`internals:path`); repeatable (last given is newest pin). Cannot pin both a file and its own symbol or internals |
| `--open <directory>` | Open a directory (`.` for scan root; repeatable in order with `--pin`) |
| `--subject <path>` | Set the map subject without pinning it (defaults to newest pinned file) |
| `--to <path[#symbol]>` | Path destination from the last `--pin` or `--open`. Name a different endpoint. The link carries the question even if the scan can establish only a file path |
| `--story <title>` | A story of the board, at its first step or at `--step`. Give it alone. `scan board` prints a board's stories |
| `--told` | With `--to`: tell the path step by step, each step in the scan's own words, out over the board and in again where it leads from one system into another. Opens at the first step or at `--step` |
| `--board <board.md>` | With `--story` or `--told`: the board, in place of the configuration's |
| `--words <shown\|hidden>` | What the code's authors wrote, on the cards (default: shown) |
| `--step <n>` | With `--to` or `--story`, start at a particular step. Count from 1 in the order asked. The command checks the path and position. The Explorer opens at the start if that file or symbol no longer matches that step |
| `--made-of <path#symbol[/part/part]>` | Open a name into what it is made of, or go on into a part of it, as far down as the scan goes (repeatable). Its file is pinned where it is not. `inspect --made-of` prints the parts there are, and a part that opens into nothing is refused with those that do. For the 2D map only |
| `--3d` | Open in 3D Local Map (default: 2D) |
| `--layout <structure\|flow>` | With `--3d`, arrange the map by folder (`structure`, the default) or by connections (`flow`). The 2D map arranges itself by what is pinned, so the command refuses this option without `--3d` |
| `--without-tuning` | Omit `look.settings` (Tuning layout settings) so the recipient keeps their own layout settings for this visit. The link always keeps the asked question (`ask`), opening picture (`start`), and explicit view choices such as popped folders or connection overrides |
| `--connected` | With `--3d --layout flow`, follow connections in both directions from the selected file, pins and opened folders to show their entire connected groups. Incompatible with `--to` and `--open .` |
| `--pop <directory>` | With `--3d --layout flow`, pop a directory bubble open (`.` for scan root; repeatable; refused in Structure) |
| `--connections <shown\|hidden>` | Set **Show connections** for the opening map. In 2D, `shown` draws every connection of the opened folders and pins; `hidden` draws only the pins’ own. Omit this option to use the recipient’s setting. An explicit choice always travels with the link, even with `--without-tuning` |
| `--dark-board <on\|off>` | The World Map's board by night or by day, whose light also falls into the maps of its systems. Works with `--story` and `--told` too. Omit it to use the recipient's setting |
| `--code <shown\|hidden>` | Show or hide code files (default: `shown`) |
| `--tests <shown\|hidden>` | Show or hide test files (default: `shown`) |
| `--assets <shown\|hidden>` | Show or hide binary assets (default: `shown`) |
| `--docs <shown\|hidden>` | Show or hide documents of every format in 2D and 3D (default: `shown`; `Documented` backing marks remain when hidden) |
| `--unsupported <shown\|hidden>` | Show or hide unsupported files in 2D and 3D (default: `shown`; pins/subjects still show) |
| `--base <address>` | Base URL (`http://`, `https://`, or `file://`) or site path without query/fragment (default: none, outputting `/?s=…`; `file://` uses `#s=…`; cannot combine with `--view-code`) |
| `--view-code` | Emit a portable `ld:…` view code instead of a URL (cannot combine with `--base`) |
| `--json` | Emit `{ kind: "link", address, state }`. The state matches `inspect --view --json`. |
| `--workspace`, `--config`, `--root`, `-v`/`--version` | Locate `<root>/scan.fpk` and print engine version |

Plain addresses (`/?view=local&node=<path>` or `/?view=local&dir=<path>`) open a subject without pinning a file; use `live-documentation link` whenever you want a view with explicit pins and layout state.

---

## Related Guides

- [Getting Started](getting-started.md) — First session via scanner HTML or CLI
- [Tracing Impact](tracing-impact.md) — Dependency pathfinding workflows
- [Visualizing Your Codebase](visualizing-codebase.md) — Explorer views and publishing
