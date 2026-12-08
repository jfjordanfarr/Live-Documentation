# `.mdmd/layer-1/vision.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-1/vision.mdmd.md`
- File Bytes: 13882
- Generated At: 2026-12-08T22:05:34.775Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-07. This document states the product's identity, model, and north star. Active work and open design forks live in [direction.md](../../../../AI-Agent-Workspace/Memory/direction.md); the chronological story of how it was built lives in [narrative.md](../../../../AI-Agent-Workspace/Memory/narrative.md); detailed component designs live in `.mdmd/layer-3/`._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Live Documentation` {#symbol-live-documentation}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L1)

##### `Live Documentation` — Summary
_Current as of 2026-12-07. This document states the product's identity, model, and north star. Active work and open design forks live in direction.md; the chronological story of how it was built lives in narrative.md; detailed component designs live in `.mdmd/layer-3/`._

#### `Who looks at it` {#symbol-who-looks-at-it}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L15)

#### `One model at every scale` {#symbol-one-model-at-every-scale}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L25)

#### `Scale is a design law, not a zoom slider` {#symbol-scale-is-a-design-law-not-a-zoom-slider}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L37)

##### `Scale is a design law, not a zoom slider` — Summary
Each scale is its own designed experience, complete on its own terms:

#### `Where edges come from` {#symbol-where-edges-come-from}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L49)

##### `Where edges come from` — Summary
Within a folder, edges are observed from source: imports, references, type usage, markup-to-code-behind, configuration keys, and SQL references. Between systems there are three tiers, kept visually and structurally distinct:

#### `Delivery: one engine, two hosts` {#symbol-delivery-one-engine-two-hosts}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L59)

##### `Delivery: one engine, two hosts` — Summary
The same pure analysis engine (`FileHost`) runs in both Node.js and the browser with zero Node shims:

#### `Snapshots` {#symbol-snapshots}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L66)

##### `Snapshots` — Summary
Static Explorer bundles and portable `.fpk` scan files already capture a point-in-time snapshot that opens cleanly with no live access to the source folders. First-class multi-repo snapshot composition — stamping each World Map piece with its repository, commit, and scan timestamp, and combining live local folders with detached remote snapshots on one board — is part of the target design and remains open work (tracked in World Map and Boards).

#### `Correctness` {#symbol-correctness}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L70)

##### `Correctness` — Summary
The map's edges are checked against independent oracles that share no mechanism with the analyzer: compiler and language-parser resolution (TypeScript, Roslyn/MSBuild for C#, ScriptDom for T-SQL, `node:sqlite` for SQLite, ANTLR for PL/SQL, PowerShell's parser, SCIP indexers for Python/Java/Go/Rust/C/C++), hand-verified fixtures for reflection and markup-to-code-behind, and a nine-language Rosetta parity suite. Known disagreements are held in explicit ledgers that fail CI when an unlisted miss appears or a listed miss closes silently. Files no reader handles (`unsupported`) and unreadable lines (`Unread Lines`) are reported honestly rather than guessed at or marked dead.

#### `What it is not` {#symbol-what-it-is-not}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L74)

#### `Where this stands` {#symbol-where-this-stands}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L81)

##### `Where this stands` — Summary
_Summary as of 2026-12-07. See narrative.md for the chronological record and `.mdmd/layer-3/` for authoritative component specifications._

#### `The order of work` {#symbol-the-order-of-work}
- Type: heading
- Source: [source](../../../layer-1/vision.mdmd.md#L90)

##### `The order of work` — Summary
The foundational milestones from September–December 2026 — polyglot adapters with independent oracles, the unified 2D/3D Local Map, entry-point reachability, change-over-time playback, the World Map, the host-neutral `FileHost` engine, pre-scan leave-out, and the single-file browser scanner — are shipped on `main`.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`cli-reference.mdmd`](./guides/cli-reference.mdmd.md.mdmd.md)
- [`internal-tooling.mdmd`](../layer-2/internal-tooling.mdmd.md.mdmd.md)
- [`parity.mdmd`](../layer-2/parity.mdmd.md.mdmd.md)
- [`boards.mdmd`](../layer-3/boards.mdmd.md.mdmd.md)
- [`change-over-time.mdmd`](../layer-3/change-over-time.mdmd.md.mdmd.md)
- [`engine-and-hosts.mdmd`](../layer-3/engine-and-hosts.mdmd.md.mdmd.md)
- [`explorer-2d-local-map.mdmd`](../layer-3/explorer-2d-local-map.mdmd.md.mdmd.md)
- [`explorer-3d-local-map.mdmd`](../layer-3/explorer-3d-local-map.mdmd.md.mdmd.md)
- [`explorer-shell.mdmd`](../layer-3/explorer-shell.mdmd.md.mdmd.md)
- [`openings.mdmd`](../layer-3/openings.mdmd.md.mdmd.md)
- [`polyglot-adapters.mdmd`](../layer-3/polyglot-adapters.mdmd.md.mdmd.md)
- [`stored-form.mdmd`](../layer-3/stored-form.mdmd.md.mdmd.md)
- [`world-map.mdmd`](../layer-3/world-map.mdmd.md.mdmd.md)
<!-- LIVE-DOC:END Dependencies -->
