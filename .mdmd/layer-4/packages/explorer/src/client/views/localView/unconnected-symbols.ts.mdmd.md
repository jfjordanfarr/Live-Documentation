# `packages/explorer/src/client/views/localView/unconnected-symbols.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/unconnected-symbols.ts`
- Generated At: 2026-12-05T03:56:39.923Z

## Authored
### Purpose
Decides which symbols of a file no reference of the whole graph touches, and what a 2D card that draws every row does with such a row under Tuning → 2D Layout → Unconnected: draws it as before, draws it faded, or folds it into the card's "+N symbols".

### Notes
- Written 2026-11-23 for a trial on the owner's word that day, before the PowerShell sample's parse pinned whole, a card of 138 unwired rows: "can we make it so that, by default, the symbols which have no reference to anything else are not shown or dimmed or something? I'm looking at this powershell module here going 'holy moly'" ([the day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-23/2026-11-23.1.record.md#turn-5)). Shown, the default, is the rule of 2026-10-03 (a file pinned whole keeps every row); the owner decides the default by eye.
- A symbol counts as touched by a link of the Explorer's graph that names it at either end, or by a reference within its own file as `buildSelfLoopEdges` finds them, the same references the card draws as laces. A file-level link (an import that names no symbol) touches no symbol. It is decided from the whole graph, not from the picture, so a row does not change kind with the pins or the display filters.
- `unconnectedRow` is the one rule of a row's treatment; `rowPresentation` in `branch-renderer.ts` calls it beside the compact card's own disclosure, so a folded row is a hidden row like any other and the count line, its press and the layout's measure of the card are the compact card's, not a second fold.
- The browser case `tests/e2e/unconnected-symbols.spec.ts` checks it against an oracle read from the engine's graph itself, not from this function.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `UnconnectedSymbols (interface)` {#symbol-unconnectedsymbols-interface}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L25)

##### `UnconnectedSymbols (interface)` — Summary
Each file's unconnected symbols, asked a file at a time: its symbols' normalized names, or nothing when it has none.

#### `unconnectedSymbols (function)` {#symbol-unconnectedsymbols-function}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L41)
- Returns: [`UnconnectedSymbols`](#symbol-unconnectedsymbols-interface)

##### `unconnectedSymbols (function)` — Summary
Each file's unconnected symbols, by the file's id, as their normalized names. A file whose every symbol is touched,
or that has none, is absent.

Worked out for a file when it is first asked for, from the links that touch it and its own laces, and kept: a map
draws a few cards, and until 2026-12-04 every symbol of every file of the graph was worked out before the first of
them, 2.0 s of the first picture's 2.8 s on WebsitePanel's whole export (45,247 files, 598,906 symbols) unslowed on
two cores (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/the-page.md`). What a link
touches is still read from every link of the graph, once, into each file's own list, so that a row's kind is the
graph's and never the picture's, as before.

#### `UnconnectedRow (type)` {#symbol-unconnectedrow-type}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L101)

##### `UnconnectedRow (type)` — Summary
What one row of a card pinned whole is under the lever: drawn as today, drawn faded, or not drawn.

#### `unconnectedRow (function)` {#symbol-unconnectedrow-function}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L108)
- Returns: [`UnconnectedRow`](#symbol-unconnectedrow-type)
- Parameters: `choice`: [`UnconnectedRows`](../../types.ts.mdmd.md#symbol-unconnectedrows)

##### `unconnectedRow (function)` — Summary
One row's treatment. Only an unconnected row of a card that draws every row is touched, and never one the person
asked for: a symbol pinned by name, the symbol the address or a search names, or a row whose evidence is open; nor
any row of a card whose folded rows the person has asked to see.

#### `CardExpansionLevel` {#symbol-cardexpansionlevel}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L120)

##### `CardExpansionLevel` — Summary
Progressive symbol disclosure level on a 2D card:
- `"collapsed"` (L0): default-visible rows only.
- `"connected"` (L1): hidden connected-elsewhere symbols also revealed inside primary `.node-symbols`.
- `"all"` (L2): globally unconnected symbols also revealed inside `.node-symbols-unconnected`.

#### `StoredExpansionLevel` {#symbol-storedexpansionlevel}
- Type: type
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L123)

##### `StoredExpansionLevel` — Summary
Non-default expansion level persisted in `controller.expandedCards`.

#### `SymbolDisclosureCounts` {#symbol-symboldisclosurecounts}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L126)

##### `SymbolDisclosureCounts` — Summary
Partition of a card's collapsible public symbols (excluding `Internals`).

#### `SymbolDisclosurePill` {#symbol-symboldisclosurepill}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L135)

##### `SymbolDisclosurePill` — Summary
One interactive pill in a card's symbol disclosure bar.

#### `SymbolDisclosurePlan (interface)` {#symbol-symboldisclosureplan-interface}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L151)

##### `SymbolDisclosurePlan (interface)` — Summary
Complete pill plan and placement for a card's symbol disclosure controls.

#### `symbolDisclosurePlan (function)` {#symbol-symboldisclosureplan-function}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/unconnected-symbols.ts#L170)
- Returns: [`SymbolDisclosurePlan`](#symbol-symboldisclosureplan-interface)
- Parameters: `counts`: [`SymbolDisclosureCounts`](#symbol-symboldisclosurecounts)

##### `symbolDisclosurePlan (function)` — Summary
Computes the exact 4-case symbol disclosure pills for a 2D card (2026-11-25):
1. `C = 0, U = 0`: no pills.
2. `C > 0, U = 0`: `+C connected` (L0) / `−C connected` (L1).
3. `C = 0, U > 0`: `+U unconnected` (L0) / `−U unconnected` (L2, at `.node-symbols-unconnected` seam).
4. `C > 0, U > 0`:
   - L0: `Connected +C` · `All +T`
   - L1: `+U unconnected` · `−C connected`
   - L2: `−U unconnected` · `−T all` (at `.node-symbols-unconnected` seam).

Every pill carries the exact row delta on click, zero inert pills are emitted, and stale expansion levels
(e.g. `level: "all"` after `U` drops to 0, or `level: "connected"` after `C` drops to 0) normalize cleanly.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.UnconnectedRows`](../../types.ts.mdmd.md#symbol-unconnectedrows) (type-only)
- [`subgraph-builder.buildSelfLoopEdges`](./subgraph-builder.ts.mdmd.md#symbol-buildselfloopedges)
- [`word-seams.countOf`](./word-seams.ts.mdmd.md#symbol-countof)
- [`symbolAnchors.normalizeSymbolIdentifier`](../symbolAnchors.ts.mdmd.md#symbol-normalizesymbolidentifier)
- [`types.ExplorerGraphPayload`](../../../shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/live-documentation-explorer.mdmd.md`](../../../../../../../layer-3/live-documentation-explorer.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
