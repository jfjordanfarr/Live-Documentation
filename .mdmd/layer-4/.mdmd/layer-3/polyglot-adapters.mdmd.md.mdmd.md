# `.mdmd/layer-3/polyglot-adapters.mdmd.md`

## Metadata
- Layer: 4
- Archetype: document
- Code Path: `.mdmd/layer-3/polyglot-adapters.mdmd.md`
- File Bytes: 11552
- Generated At: 2026-12-08T22:05:34.891Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
_Current as of 2026-12-07. Canonical specification for all language adapters, AST/tree-sitter rules, oracle contracts, census benchmarks, and known reader blind spots._
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Polyglot Language Adapters` {#symbol-polyglot-language-adapters}
- Type: heading
- Source: [source](../../../layer-3/polyglot-adapters.mdmd.md#L1)

##### `Polyglot Language Adapters` — Summary
_Current as of 2026-12-07. Canonical specification for all language adapters, AST/tree-sitter rules, oracle contracts, census benchmarks, and known reader blind spots._

#### `Metadata (heading)` {#symbol-metadata}
- Type: heading
- Source: [source](../../../layer-3/polyglot-adapters.mdmd.md#L5)

#### `Purpose (heading)` {#symbol-purpose}
- Type: heading
- Source: [source](../../../layer-3/polyglot-adapters.mdmd.md#L10)

##### `Purpose (heading)` — Summary
Language adapters turn source, markup, configuration, SQL, designer, and manifest files into public symbols, dependencies, documentation comments, entry points, and openings without shelling out to external language toolchains at scan time. All adapters live under `packages/engine/src/live-docs/adapters/` and implement `LanguageAdapter` (`analyze({ absolutePath, workspaceRoot, fileIndex, symbolIndex })`), dispatched by `adapters/index.ts`. TypeScript and JavaScript are handled in `core.ts` via the TypeScript compiler API.

#### `Adapter Inventory` {#symbol-adapter-inventory}
- Type: heading
- Source: [source](../../../layer-3/polyglot-adapters.mdmd.md#L16)

#### `Program Entry Points, Test Classification, and Author Doc References` {#symbol-program-entry-points-test-classification-and-author-doc-references}
- Type: heading
- Source: [source](../../../layer-3/polyglot-adapters.mdmd.md#L37)

#### `Oracle Verification and Census Measurements` {#symbol-oracle-verification-and-census-measurements}
- Type: heading
- Source: [source](../../../layer-3/polyglot-adapters.mdmd.md#L43)

##### `Oracle Verification and Census Measurements` — Summary
Every adapter is held to an independent oracle that shares no code with the analyzer, plus the **nine-language Rosetta parity suite** (`tests/integration/live-docs/rosettaParity.test.ts`). Disagreements are held in strict ledgers (`tests/integration/programs/compiler-differences.json`, `knownDifferences.ts`, and per-fixture `hand-verified-misses.json`) that fail CI on unlisted regressions or silent fixes.

#### `Known Blind Spots and Open Reader Work` {#symbol-known-blind-spots-and-open-reader-work}
- Type: heading
- Source: [source](../../../layer-3/polyglot-adapters.mdmd.md#L54)

##### `Known Blind Spots and Open Reader Work` — Summary
_Migrated from retired `Work/readers-on-main.md` and `Work/proven-on-real-repositories.md` (2026-12-07)._
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
