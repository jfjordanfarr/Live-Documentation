# `packages/explorer/src/shared/types.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/shared/types.ts`
- File Bytes: 9307
- Generated At: 2026-12-09T01:05:33.173Z

## Authored
### Purpose
The node-and-link payload the Explorer views render, projected from the graph index by `explorerGraphOf`.

### Notes
- Created 2025-11-21 when the monolithic `visualize-explorer.ts` was split into client, server and shared modules. The HTTP API these types once described was retired on 2026-03-10; the detail payload it answered with went on 2026-09-28.
- Extended in December 2025 with `ExplorerTypeReference` and `ExplorerPublicSymbol` to support type-reference rendering in the Local Map.
- `ExplorerGraphStats.dependenciesOutsideScan` is the count the footer shows of dependency lines whose target the scan does not hold: `missingDependencies` until 2026-10-14 (nothing is missing, the targets are outside the scan), `referencesOutsideScan` until 2026-10-30, when `references`, the documented references the sidebar and Knowledge Sources both print, was added beside `links` ([Turn 3](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)). It is optional because a moment of the history keeps no dependency lines and so does not know it.

`symbolCount` on a node (2026-10-18, the plan's C4): the public-symbol count alone, for a file at a step of the history whose docs the bundle does not carry; absent for today's files, whose `publicSymbols` are named.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Canonical graph payload types shared between bundle builders and Explorer
views: nodes, symbol metadata, external entry points and bindings, directed
dependency links, and corpus statistics.

Projected from the graph index by `shared/graph.ts` and kept independent of
browser DOM types so headless reports and client views consume one schema.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ExplorerLinkKind` {#symbol-explorerlinkkind}
- Type: type
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L25)

##### `ExplorerLinkKind` — Summary
Discriminant for the relationship kind carried on explorer graph edges.

The core values (`"dependency"`, `"extends"`, `"implements"`) correspond to
the relationship kinds the Live Doc parser extracts from markdown dependency
bullets and symbol documentation. The branded `string &` intersection allows
future link kinds to flow through without breaking existing switch statements.

##### `ExplorerLinkKind` — Remarks
Created 2025-11-21 as a plain `string` in the original monolithic explorer
script; narrowed to a branded union on 2025-11-25 when symbol-level edge
metadata was threaded through the pipeline to honour the headless/UI parity
principle. Was the subject of a barrel-file resolution bug (2025-12-18)
where the symbol index resolved it to `index.ts` instead of this file.

#### `ExplorerDependencyReference` {#symbol-explorerdependencyreference}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L46)

##### `ExplorerDependencyReference` — Summary
A single dependency edge from the perspective of the owning node.

Replaces the original bare `string[]` dependency representation that existed
prior to 2025-11-25. The user's assertion of headless/UI parity on 2025-11-24
drove the refactor: the UI must surface everything the Live Doc encodes,
including the target symbol anchor, originating source symbol, link kind,
and whether the target could be resolved to a known graph node.

##### `ExplorerDependencyReference` — Remarks
`raw` preserves the verbatim markdown link source text,
while `label` is the human-readable display name. `resolved` is `false` when
the target path could not be matched to any node in the graph — these edges
populate `missingDependencies` on the node payload.

#### `ExplorerTypeReference` {#symbol-explorertypereference}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L66)

##### `ExplorerTypeReference` — Summary
Represents a type reference for a public symbol, enabling type-aware navigation.

##### `ExplorerTypeReference` — Remarks
When a symbol's return type, parameter type, or inheritance clause references
a type defined in another Live Doc, we capture this information to enable
click-to-navigate in the Local Map view.

#### `ExplorerSymbolBinding` {#symbol-explorersymbolbinding}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L86)

##### `ExplorerSymbolBinding` — Summary
An external binding attached to a public symbol: a name a caller outside the
scan reaches the symbol by (such as an HTTP route or a hosted SOAP contract)
or a contract the symbol declares without serving it, with its kind.

#### `ExplorerPublicSymbol` {#symbol-explorerpublicsymbol}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L94)

##### `ExplorerPublicSymbol` — Summary
Extended symbol information including kind, external openings/contracts, and type references.

#### `ExplorerEntryPoint` {#symbol-explorerentrypoint}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L118)

##### `ExplorerEntryPoint` — Summary
Canonical non-tooling entry point carried from a file's Live Doc (`Entry:` lines).

Keeps entry points not already represented as symbol openings: runtime execution entries
(`declared`, `command`, `program` — sunlit World Map exterior doors in both 2D and 3D) and
build-time library export surfaces (`module` — retained for graph/reachability consumers, NOT
exterior runtime doorways). Excludes `tooling` (manifests/configs) and `opening` (already
threaded on {@link ExplorerNodePayload.publicSymbolsExtended}).

#### `ExplorerNodePayload` {#symbol-explorernodepayload}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L140)

##### `ExplorerNodePayload` — Summary
The full payload for a single node in the explorer graph.

Serialised to JSON by the explorer HTTP server and consumed by the client
to render the Local Map’s 2D and 3D representations.
Each node maps 1:1 to a tracked workspace artifact and its corresponding
Live Doc.

##### `ExplorerNodePayload` — Remarks
Originally defined inline in the monolithic `visualize-explorer.ts` on
2025-11-21 with `dependencies: string[]`. Extended on 2025-11-25 with
structured `ExplorerDependencyReference` and `missingDependencies` to
honour headless/UI parity. `publicSymbolsExtended` was added 2025-12-05
for type-reference navigation in the Local Map.

#### `ExplorerLinkPayload` {#symbol-explorerlinkpayload}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L186)

##### `ExplorerLinkPayload` — Summary
A directed edge in the explorer graph, connecting two node IDs.

`source` and `target` are node IDs (code paths) or objects carrying an `id`
property — the dual representation accommodates both raw JSON and D3's
force-simulation node references which replace string IDs with object refs.

##### `ExplorerLinkPayload` — Remarks
Originally `source: string; target: string; kind: string;` on 2025-11-21.
`sourceSymbol`/`targetSymbol` were added on 2025-11-25 to carry symbol-level
anchor information, enabling the Local Map to highlight individual symbols
in the dependency columns rather than just file-level cards.

#### `ExplorerGraphStats` {#symbol-explorergraphstats}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L197)

##### `ExplorerGraphStats` — Summary
Summary statistics for the explorer graph, which the sidebar's line prints.

#### `ExplorerGraphPayload` {#symbol-explorergraphpayload}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/types.ts#L216)

##### `ExplorerGraphPayload` — Summary
The node-and-link payload the Explorer views render.

Contains the complete graph (all nodes and edges) plus summary statistics.
The client projects it from the graph index in the bundle.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
