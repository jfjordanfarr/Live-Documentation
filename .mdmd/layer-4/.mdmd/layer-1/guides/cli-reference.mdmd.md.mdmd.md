# `.mdmd/layer-1/guides/cli-reference.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-1/guides/cli-reference.mdmd.md`
- File Bytes: 26672
- Generated At: 2026-12-09T00:22:36.573Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-08. Sole canonical reference for all user-facing Live Documentation CLI commands and flags._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `CLI Reference` {#symbol-cli-reference}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L1)

##### `CLI Reference` — Summary
_Current as of 2026-12-08. Sole canonical reference for all user-facing Live Documentation CLI commands and flags._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L5)

#### `Command Summary` {#symbol-command-summary}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L20)

#### `Generation and Pre-Scan Leave-Out` {#symbol-generation-and-pre-scan-leave-out}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L39)

#### `live-docs:generate` {#symbol-live-docsgenerate}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L41)

##### `live-docs:generate` — Summary
Scans a workspace, materializes the Markdown documentation mirror and derived `<root>/index.json`, and optionally writes the compact binary stored form (`.fpk`).

#### `live-docs:export-markdown` {#symbol-live-docsexport-markdown}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L98)

##### `live-docs:export-markdown` — Summary
Renders canonical Live Doc Markdown on demand directly from a `.fpk` stored-form scan without requiring checked-in Markdown docs on disk. Every rendered document is verified through the Live Doc grammar parser, and directory exports enforce all Section 9 cross-platform path-safety guarantees (no traversal, colons, trailing spaces/dots, Windows reserved device names, or case/Unicode normalization collisions) before writing any byte to disk.

#### `live-docs:leave-out` {#symbol-live-docsleave-out}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L129)

##### `live-docs:leave-out` — Summary
CLI twin of the scanning page's one-list leave-out screen. Evaluates what a scan keeps and leaves out without reading source file bodies, explains individual path verdicts, and writes reusable pattern lists.

#### `Validation and Housekeeping` {#symbol-validation-and-housekeeping}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L159)

#### `live-docs:lint` {#symbol-live-docslint}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L161)

##### `live-docs:lint` — Summary
Validates every Live Doc against the grammar and checks relative-link and placeholder hygiene, reporting files in deterministic path order.

#### `live-docs:orphans` {#symbol-live-docsorphans}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L178)

##### `live-docs:orphans` — Summary
Lists Live Docs whose source file no longer exists on disk and exits `1` when any orphan is found (the generator never deletes a doc carrying authored prose). Accepts `--workspace <path>`, `--config <file>`, `--root <path>` / `--docs-root <path>`, `--base-layer <name>`, `--extension <suffix>`, and `--quiet`.

#### `Inspection, Pathfinding, and Communities` {#symbol-inspection-pathfinding-and-communities}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L184)

#### `live-docs:inspect` {#symbol-live-docsinspect}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L186)

##### `live-docs:inspect` — Summary
Traces dependency paths, neighbours, reachability, disconnected groups, Leiden communities, and historical diffs over the Live Doc graph.

#### `History` {#symbol-history}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L240)

#### `live-docs:history` {#symbol-live-docshistory}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L242)

##### `live-docs:history` — Summary
Computes a sampled timeline of Live Doc graphs across mainline Git history into `<root>/history/history.json`, caching per-commit summaries by lens and storing authored/symbol text in `<root>/history/history-words-<hash>/`.

#### `Boards, Explorer Bundles, Scanner, and Share Links` {#symbol-boards-explorer-bundles-scanner-and-share-links}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L278)

#### `live-docs:board` {#symbol-live-docsboard}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L280)

##### `live-docs:board` — Summary
Validates a World Map board markdown file, joins it to the Live Docs, and prints its systems, doors, wires, and edge bases.

#### `live-docs:scanner` {#symbol-live-docsscanner}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L292)

##### `live-docs:scanner` — Summary
Builds the single self-contained HTML scanning page that runs directly from `file://` with zero server and nine inlined tree-sitter grammars.

#### `live-docs:visualize` {#symbol-live-docsvisualize}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L310)

##### `live-docs:visualize` — Summary
Builds a self-contained static Explorer site bundle (served over HTTP), or a single-file HTML Explorer when combined with `--from-stored-form` and `--single-file`. By default, multi-file site builds also emit a blank `live-documentation-scanner.html` beside `index.html`.

#### `live-docs:link` {#symbol-live-docslink}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L333)

##### `live-docs:link` — Summary
Prints a verified Explorer share URL (`/?s=…`) using the Explorer's own state encoder. Refuses unknown files, directories, symbols, or conflicting options on `stderr` with exit `1`. Palette and Mirror state are viewer-local and never encoded in links.

#### `Related Guides` {#symbol-related-guides}
- Type: heading
- Source: [source](../../../../layer-1/guides/cli-reference.mdmd.md#L368)
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`getting-started.mdmd`](./getting-started.mdmd.md.mdmd.md)
- [`tracing-impact.mdmd`](./tracing-impact.mdmd.md.mdmd.md)
- [`visualizing-codebase.mdmd`](./visualizing-codebase.mdmd.md.mdmd.md)
- [`internal-tooling.mdmd`](../../layer-2/internal-tooling.mdmd.md.mdmd.md)
- [`parity.mdmd`](../../layer-2/parity.mdmd.md.mdmd.md)
- [`boards.mdmd`](../../layer-3/boards.mdmd.md.mdmd.md)
- [`change-over-time.mdmd`](../../layer-3/change-over-time.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
