# `packages/engine/src/live-docs/leftUnlinked.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/leftUnlinked.ts`
- File Bytes: 1902
- Generated At: 2026-12-08T20:42:22.289Z

## Authored
### Purpose
Counts, by reason, what a scan's files left unlinked, read from each doc's `Left Unlinked` section: the one count that `inspect --reachable` prints and that Knowledge Sources and its facts download show, so that no two of them can disagree. Written on 2026-12-04, when the docs began to say what their readers declined to draw and why ([the record](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/left-unlinked/README.md)); until then only the command line's last lines said it, and the scanning page said nothing.

### Notes
- A name left unlinked is no line: nothing here is an edge, and no walk reads it.
- The run's own last lines are counted in the generator from the docs it writes, not here, since the generator has the composed doc in hand before any graph exists.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
What a scan's files left unlinked, counted by reason from their docs' `Left Unlinked` sections: the one count the
command line's `inspect --reachable`, Knowledge Sources and the facts download give alike, so that no two of them can
disagree (2026-12-04). A name left unlinked is never a line: nothing here is an edge, and no walk reads it.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LeftUnlinkedReason` {#symbol-leftunlinkedreason}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/leftUnlinked.ts#L12)

##### `LeftUnlinkedReason` — Summary
One reason, in the run's own words, with how many names it holds across the scan and the files that hold them.

#### `leftUnlinkedByReason` {#symbol-leftunlinkedbyreason}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/leftUnlinked.ts#L26)
- Returns: [`LeftUnlinkedReason`](#symbol-leftunlinkedreason)[]
- Parameters: `files`: `Iterable`

##### `leftUnlinkedByReason` — Summary
The scan's reasons left unlinked, the reason holding the most names first (ties by its words), each with its files in
path order.

##### `leftUnlinkedByReason` — Parameters
- `files`: The scan's files, each with its doc's `Left Unlinked` section where it has one.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`document.LeftUnlinked`](./document.ts.mdmd.md#symbol-leftunlinked) (type-only)
- [`compareText`](../tooling/compareText.ts.mdmd.md#symbol-comparetext)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/live-documentation-engine.mdmd.md`](../../../../../layer-3/live-documentation-engine.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
