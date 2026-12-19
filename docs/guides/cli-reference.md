# CLI Reference

_Current as of 2026-12-19. Sole canonical reference for all user-facing Live Documentation CLI commands and flags._

All commands run through the compiled 5-verb `live-documentation` CLI (`dist/cli/`, built by `npm run build` and exposed in root `package.json` `"bin"` as `dist/cli/live-documentation.cjs`), or via the checkout `npm run <script> [-- <options>]` aliases (or `npm --prefix <checkout> run <script> [-- <options>]` from another folder). Copy the entire `dist/cli/` folder (`live-documentation.cjs` and its sibling `assets/` directory together) anywhere with Node 26 to run it standalone with no `tsx` and no `node_modules/`.

- **Windows PowerShell 5.1:** write `npm.cmd` in place of `npm` when using checkout aliases (for example, `npm.cmd run live-documentation:generate -- --workspace <folder>`) to bypass `npm.ps1`, which can be blocked by execution policy or strip `--`.
- **Workspace resolution:** relative paths are taken from the directory you run the command from. Without `--workspace`, a command targets the nearest ancestor directory containing `.live-documentation.config.json`, or the current directory if none exists.
- **Conventions:** every command prints help on `-h` / `--help`, refuses unknown options in one line on `stderr`, and exits `1` on input errors or failure (`inspect --to` also uses `2` for file-path-only and `4` for no path found; `inspect --view` uses `5` when a valid link has missing or ambiguous names; `history --stop-after` uses `3`). Pass `--stack` on any command to print the underlying stack trace. Every command reads `<workspace>/.live-documentation.config.json` unless `--config <file>` overrides it.

> **Note:** Contributor tooling (test suites, oracle graders, layout lab, real-repository proof, SlopCop audits) is documented in [Internal Tooling](../internal-tooling.md). Feature parity with the Explorer UI is tracked in [Parity](../parity.md).

---

## Command Summary

| Compiled CLI | Checkout `npm run` alias | Purpose |
| --- | --- | --- |
| `live-documentation scan` | `npm run live-documentation:generate` | Scan a workspace and write the compact binary stored form (`<root>/scan.fpk` by default) |
| `live-documentation scan history` | `npm run live-documentation:history` | Compute and cache sampled mainline commit history (`<root>/history/history.fpk`) |
| `live-documentation scan leave-out` | `npm run live-documentation:leave-out` | Preview, compose, explain, and save a pre-scan one-list leave-out filter |
| `live-documentation scan board` | `npm run live-documentation:board` | Validate a World Map board file and join it to the workspace and estate `.fpk` scans |
| `live-documentation scan lint` | `npm run live-documentation:lint` | Verify `<root>/scan.fpk` integrity, warn about disconnected code files, and count rows without own addresses |
| `live-documentation inspect` | `npm run live-documentation:inspect` | Query dependency paths, neighbours, reachability, held sets, reading stops, groups, communities, history, or shared links (`--view`) |
| `live-documentation link` | `npm run live-documentation:link` | Print a verified Format 4 Explorer URL (`/?s=` / `file://...#s=`) or offline `ld:` view code |
| `live-documentation pack` | `npm run live-documentation:visualize` | Build a static Explorer site bundle (or single-file HTML from `.fpk`); pass `--blank` or `pack scanner` (`live-documentation:scanner`) for the zero-CLI blank browser scanner |
| `live-documentation export` | `npm run live-documentation:export-markdown` | Export canonical Live Doc Markdown on demand from `<root>/scan.fpk` or an explicit `.fpk` file |
| *(checkout shorthand)* | `npm run live-documentation` | Run `live-documentation:generate` followed by `live-documentation:lint` |

---

## Generation and Pre-Scan Leave-Out

### `live-documentation:generate`

Scans a workspace and atomically writes the verified compact binary stored form (`<root>/scan.fpk` by default, or an explicit path via `--stored-form <file>`).

```bash
# Scan in memory and print summary stats without writing
npm run live-documentation:generate -- --dry-run

# Verify that the existing <root>/scan.fpk matches source (exits 1 if missing or different)
npm run live-documentation:generate -- --check

# Scan only Git-modified files with full workspace resolution context
npm run live-documentation:generate -- --changed

# Scan another folder into an explicit .fpk file using a leave-out list
npm run live-documentation:generate -- --workspace <folder> --leave-out .live-documentation-leave-out --stored-form scan.fpk
```

