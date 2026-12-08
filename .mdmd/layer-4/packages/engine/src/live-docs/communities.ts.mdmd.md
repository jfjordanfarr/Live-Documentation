# `packages/engine/src/live-docs/communities.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/engine/src/live-docs/communities.ts`
- File Bytes: 42316
- Generated At: 2026-12-08T21:32:46.986Z

## Authored
### Purpose
Pure, deterministic multi-level Leiden community detection over a Live Documentation dependency graph. Serves as the single shared emergent-grouping engine for both the 3D Local Map in Flow mode at `Context: Scan root` and `live-docs:inspect --communities`, partitioning connected components strictly by weighted reference topology without directory names or synthetic cluster IDs.

### Notes
- Added on `2026-12-06` ([Turn 8](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-06/2026-12-06.1.record.md#turn-8) and [emergent groupings history probe](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-06/Probes/emergent-groupings-history/README.md)) as the first true modularity-based community engine in this repository, honoring the owner's bioinformatics degree-corrected null model and strict Declared (`Structure`) vs. Emergent (`Flow`) separation.
- Enforces Newman-Girvan modularity floors (`DEFAULT_MIN_MODULARITY = 0.15`), Leiden internal connectivity, coarsened recursive sub-partitions (`6–10` children on pop), strictly zero 1-cell embryos, and internal-centrality hub naming so shared utilities do not hijack domain clusters.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Deterministic Leiden community detection over the Live Documentation dependency graph.

Single shared engine for both the Explorer (3D Local Map Flow at `Context: Scan root`) and the
CLI (`live-docs:inspect --communities`). Partitions a connected component purely from its
weighted reference topology — zero directory boundaries, zero synthetic `cluster001` IDs — using
deterministic multi-level Leiden modularity optimization (fast local moving + well-connected
subset refinement + connected-component enforcement), guarded by a minimum Newman-Girvan
modularity floor (`Q >= minModularity`), coarsened recursive sub-partitions (~6–12 children per
pop with strictly zero 1-cell embryos), and internal-centrality hub naming.

Pure-function module: no DOM, no filesystem, no Three.js.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `DEFAULT_MIN_MEMBERS` {#symbol-default_min_members}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L23)

##### `DEFAULT_MIN_MEMBERS` — Summary
Minimum component size required before splitting into macro emergent communities (smaller components stay one intact group).

#### `DEFAULT_MIN_MODULARITY` {#symbol-default_min_modularity}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L26)

##### `DEFAULT_MIN_MODULARITY` — Summary
Default minimum Newman-Girvan modularity `Q` required to accept a macro community split.

#### `DEFAULT_MIN_SUB_MODULARITY` {#symbol-default_min_sub_modularity}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L29)

##### `DEFAULT_MIN_SUB_MODULARITY` — Summary
Default minimum internal modularity `Q` required to sub-partition a macro community on pop.

#### `DEFAULT_MAX_COMMUNITIES` {#symbol-default_max_communities}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L32)

##### `DEFAULT_MAX_COMMUNITIES` — Summary
Default target maximum macro communities at the top level.

#### `DEFAULT_MIN_COMMUNITIES` {#symbol-default_min_communities}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L35)

##### `DEFAULT_MIN_COMMUNITIES` — Summary
Default target minimum macro communities when a large modular component can split further.

#### `DEFAULT_MAX_SUB_COMMUNITIES` {#symbol-default_max_sub_communities}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L38)

##### `DEFAULT_MAX_SUB_COMMUNITIES` — Summary
Default target maximum sub-communities emitted when a macro community pops (~6–12 children).

#### `DEFAULT_MIN_SUB_COMMUNITIES` {#symbol-default_min_sub_communities}
- Type: const
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L41)

##### `DEFAULT_MIN_SUB_COMMUNITIES` — Summary
Default target minimum sub-communities below which tiny connected sub-clusters stop merging.

#### `CommunityEdgeInput` {#symbol-communityedgeinput}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L44)

##### `CommunityEdgeInput` — Summary
Weighted reference edge fed into the community detector.

#### `CommunityNodeInfo` {#symbol-communitynodeinfo}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L52)

##### `CommunityNodeInfo` — Summary
Optional display/source classification metadata for hub naming (never fed into clustering).

#### `CommunityOptions` {#symbol-communityoptions}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L60)

##### `CommunityOptions` — Summary
Configuration options for deterministic Leiden community partitioning.

#### `EmergentSubCommunity` {#symbol-emergentsubcommunity}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L82)

##### `EmergentSubCommunity` — Summary
One emergent sub-community nested inside a macro community (strictly >= 2 files, internally connected).

#### `EmergentCommunity` {#symbol-emergentcommunity}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L94)

##### `EmergentCommunity` — Summary
One macro emergent community partitioned purely from the reference graph.

#### `UnsplitReason` {#symbol-unsplitreason}
- Type: type
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L114)

##### `UnsplitReason` — Summary
Reason why a component was left unsplit rather than artificially partitioned.

#### `CommunityPartition` {#symbol-communitypartition}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L117)

##### `CommunityPartition` — Summary
Deterministic result of Leiden community detection over a set of member files.

#### `CommunityCrossLink` {#symbol-communitycrosslink}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L131)

##### `CommunityCrossLink` — Summary
Bundled reference connection between two macro communities.

#### `GraphCommunitiesResult` {#symbol-graphcommunitiesresult}
- Type: interface
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L141)

##### `GraphCommunitiesResult` — Summary
Whole-graph emergent communities summary shared by CLI `inspect --communities` and headless tooling.

#### `computeModularity` {#symbol-computemodularity}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L239)
- Parameters: `edges`: `ReadonlyArray`

##### `computeModularity` — Summary
Exact Newman-Girvan modularity `Q` (at resolution `gamma`, default `1.0`) of partition `comm`
over base undirected edges `edges`.

#### `partitionCommunities` {#symbol-partitioncommunities}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L828)
- Returns: [`CommunityPartition`](#symbol-communitypartition)
- Parameters: `options`: [`CommunityOptions`](#symbol-communityoptions)

##### `partitionCommunities` — Summary
Partition a set of member files purely from their weighted reference edges via deterministic
multi-level Leiden community detection.

#### `graphCommunities` {#symbol-graphcommunities}
- Type: function
- Source: [source](../../../../../../packages/engine/src/live-docs/communities.ts#L1066)
- Returns: [`GraphCommunitiesResult`](#symbol-graphcommunitiesresult)
- Parameters: `graph`: [`LiveDocGraph`](./graph.ts.mdmd.md#symbol-livedocgraph); `options`: [`CommunityOptions`](#symbol-communityoptions)

##### `graphCommunities` — Summary
Compute deterministic emergent Leiden communities over a `LiveDocGraph`: partitions the main
connected component using the exact documented reference counts from each file's `edges`, and
reports inter-community reference bundles alongside any remaining disconnected groups and lone
files.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`liveDocumentationConfig.isDocumentArchetype`](../config/liveDocumentationConfig.ts.mdmd.md#symbol-isdocumentarchetype)
- [`graph.LiveDocGraph`](./graph.ts.mdmd.md#symbol-livedocgraph) (type-only)
- [`pathfind.fileGroups`](./pathfind.ts.mdmd.md#symbol-filegroups-function)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/live-documentation-engine.mdmd.md`](../../../../../layer-3/live-documentation-engine.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
