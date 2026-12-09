# CLI Reference

_Current as of 2026-12-09. Sole canonical reference for all user-facing Live Documentation CLI commands and flags._

## Metadata

- Layer: 1
- Guide Type: reference

All commands are invoked via `npm run <script> [-- <options>]` from the root of this checkout, or from any other folder via `npm --prefix <checkout> run <script> [-- <options>]`.

- **Windows PowerShell 5.1:** write `npm.cmd` in place of `npm` (for example, `npm.cmd run live-docs:generate -- --workspace <folder>`) to bypass `npm.ps1`, which can be blocked by execution policy or strip `--`.
- **Workspace resolution:** relative paths are taken from the directory you run the command from. Without `--workspace`, a command targets the nearest ancestor directory containing `.live-docs.config.json`, or the current directory if none exists.
- **Conventions:** every command prints help on `-h` / `--help`, refuses unknown options in one line on `stderr`, and exits `1` on failure. Pass `--stack` on any command to print the underlying stack trace. Every command reads `<workspace>/.live-docs.config.json` unless `--config <file>` overrides it.

> **Note:** Contributor tooling (test suites, oracle graders, layout lab, real-repository proof, SlopCop audits) is documented in [Internal Tooling](../../layer-2/internal-tooling.mdmd.md). Feature parity with the Explorer UI is tracked in [Parity](../../layer-2/parity.mdmd.md).

---

## Command Summary

| Command | Purpose |
| --- | --- |
| `npm run live-docs:generate` | Scan a workspace and write the compact binary stored form (`<root>/scan.fpk` by default) |
| `npm run live-docs:export-markdown` | Export canonical Live Doc Markdown on demand from `<root>/scan.fpk` or an explicit `.fpk` file |
| `npm run live-docs:leave-out` | Preview, compose, explain, and save a pre-scan one-list leave-out filter |
| `npm run live-docs:scanner` | Build the single self-contained HTML scanning page (blank or pre-filled from a `.fpk` file) |
| `npm run live-docs:lint` | Verify `<root>/scan.fpk` integrity, relative links, and disconnected-node warnings |
| `npm run live-docs:inspect` | Query dependency paths, neighbours, reachability, disconnected groups, Leiden communities, and history |
| `npm run live-docs:history` | Compute and cache sampled mainline commit history (`history.json` + word stores) |
| `npm run live-docs:board` | Validate a World Map board file and join it to the workspace and estate `.fpk` scans |
| `npm run live-docs:visualize` | Build a static Explorer site bundle (or single-file HTML from `.fpk`) |
| `npm run live-docs:link` | Print a verified `?s=` Explorer URL with pins, layout, path, and Display switches |
| `npm run livedocs` | Run `live-docs:generate` followed by `live-docs:lint` |

---

## Generation and Pre-Scan Leave-Out

### `live-docs:generate`

Scans a workspace and atomically writes the verified compact binary stored form (`<root>/scan.fpk` by default, or an explicit path via `--stored-form <file>`).

```bash
# Scan in memory and print summary stats without writing
npm run live-docs:generate -- --dry-run

# Verify that the existing <root>/scan.fpk matches source (exits 1 if missing or different)
npm run live-docs:generate -- --check

# Scan only Git-modified files with full workspace resolution context
npm run live-docs:generate -- --changed

# Scan another folder into an explicit .fpk file using a leave-out list
npm run live-docs:generate -- --workspace <folder> --leave-out .live-docs-leave-out --stored-form scan.fpk
```

