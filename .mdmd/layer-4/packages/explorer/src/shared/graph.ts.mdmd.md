# `packages/explorer/src/shared/graph.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/shared/graph.ts`
- File Bytes: 18177
- Generated At: 2026-12-08T22:05:38.455Z

## Authored
### Purpose
Projects the graph index into the `ExplorerGraphPayload` the Explorer views render: nodes with dependency references and type references, links, and statistics. One pure function, which the client runs on the bundle it loads.

### Notes
- Complete documented headings are retained as symbol identities, including kind and overload suffixes. Reference anchors are resolved once through each target document's symbol table before links reach the views; the extended symbols retain their anchors for same-file references. This boundary prevents the display, pins, hover and reader from independently guessing which declaration a bare name meant ([November 3](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/Summarized/2026-11-03.1.SUMMARIZED.md#turn-2)).
- Created 2025-11-22 as `server/graph.ts`, moved to `shared/` on 2026-03-09, and rewritten on 2026-09-28 to read the graph index instead of building a graph of its own.
- The stat `dependenciesOutsideScan` counts the dependency lines whose edge has no target inside the scan, packages, builtins and files the scan does not hold. It was `referencesOutsideScan` from 2026-10-14, when the footer stopped calling them "missing dependencies", which told a reader something was broken ([Turn 6](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-6)), and was renamed on 2026-10-30 for what it counts: dependency lines, not references.
- The stat `references` (2026-10-30, the owner's decision of [Turn 3](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)) is the documented references between two files of the scan, `documentedReferences` over the links: each link's `referenceCount`, one when it has none. It is the one number the sidebar and Knowledge Sources print. `links` is smaller wherever a signature names one type in several places, one link carrying several references: 4,622 links and 4,651 references on this repository that day. The history's moments count through the same function.
- It keeps the shape the views were written against, quirks included: a type reference to a symbol of the same file, or to a doc the graph lacks, is reported unresolved; a bare type name keeps its `[]` suffix; type references become `type-reference` links after every dependency link. Those go when the views read the graph directly (vision step 3).

Signature facts remain available as dependency metadata but are emitted as links only once, under their type/inheritance kind. Repeated documented references sharing one visible endpoint/kind pair retain a referenceCount, and resolved target anchors retain canonical symbol identity. This corrects the display duplication that otherwise inflated spatial coupling; the graph index itself is not altered. This supports [the shared-preset design](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-6--shared-presets-and-advanced-tuning-approved-for-implementation).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The Explorer's view of the graph.

The Explorer client reads the derived graph index like every other consumer
and projects it into the node-and-link payload its views were written
against. The projection is one pure function, so the client runs it on the
bundle the static builder wrote. It keeps the shape the views expect, quirks
included, until the views read the graph directly.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `RUNTIME_ENTRY_REASONS` {#symbol-runtime_entry_reasons}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L50)
- Returns: `ReadonlySet`

##### `RUNTIME_ENTRY_REASONS` — Summary
Runtime execution entry reasons that expose a sunlit exterior World Map doorway in BOTH 2D and 3D.

Explicitly excludes `"module"` (build-time library exports such as `package.json` `main`/`exports`,
`src/lib.rs`, `.psm1`) and `"tooling"` (manifests/configs), which are build-time dependency surfaces
rather than exterior runtime doorways.

#### `DoorwayCandidateSymbol` {#symbol-doorwaycandidatesymbol}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L53)

##### `DoorwayCandidateSymbol` — Summary
Minimal symbol shape checked for external World Map doorways.

#### `DoorwayCandidateEntry` {#symbol-doorwaycandidateentry}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L59)

##### `DoorwayCandidateEntry` — Summary
Minimal entry point shape checked for runtime external doorways.

#### `DoorwayCandidateNode` {#symbol-doorwaycandidatenode}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L66)

##### `DoorwayCandidateNode` — Summary
Minimal node shape checked for external World Map doorways (shared across 2D and 3D).

#### `isSymbolOpeningDoorway` {#symbol-issymbolopeningdoorway}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L94)
- Parameters: `symbol`: [`DoorwayCandidateSymbol`](#symbol-doorwaycandidatesymbol)

##### `isSymbolOpeningDoorway` — Summary
Whether a public symbol exposes a served external opening (non-SQL `route`, hosted `service-contract`,
hosted `address`, plus `SQL_OBJECT_KINDS` when `includeSql` is true). Unhosted `contracts` return `false`.

#### `runtimeEntriesOf` {#symbol-runtimeentriesof}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L119)
- Returns: `E`[]
- Constraints: [`DoorwayCandidateEntry`](#symbol-doorwaycandidateentry)

##### `runtimeEntriesOf` — Summary
Filter a file's entries down to canonical runtime exterior doors (`command`, `program`, `declared`).

#### `hasExternalRuntimeDoorway` {#symbol-hasexternalruntimedoorway}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L139)
- Parameters: `node`: [`DoorwayCandidateNode`](#symbol-doorwaycandidatenode)

##### `hasExternalRuntimeDoorway` — Summary
Canonical single-source predicate shared by 2D and 3D: whether a node exposes an exterior runtime doorway.

- Served external openings (`route`, hosted `service-contract`, hosted `address`, plus `SQL_OBJECT_KINDS`
  when `includeSql` is true — e.g. inside a database `"drum"` room or 2D SQL symbol rows).
- Runtime execution entries (`command`, `program`, `declared`), except on pure SQL scripts outside a drum.
- Build-time dependency surfaces (`module` exports, unhosted `contracts`, `tooling` manifests) return `false`.

#### `explorerGraphOf` {#symbol-explorergraphof}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L169)
- Returns: [`ExplorerGraphPayload`](./types.ts.mdmd.md#symbol-explorergraphpayload)
- Parameters: `graph`: [`LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph)

##### `explorerGraphOf` — Summary
Projects the graph into the Explorer's node-and-link payload. A payload made for the same graph by
{@link explorerGraphInTurns} is taken, once, in its place.

#### `explorerGraphInTurns` {#symbol-explorergraphinturns}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L194)
- Parameters: `graph`: [`LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph)

##### `explorerGraphInTurns` — Summary
The same projection, made a file at a time with a turn for the page about every `sliceMs` (2026-12-04): on WebsitePanel's
whole export (45,247 files) it was 1.9 s of a 7.2 s task in which the page did not answer while the map first opened
(`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/large-folders/README.md`). What it makes is kept
for the next {@link explorerGraphOf} of the same graph.

#### `STEPS_A_FILE` {#symbol-steps_a_file}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L214)

##### `STEPS_A_FILE` — Summary
How many steps {@link explorerGraphSteps} takes for each file: one in each of its three passes.

#### `documentedReferences` {#symbol-documentedreferences}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/shared/graph.ts#L362)

##### `documentedReferences` — Summary
How many documented references the links carry between two files of the
scan: each link counts its `referenceCount`, one when it has none. A link
from a signature that names the same type in three places is one link and
three references. Today's stats and a moment of the history count through
this one function, and Knowledge Sources reads today's, so that no two
places in the Explorer give the number differently (2026-10-30).
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.isDocumentArchetype`](../../../engine/src/config/liveDocumentationConfig.ts.mdmd.md#symbol-isdocumentarchetype)
- [`document.unreadLinesWords`](../../../engine/src/live-docs/document.ts.mdmd.md#symbol-unreadlineswords)
- [`graph.GraphEdge`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-graphedge) (type-only)
- [`graph.GraphFile`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-graphfile) (type-only)
- [`graph.LiveDocGraph`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`graph.fileAt`](../../../engine/src/live-docs/graph.ts.mdmd.md#symbol-fileat)
- [`openings.OPENING_KINDS`](../../../engine/src/live-docs/openings.ts.mdmd.md#symbol-opening_kinds)
- [`openings.SQL_OBJECT_KINDS`](../../../engine/src/live-docs/openings.ts.mdmd.md#symbol-sql_object_kinds)
- [`types.ExplorerDependencyReference`](./types.ts.mdmd.md#symbol-explorerdependencyreference) (type-only)
- [`types.ExplorerEntryPoint`](./types.ts.mdmd.md#symbol-explorerentrypoint) (type-only)
- [`types.ExplorerGraphPayload`](./types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerLinkPayload`](./types.ts.mdmd.md#symbol-explorerlinkpayload) (type-only)
- [`types.ExplorerNodePayload`](./types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
- [`types.ExplorerPublicSymbol`](./types.ts.mdmd.md#symbol-explorerpublicsymbol) (type-only)
- [`types.ExplorerTypeReference`](./types.ts.mdmd.md#symbol-explorertypereference) (type-only)
<!-- LIVE-DOC:END Dependencies -->
