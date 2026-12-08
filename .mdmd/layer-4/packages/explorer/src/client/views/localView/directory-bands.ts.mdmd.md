# `packages/explorer/src/client/views/localView/directory-bands.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/directory-bands.ts`
- File Bytes: 10201
- Generated At: 2026-12-08T20:42:24.211Z

## Authored
### Purpose

Groups ranked files into nested directory bands spanning their columns. The ordering and placement steps use these bands to keep directories coherent while arranging files and wire lanes.

### Notes

- The cross-column grouping originated in the [March 26 Membrane Map work](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/03/2026-03-26/2026-03-26.1.md), verified in commit `c675a4eb`. It replaced a separate membrane per column and gained parent wrappers when the owner noticed missing common ancestors.
- [The October 12 retirement](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-12/2026-10-12.1.record.md#turn-4) moved the still-used grouping here without retaining the obsolete Membrane BFS layout. Column ranking belongs to the Local Map; these functions only build the hierarchy and assign non-overlapping initial band rows.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Directory grouping for the Local Map's ranked files and wire lanes. Pure layout, independent of the renderer.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `FlowNode` {#symbol-flownode}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-bands.ts#L4)

##### `FlowNode` — Summary
A node positioned within the dependency-flow layout.

#### `DirectoryBand` {#symbol-directoryband}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-bands.ts#L14)

##### `DirectoryBand` — Summary
A directory spanning columns, with nested bands or directly held files.

#### `parentDirectory` {#symbol-parentdirectory}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-bands.ts#L32)

##### `parentDirectory` — Summary
Extract the parent directory from a file path.

#### `computeDirectoryBands` {#symbol-computedirectorybands}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/directory-bands.ts#L76)
- Returns: [`DirectoryBand`](#symbol-directoryband)[]
- Parameters: `flowNodes`: `ReadonlyMap`; `kept`: `ReadonlySet`

##### `computeDirectoryBands` — Summary
Compute hierarchical cross-column directory bands (Strategy B+C).

1. Groups flow nodes by immediate parent directory → leaf bands
2. Builds a directory trie relative to the LCA
3. Collapses single-child chains (e.g. packages → shared → src → packages/engine/src)
4. At branching trie nodes, creates parent bands wrapping child bands
5. Assigns bandRow at each nesting level via greedy interval scheduling

A directory in `kept` is never collapsed into its only child and always wraps what it holds in a band of its own:
one whose handle carries something of its own, Pin That Many Use's count of its connected files left among its
cells or the fold-back of those asked for (2026-12-04). Collapsed, the directory drew nothing, and with it went the
only place those files were said.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