| Flag | Description |
| --- | --- |
| `--workspace <path>` | Folder to document (default: nearest ancestor holding `.live-docs.config.json`, else current directory) |
| `--config <file>` | Configuration file (default: `<workspace>/.live-docs.config.json` when present) |
| `--root <path>` | Override configured `root` (controls `<root>/scan.fpk` and `<root>/cache/`) |
| `--glob <pattern>` | Override configured `glob` (repeatable; bare positional arguments are treated the same) |
| `--include <pattern>` | Include only matching files while keeping full workspace resolution context (repeatable) |
| `--leave-out <file>` | Read a one-list leave-out file (`.gitignore` syntax), bypassing Git ignore discovery |
| `--ignore-case` | Match `--leave-out` pattern names case-insensitively |
| `--case-sensitive` | Match `--leave-out` pattern names case-sensitively (default) |
| `--stored-form <file>` | Write the compact binary stored form (`.fpk`) to `<file>` instead of `<root>/scan.fpk` |
| `--dry-run` | Scan in memory and report summary stats without writing (exits `0`) |
| `--check` | Compare a fresh scan against the existing `.fpk` on disk without writing; exit `1` if missing or different |
| `--changed` | Scan only Git-modified source files using full workspace context (requires Git) |
| `--cache <file>` | Read and write the local per-file extraction cache at `<file>` |
| `--no-cache` | Ignore and do not write the local per-file extraction cache at `<root>/cache/` |
| `--verbose` | After each reader notice summary, list the affected subjects |
| `-v, --version` | Print the generator's version |

**Ignore and discovery behaviour:**