| Flag | Description |
| --- | --- |
| `--workspace <path>` | Folder to document (default: nearest ancestor holding `.live-documentation.config.json`, else current directory) |
| `--config <file>` | Configuration file (default: `<workspace>/.live-documentation.config.json` when present) |
| `--root <path>` | Override configured `root` (controls `<root>/scan.fpk` and `<root>/cache/`) |
| `--glob <pattern>` | Override configured `glob` (repeatable; bare positional arguments are treated the same) |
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

**Ignore and discovery behaviour:**

- **With `--leave-out <file>`:** the explicit one-list file is the sole ignore source (alongside the tool's own output folder and `.git`), matching the browser scanning page's leave-out model and recording left-out counts (never paths or patterns) in the scan head via the shared `leftOutRecord` wording. A leave-out list applies only to the folder being scanned: in a multi-folder estate where another folder references paths you left out here, apply the same rules to both folders.
- **Inside a Git repository (without `--leave-out`):** Git's own ignore verdict (`git ls-files --others --ignored --exclude-standard --directory`) governs the outer repository's files, including nested `.gitignore`, sparse-checkout excludes, `.git/info/exclude`, and global excludes; tracked files are never left out, and the scan head records the resulting counts under Git ignore rules and configuration `exclude`. Submodules, nested Git repositories, and symlinked directories are never passed to `git` — they are judged by the outer ignore rules and plain-text `.gitignore` files across the folder hierarchy (with a warning for unjudged nested or symlinked paths). If Git cannot be asked at all (not on `PATH` or untrusted owner), `generate` warns and falls back to plain-text `.gitignore` files across the folder hierarchy (so a tracked file matching `.gitignore` may be left out, while `.git/info/exclude` and global excludes are not read).
- **Outside a Git repository:** plain-text `.gitignore` files across the folder hierarchy and `exclude` apply; nested folders containing `.git` are judged by those same plain-text `.gitignore` files without invoking `git` inside them.
- **Unreadable folders:** skipped if ignored by Git or fully covered by `exclude`; otherwise the run stops and names the folder, OS error, and remediation options.
- **Links out of the folder:** a symbolic link is followed only when it leads to a place inside the scanned folder. One that leads anywhere else is not listed and not read, and the run ends by saying how many there were, by the links' own paths. A scan also refuses to write when its output folder is itself reached through a link.
- **What Git is allowed to do:** the tool puts only a short list of questions to Git, all about what Git has stored, and refuses any other before Git is started. No command has Git read a file of the folder: `--changed` and the history command read the files themselves. See [SECURITY.md](../../SECURITY.md#the-scanned-folder-is-read-never-run).
- **Per-file extraction cache:** scans persist pure per-file syntax facts and reading metadata in `<root>/cache/extraction-v1.json`. The cache is local, self-ignored via `<root>/cache/.gitignore`, never committed, and never written during `--dry-run`, `--check`, or `--no-cache`. Before saving, the generator drops any entry whose reading changed under leave-out withholding or whose raw pre-resolution facts might name a left-out path (including qualified dotted or colon-separated module and namespace references); plain declared identifier names remain where kept code writes them. Pass `--no-cache` when you want no local cache on disk. Cross-file resolution always runs fresh across the whole current workspace, and entries are invalidated automatically by tool fingerprint, file size/mtime (with a 2-second racy-mtime guard), and SHA-256 content hash without requiring Git.

**End-of-run coverage report:**

Every run ends by reporting files that could not be fully analyzed:
- **Unsupported** (`archetype: unsupported`): files no reader handles, or files whose extension matches a reader that rejects their contents (such as a non-DataSet `.xsd` or non-.NET `.config`). Binary media (images, fonts, audio) are not counted.
- **Not read:** files of a supported kind where the reader read zero lines (`- Unread Lines: 1-N (the whole file)`).
- **Partly read:** files with specific unread line spans (`- Unread Lines: ...`).

---

### `live-documentation:export-markdown`

Renders canonical Live Doc Markdown on demand directly from `<root>/scan.fpk` (or an explicit `.fpk` file). Every rendered document is verified through the Live Doc grammar parser (`parseLiveDoc`), and directory exports enforce all Section 9 cross-platform path-safety guarantees (no traversal, colons, trailing spaces/dots, Windows reserved device names, or case/Unicode normalization collisions) before writing any byte to disk.

```bash
# Print one scanned file's Live Doc Markdown from <root>/scan.fpk to stdout
npm run -s live-documentation:export-markdown -- --file src/app.ts

# Export every scanned file from <root>/scan.fpk into a directory
npm run live-documentation:export-markdown -- --output ./exported-docs

# Write one scanned file's Live Doc Markdown from an explicit .fpk scan to a specific file
npm run live-documentation:export-markdown -- --from-stored-form scan.fpk --file src/app.ts --output ./app.md

# Export flat into a directory with a custom suffix and emit a machine-readable JSON summary
npm run live-documentation:export-markdown -- scan.fpk --output ./exported-docs --extension .doc.md --json
```

| Flag | Description |
| --- | --- |
| `--from-stored-form <file>` | Explicit `.fpk` stored-form scan file to read (may also be given positionally; defaults to `<root>/scan.fpk`) |
| `--workspace <path>` | Workspace root used to locate `<root>/scan.fpk` when no `.fpk` file is passed |
| `--config <file>` | Configuration file used to locate `<root>/scan.fpk` when no `.fpk` file is passed |
| `--file <path>` | Export a single scanned file (exact code path or unique case-insensitive match); prints to stdout unless `--output <file>` is also given |
| `-o, --output <path>` | Without `--file`: export all scanned files flat into directory `<path>` as `<path>/<codePath><ext>`. With `--file`: write that single file's Markdown to `<path>` |
| `--extension <suffix>` | File suffix appended to each exported Markdown file (default: `.md`) |
| `--json` | Emit structured JSON (`{ kind: "export-markdown", mode: "file", codePath, docPath, markdown }` or `{ kind: "export-markdown", mode: "directory", storedForm, outputDir, filesWritten, location }`) |
| `-v, --version` | Print the generator's version |

---

### `live-documentation:leave-out`

CLI twin of the scanning page's one-list leave-out screen. Evaluates what a scan keeps and leaves out without reading source file bodies, explains individual path verdicts, and writes reusable pattern lists.

```bash
# Propose evidence-based build/package exclusions for a folder
npm run live-documentation:leave-out -- --workspace ../my-project --propose

# Seed from discovered .gitignore / .tfignore files and save the flattened list
npm run live-documentation:leave-out -- --workspace ../my-project --use-gitignore --write .live-documentation-leave-out

# Explain why a specific file is kept or left out as JSON
npm run live-documentation:leave-out -- --workspace ../my-project --leave-out .live-documentation-leave-out --explain src/app.ts --json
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

### `live-documentation:lint`

Verifies the stored-form scan (`<root>/scan.fpk` or `--from-stored-form <file>`) through canonical `readScan` decoding and warns about disconnected code files in deterministic path order.

```bash
npm run live-documentation:lint
npm run live-documentation:lint -- --workspace <folder>
npm run live-documentation:lint -- --from-stored-form scan.fpk
```

| Flag | Description |
| --- | --- |
| `--workspace <path>`, `--config <file>`, `--root <path>` | Locate `<root>/scan.fpk` (same defaults as `live-documentation:generate`) |
| `--from-stored-form <file>` | Check an explicit stored-form (`.fpk`) scan file instead of `<root>/scan.fpk` |
| `-v, --version` | Print the engine's version |

- **Enforced (exits `1`):** the `.fpk` scan exists and passes canonical `readScan` verification (which enforces canonical relative workspace paths on every target).
- **Warned (exits `0`):** disconnected code files with no dependencies or dependents, and rows that have no address of their own (prints the exact count on every run and lists the files and names when there are any).

---

## Inspection, Pathfinding, and Communities

### `live-documentation:inspect`

Traces dependency paths, neighbours, reachability, disconnected groups, Leiden communities, and historical diffs over the Live Doc graph.

```bash
# Shortest path between two files (searches outbound, then inbound)
npm run live-documentation:inspect -- --from scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts

# Symbol path to the type of the options parameter
npm run live-documentation:inspect -- --from packages/generator/src/generator.ts#generateLiveDocs --to packages/generator/src/generatorCore.ts#GenerateLiveDocsOptions --json

# Direct inbound consumers of a file
npm run live-documentation:inspect -- --from packages/engine/src/config/liveDocumentationConfig.ts --direction inbound

# Everything reachable from a file, both ways
npm run live-documentation:inspect -- --from packages/generator/src/generator.ts --reachable --direction both

# Entry points, reachability, unreachable files, unsupported/unread files, and left-unlinked reasons
npm run live-documentation:inspect -- --reachable

# Disconnected components or emergent Leiden Flow communities of the main component
npm run live-documentation:inspect -- --groups
npm run live-documentation:inspect -- --communities --json

# Connections among a set of held files, folders, symbols, or file internals
live-documentation inspect --held packages/generator/src/generator.ts#generateLiveDocs --held packages/generator/src/generatorCore.ts --beyond

# Decode a shared Format 4 link or ld: view code against this scan (or pipe directly from `link --view-code`)
live-documentation link --pin packages/explorer/src/client/palette.ts --view-code | live-documentation inspect --view --json

# Query directly from an explicit .fpk stored-form scan file
npm run live-documentation:inspect -- --from-stored-form scan.fpk --reachable --json
```

| Flag | Description |
| --- | --- |
| `--from-stored-form <file>` | Read the graph from an explicit `.fpk` scan file instead of `<root>/scan.fpk` (cannot be combined with `--at`, `--between`, or `--root`) |
| `--from <path[#symbol]>` | Starting artifact: file, directory (all files under it; requires `--to` or `--reachable`), or symbol (`path#Symbol`; requires `--to`) |
| `--to <path[#symbol]>` | Destination artifact: file, directory, or symbol |
| `--reachable` | List every file reachable from `--from` by hop count; without `--from`, report entry points, reached files, unreachable files, unsupported/unread files, test-only files, and `leftUnlinked` reasons |
| `--stops` | Unified reading-stop inventory across the whole scan (or scoped to `--from <file\|dir>`), grouped into the eight closed reasons (`Unanswered`, `Ambiguous`, `Runtime value`, `Internal code`, `Not read`, `Unsupported`, `Left out` [count only], `Unresolved`) |
| `--held <address>` | List every scanned reference among one or more held items (repeat `--held` for each file, directory, `path#Symbol`, or `internals:path`) and count connections beyond them (`{ kind: "held", held, files, among, beyond, notRead }` with `--json`) |
| `--beyond` | With `--held`, list the references to and from files outside the held set instead of only counting them |
| `--view [link\|-]` | Decode a Format 4 URL (`?s=` / `#s=`), `ld:` view code, bare packed code, or plain Explorer address against this scan (omit value or pass `-` to read from stdin). Exits `0` when every asked name resolves uniquely (printing a calm note to `stderr` if scan tags differ, and listing retired settings as skipped), `5` when decoded with missing or ambiguous names, or `1` with empty `stdout` and one-line `stderr` on refusal |
| `--groups` | Standalone: list all disconnected components of today's graph |
| `--communities` | Standalone: partition the main connected component into emergent Leiden communities (the same computation 3D Flow uses) |
| `--at <commit>` | Inspect a recorded historical commit (`--from`, `--from` + `--to`, or `--reachable`; takes no `--direction`) |
| `--words` | With `--at` and `--from`, print the file's descriptions and symbol summaries at that commit |
| `--between <a> <b>` | Compare two recorded historical commits (standalone; takes no `--from`, `--to`, `--reachable`, or `--direction`) |
| `--direction <outbound\|inbound\|both>` | Traversal direction (`outbound` default for `--from` alone and `--reachable`; with `--to`, omitting `--direction` checks `outbound` then `inbound`) |
| `--max-depth <n>` | Maximum hops. By default `--to` searches without a depth limit and `--reachable` stops at 25 hops. |
| `--json` | Emit machine-readable JSON |
| `--verbose` | Include full symbol lists in output (default: slim) |
| `--workspace`, `--config`, `--root`, `-v`/`--version` | Locate `<root>/scan.fpk` and print engine version |

**Query semantics:**

- **Direct neighbours (`--from` alone):** lists outbound and/or inbound neighbours sorted by path, capped at 200 per direction with any remainder counted. Also prints `Left Unlinked` reasons (`leftUnlinked` in `--json`), author documentation references (`documentation.names` and `documentation.namedBy`, which `--reachable` and paths never traverse), and related Markdown (`Cites:` / `Cited by:`, `documents` in `--json`).
- **Two-way paths (`--from` + `--to`) and exit codes:** without `--direction`, checks `outbound` first and then `inbound`, telling the shortest chain from `--from` to `--to` with `each file uses the next` or `each file is used by the next` (`direction`, `each`, and `verdict` in `--json`). Request `--direction both` for separate answers in each direction (`forward` and `reverse`; for named queries `kind: "dual-direction-symbol"`). Exit codes for `--to`:
  - `0` — Found at the asked precision (row-to-row for a named query, file-to-file for files or directories; with `--direction both`, the best outcome of the two directions decides).
  - `2` — Found, files only (a named symbol query where the files connect but the scan does not confirm row-to-row evidence).
  - `4` — No path found (walk completed with no route; `3` stays reserved for `history --stop-after`). With an explicit single `--direction`, prints the reverse command when a route runs the other way.
  - `1` — Could not ask (unknown or ambiguous name, invalid flags, unreadable scan, or both ends are the same files).
- **Named endpoints** accept a row address (`#Get(string)`, `#Order.OrderId`, `#Name~kind`), a unique displayed name, or a stored anchor; `--held` also accepts `internals:<file>` for what a file does outside its named symbols. Quote an argument if it contains spaces (escape `#` as `%23`, `'` as `%27`, `%` as `%25`). Both `inspect` and `link` reject ambiguous names and list each candidate by its address. A symbol path needs a reference on each named row and continuity through each intermediate row. The search tries all permitted directions for that evidence before falling back to files. In JSON, each named question or hop end carries `{ address, kind, path }` (and `--verbose` emits one symbol descriptor per row), `verdict` is `"found-rows"`, `"found-files"`, or `"no-path"`, and `hops[].references` holds the evidence. A file route alone for a named question exits `2` with `found: false`, `verdict: "found-files"`, `filePath`, and `unconfirmed` (`from`, `to`, or `through`). Whenever a `--to` query falls short of the question asked (file path only or no path found), plain text prints what was not read on the files a path could pass through (partly read, not read, unsupported, unanswered names, left unlinked, left out) and `--json` carries the structured `notRead` report; no path found does not mean nothing connects. A "must not reach" pipeline check passes only on exit `4` with every `notRead` count at zero. Terminal output escapes control bytes (`< 0x20` other than newlines) and Unicode bidi overrides in scanned names. See [two worked examples](tracing-impact.md#symbol-level-pathfinding).
- **Directory endpoints:** trailing slashes are optional and `.` / `./` names the scan root. Case-insensitive matching resolves unique directories and refuses ambiguous case collisions. When one directory contains the other, the outer directory excludes the inner one so the path crosses the boundary cleanly (`asked` in `--json`).
- **History inspection (`--at`, `--between`):** reads the derived history written by `live-documentation:history`. Because a past commit stores file neighbours only without full row-level parameter types, holders, or unread-line records, a named query at a past commit resolves a row by address, heading, or anchor first and falls back to matching by name and kind (via today's scan) when a single matching row stood at that commit — stating explicitly that it was taken by name and may be another overload, and refusing as not known at this precision when several rows shared that name then. A named query at a past commit can reach file-level evidence (`2`) at best and carries no `notRead` counts; a "must not reach" check cannot pass on a past commit.
- **Shared view inspection (`--view`):** validates any Format 4 link (`?s=`, `#s=`, `ld:`, bare packed code) or plain Explorer address through the Explorer's own reader and single resolution gate (`Asking = "link"`). With `--json`, emits `{ kind: "view", format: 4, scan, currentScan, scanMatches, summary, state, resolved, notFound, ambiguous, droppedSettings }`, where `state` equals the Format 4 payload emitted by `link --json`. Every single-line printed name escapes control bytes (`< 0x20` including `\r` and `\n`, `0x7F–0x9F`), Unicode line/paragraph separators (`U+2028`, `U+2029`), and bidi marks, and caps overly long absent names while stating their original length; JSON output stays lossless while escaping raw terminal-unsafe bytes. Exit `0` means every asked name resolved uniquely; exit `5` means the link decoded cleanly and printed its full answer while one or more names were absent or ambiguous in this scan; exit `1` means the link was refused whole (for example Format 3, oversized input, or malformed text), printing nothing on `stdout` and a single line on `stderr` echoing nothing of the link.

---

## History

### `live-documentation:history`

Computes a sampled timeline of Live Doc graphs across mainline Git history into one append-only chunked binary companion (`<root>/history/history.fpk`), caching per-commit summaries and content-addressed prose under `<root>/history/<lens>/`.

```bash
npm run live-documentation:history -- --step day --since 2026-10-01
npm run live-documentation:history -- --every 5 --jobs 4 --remove-superseded
NODE_OPTIONS=--max-old-space-size=8192 npm run live-documentation:history
```

| Flag | Description |
| --- | --- |
| `--workspace`, `--config` | Target repository and configuration |
| `--step <commit\|day\|week\|tag>` | Mainline commit sampling cadence |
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
- **Memory & output:** `NODE_OPTIONS=--max-old-space-size=<MB>` is forwarded to worker processes. Only one history run writes to a history folder at a time. The history directory is derived, self-ignoring, and never committed. See [Change over Time](../architecture/change-over-time.md).

---

## Boards, Explorer Bundles, Scanner, and Share Links

### `live-documentation:board`

Validates a World Map board markdown file, joins it to the Live Docs, and prints its systems, doors, wires, and edge bases.

```bash
npm run live-documentation:board
npm run live-documentation:board -- path/to/board.md --files
npm run -s live-documentation:board -- --json
```

- Reads `[<board.md>]` or the configured `board` (`board.md` in this repo). Accepts `--workspace <path>`, `--config <file>`, and `--files` (lists up to 20 files per system and 20 file edges per wire).
- `--json` prints `boardPath`, `title`, `scans` (each scan's folder, file count, scanner and left-out counts), `joined` (each link made between two scans), `unjoined` (each name several scans answer, with the candidates), `things`, `wires` and `issues`. Each thing lists all its files. Each wire carries its direction, basis and complete `lines` list. A line records both paths, kind, label and any known symbol anchors, parameter or type-only flag. A declared wire has no scanned lines. A declared `depends on` also has `dependency: true`. On a host system, `incidental` contains the openings, unresolved names and dependencies found in tests or configured samples. A wire involving those files has `incidental: true`. A piece rooted inside a sample describes that sample in its own right.
- Syntax or lint faults exit `1`. Missing external scans or unserved declared doors appear under `Wanting` in text or `issues` in JSON and exit `0`. Each folder's leave-out list applies only to that folder's scan: if another folder references paths left out in a neighbour, apply the same rules to both. See [Boards](../architecture/boards.md).

### `live-documentation:scanner`

Builds the single self-contained HTML scanning page that runs directly from `file://` with zero server and an embedded Tree-sitter runtime and eight language grammars.

```bash
# Build a blank scanning page (default: dist/scanner/live-documentation-scanner.html)
npm run live-documentation:scanner

# Pre-fill the single-file page from a verified .fpk scan
npm run live-documentation:scanner -- --embed scan.fpk --name my-project --output dist/scanner/my-project.html
```

| Flag | Description |
| --- | --- |
| `-o, --output <file>` | Output HTML path (default: `dist/scanner/live-documentation-scanner.html` in the current directory) |
| `--embed <file.fpk>` | Verify and embed a stored-form scan so the file opens directly on the Explorer |
| `--read-only` | With `--embed`, omit the scanner worker and grammars for a smaller snapshot |
| `--name <folderName>` | Display name for the embedded scan (defaults to the `.fpk` basename) |

### `live-documentation:visualize`

Compiled CLI: `live-documentation pack` (`live-documentation pack --blank` or `live-documentation pack scanner` for the blank single-file browser scanner).

Builds a self-contained static Explorer site bundle (served over HTTP), or a single-file HTML Explorer via `--single-file <file.html>` (which requires `--from-stored-form`). By default, multi-file site builds also emit a blank `live-documentation-scanner.html` beside `index.html`. Subset packing (`--scope`) is intentionally unavailable and explicitly refused until subset cut verification is complete.

```bash
npm run live-documentation:visualize -- --output ./public --pretty
npm run live-documentation:visualize -- --workspace <folder>
npm run live-documentation:visualize -- --from-stored-form scan.fpk --single-file dist/my-map.html
npm run live-documentation:visualize -- --workspace . --from-stored-form .live-documentation/scan.fpk --board board.md --single-file dist/Live-Documentation.html --read-only
npx --no-install http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1  # or any static file server
```

| Flag | Description |
| --- | --- |
| `--workspace <path>` | Folder whose `<root>/scan.fpk` to read |
| `--from-stored-form <file>` | Read the graph from an explicit `.fpk` scan file instead of `<root>/scan.fpk` (does not infer a workspace or read documents/history from disk unless `--workspace` is also given; repeat with `--single-file` to pack multiple `.fpk` scans into one estate HTML) |
| `--single-file <file.html>` | Write a single self-contained HTML Explorer that opens from `file://` (requires `--from-stored-form`; supports `--history` with `--workspace` to embed a lazy base64 `history.fpk`; cannot be combined with `--no-scanner`) |
| `--read-only` | With `--single-file`, omit the scanner worker and grammars |
| `-o, --output <dir>` | Output directory for multi-file site builds (default: `dist/explorer/` in the current directory) |
| `--config <file>` | Configuration override |
| `--leave-out <file>` | Apply a leave-out list alongside today's ignore rules when bundling workspace documents and verifying history |
| `--board <file>` | Include this board (parsed and syntax-checked) and open on World Map. Paths start at the workspace, or the invocation directory for a stored scan without `--workspace`. A site built from a workspace uses its configured board by default. A single file includes a board only when explicitly requested |
| `--history <none\|all\|since <date>\|last <n>>` | History to include. A site includes all available history by default. A single file includes none by default |
| `--no-scanner` | Omit `live-documentation-scanner.html` beside `index.html` |
| `-p, --pretty` | Pretty-print exported JSON data |

With `--from-stored-form`, the command never infers a workspace folder from the scan's embedded `root`. Without `--workspace`, only the `.fpk` (plus any explicit `--board` or `--config`) is read, and no sibling documents or history are gathered from disk. Pass `--workspace <dir>` to bundle documents or history, and `--workspace` or `--config` to identify configured sample folders. A single file includes the requested board text, including its notes. Check what you are sharing.

**What a site build reads beside the scan:**

- **Scans, links, and account.** A build lists every scan it carries with its number of files, and reads nothing (scan, board, document, or history) through a link that leads out of the workspace.
- **Linked documents.** When reading from a workspace, a build carries the whole text of each Markdown document in the scan, and of a document a kept file links to when the configuration's `exclude` is what kept that document out of the scan (trim those with `bundleExclude`). It reads a document only where today's ignore rules (and any `--leave-out` list passed to `pack`) keep both its path and any symlink target inside the workspace. The build says how many linked documents it left out, without naming them. A leave-out list passed to `generate --leave-out` is not saved inside `scan.fpk`: pass `--leave-out <file>` to `pack` / `visualize` as well (or add the paths to `.gitignore` / `bundleExclude`, or re-scan).
- **History.** A build refuses to export a history whose path table names files that are on disk and that the scan leaves out (even when they appeared only in an earlier step). The refusal gives the count, never the names. Run `live-documentation:history` again after the scan, or pass `--history none`.

### `live-documentation:link`

Compiled CLI: `live-documentation link`.

Prints a Format 4 Explorer share URL (`/?s=…` or `file://…#s=…`) or offline `ld:…` view code using the Explorer's own state encoder (`packLink`), carrying the scan's 8-hex tag when known. Refuses unknown files, directories, symbols, or conflicting options on `stderr` with exit `1`. Palette and Mirror state are viewer-local and never encoded in links.

```bash
npm run -s live-documentation:link -- --pin packages/explorer/src/client/palette.ts --base http://localhost:8766
npm run live-documentation:link -- --pin packages/engine/src/live-docs/graph.ts#GraphFile --open packages/explorer/src/shared
npm run live-documentation:link -- --pin packages/explorer/src/client/palette.ts --3d --docs hidden
npm run live-documentation:link -- --pin scripts/live-documentation/generate.ts --to packages/engine/src/live-docs/core.ts --step 2 --json
npm run -s live-documentation:link -- --open packages/stored-form/src --show-symbols all packages/stored-form/src/historyPack.ts
npm run -s live-documentation:link -- --from-stored-form scan.fpk --pin src/app.ts --3d --layout flow --without-tuning
npm run -s live-documentation:link -- --pin packages/engine/src/live-docs/graph.ts --3d --layout flow --connected
```

| Flag | Description |
| --- | --- |
| `--from-stored-form <file>` | Read the graph from an explicit `.fpk` scan file instead of `<root>/scan.fpk` (cannot be combined with `--root`) |
| `--pin <path[#symbol]>` | Pin a file, an exposed symbol (`path#Symbol`), or file internals (`internals:path`); repeatable (last given is newest pin). Cannot pin both a file and its own symbol or internals |
| `--open <directory>` | Open a directory (`.` for scan root; repeatable in order with `--pin`) |
| `--open-connected <directory>` | Show a directory's files connected to the pins rather than the whole directory (repeatable) |
| `--subject <path>` | Set the map subject without pinning it (defaults to newest pinned file) |
| `--to <path[#symbol]>` | Path destination from the last `--pin` or `--open`. Name a different endpoint. The link carries the question even if the scan can establish only a file path |
| `--step <n>` | With `--to`, start at a particular step. Count from 1 in the order asked. The command checks the path and position. The Explorer opens at the start if that file or symbol no longer matches that step |
| `--show-symbols <connected\|all> <file>` | Show connected rows or all rows when this file’s card appears in 2D. Repeat for other files. A link opening in 3D retains the choice for 2D. Use `--pin` to bring a file onto the map |
| `--3d` | Open in 3D Local Map (default: 2D) |
| `--layout <structure\|flow>` | Layout mode (`structure` default in 3D and for opened 2D directories; `flow` default for pinned 2D files without an opened directory; `structure` cannot combine with `--to` in 2D) |
| `--without-tuning` | Omit `look.settings` (Tuning layout settings) so the recipient keeps their own layout settings for this visit. The link always keeps the asked question (`ask`), opening picture (`start`), and explicit view choices such as revealed rows, popped folders, or connection overrides |
| `--connected` | With `--3d --layout flow`, follow connections in both directions from the selected file, pins and opened folders to show their entire connected groups. Incompatible with `--to` and `--open .` |
| `--pop <directory>` | With `--3d --layout flow`, pop a directory bubble open (`.` for scan root; repeatable; refused in Structure) |
| `--connections <shown\|hidden>` | Show or hide resting connections for the opening map. Omit this option to use the recipient’s setting. An explicit choice always travels with the link, even with `--without-tuning` |
| `--code <shown\|hidden>` | Show or hide code files (default: `shown`) |
| `--tests <shown\|hidden>` | Show or hide test files (default: `shown`) |
| `--assets <shown\|hidden>` | Show or hide binary assets (default: `shown`) |
| `--docs <shown\|hidden>` | Show or hide related/citing Markdown documents in 2D and 3D (default: `shown`; `Documented` backing marks remain when hidden) |
| `--unsupported <shown\|hidden>` | Show or hide unsupported files in 2D and 3D (default: `shown`; pins/subjects still show) |
| `--base <address>` | Base URL (`http://`, `https://`, or `file://`) or site path without query/fragment (default: none, outputting `/?s=…`; `file://` uses `#s=…`; cannot combine with `--view-code`) |
| `--view-code` | Emit a portable `ld:…` view code instead of a URL (cannot combine with `--base`) |
| `--json` | Emit `{ kind: "link", address, state }` where `state` is the exact Format 4 payload read back through `readLinkText` (matching `inspect --view --json`'s `state`) |
| `--workspace`, `--config`, `--root`, `-v`/`--version` | Locate `<root>/scan.fpk` and print engine version |

Plain addresses (`/?view=local&node=<path>` or `/?view=local&dir=<path>`) open a subject without pinning a file; use `live-documentation:link` whenever you want a view with explicit pins and layout state.

---

## Related Guides

- [Getting Started](getting-started.md) — First session via scanner HTML or CLI
- [Tracing Impact](tracing-impact.md) — Dependency pathfinding workflows
- [Visualizing Your Codebase](visualizing-codebase.md) — Explorer views and publishing
