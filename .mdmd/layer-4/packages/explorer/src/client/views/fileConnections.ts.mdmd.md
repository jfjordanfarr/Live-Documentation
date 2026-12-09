# `packages/explorer/src/client/views/fileConnections.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/fileConnections.ts`
- File Bytes: 2555
- Generated At: 2026-12-09T01:05:32.813Z

## Authored
### Purpose
Projects canonical references into counted, undirected file pairs for the Force Graph overview.

### Notes
Parallel symbol references and reciprocal dependencies share one visible file relationship. Internal references do not connect different files; the canonical graph retains every original edge.

A projected edge may represent several documented references sharing endpoints. Pair counts sum that multiplicity (one for older inputs), including reciprocal directions, without multiplying it again through display aliases. This supports [the shared-preset design](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-6--shared-presets-and-advanced-tuning-approved-for-implementation).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Aggregates symbol-level dependency edges into counted file-pair connections
for the 3D Local Map while preserving forward and backward reference counts.

Self-references stay excluded, canonical symbol links remain untouched, and
endpoint pairs are sorted by path so bidirectional traffic shares one wire.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `FileConnection` {#symbol-fileconnection}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/fileConnections.ts#L17)

##### `FileConnection` — Summary
A file-pair summary for a connectivity overview; the canonical symbol edges remain untouched. One pair stands for
both directions between two files, its endpoints in path order so that the pair's identity does not depend on which
way the references run: `forward` counts the references in which `source` uses `target`, `backward` those in which
`target` uses `source`, and `count` is their sum. The 3D map draws the pair as one wire and says its directions on
hover, each with its count (2026-10-30; before, the directions were merged away and no wire could say which file
used which). The colour that ran along the wire by its directions was withdrawn on 2026-10-31 at the owner's eye.

#### `fileConnections` {#symbol-fileconnections}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/fileConnections.ts#L30)
- Returns: [`FileConnection`](#symbol-fileconnection)[]

##### `fileConnections` — Summary
Collapse parallel and reciprocal references to one file-level relationship that remembers its directions.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