- **With `--leave-out <file>`:** the explicit one-list file is the sole ignore source (alongside the tool's own output folder and `.git`), matching the browser scanning page's leave-out model.
- **Inside a Git repository (without `--leave-out`):** Git's own ignore verdict (`git ls-files --others --ignored --exclude-standard --directory`) governs every file, including nested `.gitignore`, sparse-checkout excludes, `.git/info/exclude`, and global excludes; tracked files are never left out. Submodules and nested Git repositories are judged by their own Git instance. Symlinked directories and repositories whose Git refuses to answer fall back to that folder's own `.gitignore` with a warning.
- **Outside a Git repository:** only the folder's root `.gitignore` and `exclude` apply, while nested folders containing `.git` are still asked directly.
- **Unreadable folders:** skipped if ignored by Git or fully covered by `exclude`; otherwise the run stops and names the folder, OS error, and remediation options.
- **Per-file extraction cache:** scans persist pure per-file syntax facts and reading metadata in `<root>/cache/extraction-v1.json` (self-ignored via `<root>/cache/.gitignore`, never committed, and never written during `--dry-run`, `--check`, or `--no-cache`). Cross-file resolution always runs fresh across the whole current workspace, and entries are invalidated automatically by tool fingerprint, file size/mtime (with a 2-second racy-mtime guard), and SHA-256 content hash without requiring Git.

**End-of-run coverage report:**

Every run ends by reporting files that could not be fully analyzed:
- **Unsupported** (`archetype: unsupported`): files no reader handles, or files whose extension matches a reader that rejects their contents (such as a non-DataSet `.xsd` or non-.NET `.config`). Binary media (images, fonts, audio) are not counted.
- **Not read:** files of a supported kind where the reader read zero lines (`- Unread Lines: 1-N (the whole file)`).
- **Partly read:** files with specific unread line spans (`- Unread Lines: ...`).

---

### `live-docs:export-markdown`

Renders canonical Live Doc Markdown on demand directly from `<root>/scan.fpk` (or an explicit `.fpk` file). Every rendered document is verified through the Live Doc grammar parser (`parseLiveDoc`), and directory exports enforce all Section 9 cross-platform path-safety guarantees (no traversal, colons, trailing spaces/dots, Windows reserved device names, or case/Unicode normalization collisions) before writing any byte to disk.

```bash
# Print one scanned file's Live Doc Markdown from <root>/scan.fpk to stdout
npm run -s live-docs:export-markdown -- --file src/app.ts

# Export every scanned file from <root>/scan.fpk into a directory
npm run live-docs:export-markdown -- --output ./exported-docs

# Write one scanned file's Live Doc Markdown from an explicit .fpk scan to a specific file
npm run live-docs:export-markdown -- --from-stored-form scan.fpk --file src/app.ts --output ./app.md

# Override the exported layout and emit a machine-readable JSON summary
npm run live-docs:export-markdown -- scan.fpk --output ./exported-docs --root .docs --base-layer source --extension .md --json
```

| Flag | Description |
| --- | --- |
| `--from-stored-form <file>` | Explicit `.fpk` stored-form scan file to read (may also be given positionally; defaults to `<root>/scan.fpk`) |
| `--workspace <path>` | Workspace root used to locate `<root>/scan.fpk` when no `.fpk` file is passed |
| `--config <file>` | Configuration file used to locate `<root>/scan.fpk` when no `.fpk` file is passed |
| `--file <path>` | Export a single scanned file (exact code path, doc path, or unique case-insensitive match); prints to stdout unless `--output <file>` is also given |
| `-o, --output <path>` | Without `--file`: export all scanned files into directory `<path>` under `<path>/<docPath>`. With `--file`: write that single file's Markdown to `<path>` |
| `--root <path>` | Override the export document root (default: the scan's own `root`) |
| `--base-layer <name>` | Override the export base layer (default: the scan's own `baseLayer`) |
| `--extension <suffix>` | Override the export file extension (default: the scan's own `extension`) |
| `--json` | Emit structured JSON (`{ kind: "export-markdown", mode: "file", codePath, docPath, markdown }` or `{ kind: "export-markdown", mode: "directory", storedForm, outputDir, filesWritten, location }`) |
| `-v, --version` | Print the generator's version |

---

### `live-docs:leave-out`

CLI twin of the scanning page's one-list leave-out screen. Evaluates what a scan keeps and leaves out without reading source file bodies, explains individual path verdicts, and writes reusable pattern lists.

```bash
# Propose evidence-based build/package exclusions for a folder
npm run live-docs:leave-out -- --workspace ../my-project --propose

# Seed from discovered .gitignore / .tfignore files and save the flattened list
npm run live-docs:leave-out -- --workspace ../my-project --use-gitignore --write .live-docs-leave-out

# Explain why a specific file is kept or left out as JSON
npm run live-docs:leave-out -- --workspace ../my-project --leave-out .live-docs-leave-out --explain src/app.ts --json
```

| Flag | Description |
| --- | --- |
| `--workspace <path>` | Folder to inspect (default: nearest ancestor holding `.live-docs.config.json`, else current directory) |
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

### `live-docs:lint`

Verifies the stored-form scan (`<root>/scan.fpk` or `--from-stored-form <file>`), checks that every stored link is relative, and warns about disconnected code files in deterministic path order.

```bash
npm run live-docs:lint
npm run live-docs:lint -- --workspace <folder>
npm run live-docs:lint -- --from-stored-form scan.fpk
```

| Flag | Description |
| --- | --- |
| `--workspace <path>`, `--config <file>`, `--root <path>` | Locate `<root>/scan.fpk` (same defaults as `live-docs:generate`) |
| `--from-stored-form <file>` | Check an explicit stored-form (`.fpk`) scan file instead of `<root>/scan.fpk` |
| `-v, --version` | Print the engine's version |

- **Enforced (exits `1`):** the `.fpk` scan exists and passes canonical `readScan` verification; all stored links are relative when `requireRelativeLinks` is true.
- **Warned (exits `0`):** disconnected code files with no dependencies or dependents.

---

## Inspection, Pathfinding, and Communities

### `live-docs:inspect`

Traces dependency paths, neighbours, reachability, disconnected groups, Leiden communities, and historical diffs over the Live Doc graph.

```bash
# Shortest path between two files (searches outbound, then inbound)
npm run live-docs:inspect -- --from scripts/live-docs/generate.ts --to packages/engine/src/live-docs/core.ts

# Symbol-level path (Windows-safe path:Symbol also accepted)
npm run live-docs:inspect -- --from packages/generator/src/generator.ts#generateLiveDocs --to packages/engine/src/live-docs/core.ts#analyzeSourceFile --json

# Direct inbound consumers of a file
npm run live-docs:inspect -- --from packages/engine/src/config/liveDocumentationConfig.ts --direction inbound

# Everything reachable from a file, both ways
npm run live-docs:inspect -- --from packages/generator/src/generator.ts --reachable --direction both

# Entry points, reachability, unreachable files, unsupported/unread files, and left-unlinked reasons
npm run live-docs:inspect -- --reachable

# Disconnected components or emergent Leiden Flow communities of the main component
npm run live-docs:inspect -- --groups
npm run live-docs:inspect -- --communities --json

# Query directly from an explicit .fpk stored-form scan file
npm run live-docs:inspect -- --from-stored-form scan.fpk --reachable --json
```

| Flag | Description |
| --- | --- |
| `--from-stored-form <file>` | Read the graph from an explicit `.fpk` scan file instead of `<root>/scan.fpk` (cannot be combined with `--at`, `--between`, or `--root`) |
| `--from <path[#symbol]>` | Starting artifact: file, directory (all files under it; requires `--to` or `--reachable`), or symbol (`path#Symbol` or `path:Symbol`; requires `--to`) |
| `--to <path[#symbol]>` | Destination artifact: file, directory, or symbol |
| `--reachable` | List every file reachable from `--from` by hop count; without `--from`, report entry points, reached files, unreachable files, unsupported/unread files, test-only files, and `leftUnlinked` reasons |
| `--groups` | Standalone: list all disconnected components of today's graph |
| `--communities` | Standalone: partition the main connected component into emergent Leiden communities (the same computation 3D Flow uses) |
| `--at <commit>` | Inspect a recorded historical commit (`--from`, `--from` + `--to`, or `--reachable`; takes no `--direction`) |
| `--words` | With `--at` and `--from`, print the file's descriptions and symbol summaries at that commit |
| `--between <a> <b>` | Compare two recorded historical commits (standalone; takes no `--from`, `--to`, `--reachable`, or `--direction`) |
| `--direction <outbound\|inbound\|both>` | Traversal direction (`outbound` default for `--from` alone and `--reachable`; with `--to`, omitting `--direction` checks `outbound` then `inbound`) |
| `--max-depth <n>` | Maximum hops for `--to` and `--reachable` (default `25`) |
| `--json` | Emit machine-readable JSON |
| `--verbose` | Include full symbol lists in output (default: slim) |
| `--workspace`, `--config`, `--root`, `-v`/`--version` | Locate `<root>/scan.fpk` and print engine version |

**Query semantics:**

- **Direct neighbours (`--from` alone):** lists outbound and/or inbound neighbours sorted by path, capped at 200 per direction with any remainder counted. Also prints `Left Unlinked` reasons (`leftUnlinked` in `--json`), author documentation references (`documentation.names` and `documentation.namedBy`, which `--reachable` and paths never traverse), and related Markdown (`Cites:` / `Cited by:`, `documents` in `--json`).
- **Two-way paths (`--from` + `--to`):** without `--direction`, checks `outbound` first and then `inbound`, telling the shortest chain from `--from` to `--to` with `each file uses the next` or `each file is used by the next` (`direction` and `each` in `--json`). With an explicit single `--direction`, a missing forward route reports the reverse command if one exists; a fully disconnected pair exits `1`.
- **Directory endpoints:** trailing slashes are optional and `.` / `./` names the scan root. Case-insensitive matching resolves unique directories and refuses ambiguous case collisions. When one directory contains the other, the outer directory excludes the inner one so the path crosses the boundary cleanly (`asked` in `--json`).
- **History inspection (`--at`, `--between`):** reads the derived history written by `live-docs:history`. Legacy docs whose authored block cannot be parsed report words as unreadable rather than showing placeholder text.

---

## History

### `live-docs:history`

Computes a sampled timeline of Live Doc graphs across mainline Git history into `<root>/history/history.json`, caching per-commit summaries by lens and storing authored/symbol text in `<root>/history/history-words-<hash>/`.

```bash
npm run live-docs:history -- --step day --since 2026-10-01
npm run live-docs:history -- --every 5 --jobs 4 --remove-superseded
NODE_OPTIONS=--max-old-space-size=8192 npm run live-docs:history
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
| `--no-authors` | Omit commit author names from `history.json` |
| `--remove-superseded` | Prune cache folders from older lenses (never removes the companion `--keep-workers` / fresh-worker lens for the same code) |
| `--check-head` | Assert that the final commit's rows, words, and links match the current HEAD scan (default when running unmodified at HEAD) |
| `--rederive` | Re-derive every step from cached summaries instead of resuming from `history-resume.json` |
| `--stop-after <minutes>` | Stop starting new commits after `<minutes>`, keep cached summaries, write no `history.json`, and exit `3` |
| `--json` | Emit sequence header followed by one JSON line per step |

**Caching, workers, and failure handling:**

- **Lens keying:** keyed by configuration, non-test engine/generator sources, lockfile entries for packages loaded by summarization, and the runtime's Unicode version (unrelated devDependencies and Node minor bumps preserve the cache).
- **Incremental resume:** when mainline history only grows under an unchanged lens and intact `history-resume.json`, derivation continues from the last written commit; damaged records fall back to full re-derivation automatically.
- **Fresh-worker isolation:** by default each commit runs in a fresh worker process so summaries carry no cross-commit state. Machine failures (disk full, `EMFILE`) are never written into a commit summary: the commit retries once in a fresh worker and aborts the run if it fails again.
- **Unwritten & unmapped lists:** entries a commit tree cannot materialize (dangling symlinks, non-UTF-8 or invalid paths) are logged to `<root>/history/unwritten.txt`; files the generator could not map are logged to `<root>/history/unmapped.txt`.
- **Memory & output:** `NODE_OPTIONS=--max-old-space-size=<MB>` is forwarded to worker processes. Only one history run writes to a history folder at a time. The history directory is derived, self-ignoring, and never committed. See [Change over Time](../../layer-3/change-over-time.mdmd.md).

---

## Boards, Explorer Bundles, Scanner, and Share Links

### `live-docs:board`

Validates a World Map board markdown file, joins it to the Live Docs, and prints its systems, doors, wires, and edge bases.

```bash
npm run live-docs:board
npm run live-docs:board -- path/to/board.md --files
```

- Reads `[<board.md>]` or the configured `board` (`.mdmd/layer-3/board.mdmd.md` in this repo). Accepts `--workspace <path>`, `--config <file>`, and `--files` (lists up to 20 files per system and 20 file edges per wire).
- Syntax or lint faults exit `1`; missing external scans or unserved declared doors print under `Wanting` and exit `0`. See [Boards](../../layer-3/boards.mdmd.md).

### `live-docs:scanner`

Builds the single self-contained HTML scanning page that runs directly from `file://` with zero server and nine inlined tree-sitter grammars.

```bash
# Build a blank scanning page (default: dist/scanner/live-documentation-scanner.html)
npm run live-docs:scanner

# Pre-fill the single-file page from a verified .fpk scan
npm run live-docs:scanner -- --embed scan.fpk --name my-project --output dist/scanner/my-project.html
```

| Flag | Description |
| --- | --- |
| `-o, --output <file>` | Output HTML path (default: `dist/scanner/live-documentation-scanner.html`) |
| `--embed <file.fpk>` | Verify and embed a stored-form scan so the file opens directly on the Explorer |
| `--name <folderName>` | Display name for the embedded scan (defaults to the `.fpk` basename) |

### `live-docs:visualize`

Builds a self-contained static Explorer site bundle (served over HTTP), or a single-file HTML Explorer when combined with `--from-stored-form` and `--single-file`. By default, multi-file site builds also emit a blank `live-documentation-scanner.html` beside `index.html`.

```bash
npm run live-docs:visualize -- --output ./public --pretty
npm run live-docs:visualize -- --workspace <folder>
npm run live-docs:visualize -- --from-stored-form scan.fpk --single-file dist/my-map.html
npx http-server dist/explorer -a 127.0.0.1 -p 8766 -c-1
```

| Flag | Description |
| --- | --- |
| `--workspace <path>` | Folder whose `<root>/scan.fpk` to read |
| `--from-stored-form <file>` | Read the graph from an explicit `.fpk` scan file instead of `<root>/scan.fpk` |
| `--single-file <file.html>` | Write a single self-contained HTML Explorer that opens from `file://` (requires `--from-stored-form`; cannot be combined with `--no-scanner`) |
| `-o, --output <dir>` | Output directory for multi-file site builds (default: `dist/explorer/`) |
| `--config <file>` | Configuration override |
| `--board <file>` | World Map board override (the bundle opens on World Map when set) |
| `--history <none\|all\|since <date>\|last <n>>` | History slice to include (default: `all` when generated history exists) |
| `--no-scanner` | Omit `live-documentation-scanner.html` beside `index.html` |
| `-p, --pretty` | Pretty-print exported JSON data |

### `live-docs:link`

Prints a verified Explorer share URL (`/?s=…`) using the Explorer's own state encoder. Refuses unknown files, directories, symbols, or conflicting options on `stderr` with exit `1`. Palette and Mirror state are viewer-local and never encoded in links.

```bash
npm run -s live-docs:link -- --pin packages/explorer/src/client/palette.ts --base http://localhost:8766
npm run live-docs:link -- --pin packages/engine/src/live-docs/graph.ts#GraphFile --open packages/explorer/src/shared
npm run live-docs:link -- --pin packages/explorer/src/client/palette.ts --3d --docs hidden
npm run live-docs:link -- --pin scripts/live-docs/generate.ts --to packages/engine/src/live-docs/core.ts --json
npm run -s live-docs:link -- --from-stored-form scan.fpk --pin src/app.ts --3d --layout flow
```

| Flag | Description |
| --- | --- |
| `--from-stored-form <file>` | Read the graph from an explicit `.fpk` scan file instead of `<root>/scan.fpk` (cannot be combined with `--root`) |
| `--pin <path[#symbol]>` | Pin a file or exposed symbol (`path#Symbol` or `path:Symbol`; repeatable; last given is newest pin). Cannot pin both a file and its own symbol |
| `--open <directory>` | Open a directory (`.` for scan root; repeatable in order with `--pin`) |
| `--open-connected <directory>` | Show a directory's files connected to the pins rather than the whole directory (repeatable) |
| `--subject <path>` | Set the map subject without pinning it (defaults to newest pinned file) |
| `--to <path[#symbol]>` | Path destination from the newest pin or opened directory (requires a pin; cannot equal newest pin) |
| `--3d` | Open in 3D Local Map (default: 2D) |
| `--layout <structure\|flow>` | Layout mode (`structure` default in 3D and for opened 2D directories; `flow` default for pinned 2D files without an opened directory; `structure` cannot combine with `--to` in 2D; legacy `connections` links still decode) |
| `--pop <directory>` | With `--3d --layout flow`, pop a directory bubble open (`.` for scan root; repeatable; refused in Structure) |
| `--code <shown\|hidden>` | Show or hide code files (default: `shown`) |
| `--tests <shown\|hidden>` | Show or hide test files (default: `shown`) |
| `--assets <shown\|hidden>` | Show or hide binary assets (default: `shown`) |
| `--docs <shown\|hidden>` | Show or hide related/citing Markdown documents in 2D and 3D (default: `shown`; `Documented` backing marks remain when hidden) |
| `--unsupported <shown\|hidden>` | Show or hide unsupported files in 2D and 3D (default: `shown`; pins/subjects still show) |
| `--base <address>` | Base URL or site path without query/fragment (default: none, outputting `/?s=…`) |
| `--json` | Emit `{ kind: "link", address, state }` read back through the Explorer decoder |
| `--workspace`, `--config`, `--root`, `-v`/`--version` | Locate `<root>/scan.fpk` and print engine version |

Plain addresses (`/?view=local&node=<path>` or `/?view=local&dir=<path>`) open a subject without pinning a file; use `live-docs:link` whenever you want a view with explicit pins and layout state.

---

## Related Guides

- [Getting Started](getting-started.mdmd.md) — First session via scanner HTML or CLI
- [Tracing Impact](tracing-impact.mdmd.md) — Dependency pathfinding workflows
- [Visualizing Your Codebase](visualizing-codebase.mdmd.md) — Explorer views and publishing
