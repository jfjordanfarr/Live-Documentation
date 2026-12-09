# `packages/explorer/src/client/graph-helpers.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/graph-helpers.ts`
- File Bytes: 12910
- Generated At: 2026-12-09T01:05:32.626Z

## Authored
### Purpose
Provides utility functions for graph data manipulation in the Explorer client. Includes link endpoint resolution, node lookup helpers, and graph traversal utilities used across multiple views.

### Notes
Extracted from client/index.ts during Dev Day 50 (12/19). These helpers are consumed by the Local Map, Circuit Board, and Force Graph views for consistent graph data access. `escapeHtml` is the client's one HTML escaper since 2026-10-08, when [the dead code sweep](../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-08/Probes/dead-code-sweep.md) replaced eleven local copies with it; it escapes the five characters that matter in text and attribute content alike.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Shared graph derivations used across Explorer views: test and documentation
coverage maps, related-document node/link projection, link-endpoint
resolution, HTML escaping, and typed input lookup.

Projecting hand-authored Markdown documents into graph nodes lives here as a
single rule so 2D and 3D views assign identical `related:` IDs and links.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `getInputById` {#symbol-getinputbyid}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L21)

##### `getInputById` — Summary
Get an input element by ID, returning null if not found or not an input.

#### `buildTestCoverageMap` {#symbol-buildtestcoveragemap}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L32)
- Returns: [`TestCoverageMap`](./types.ts.mdmd.md#symbol-testcoveragemap)
- Parameters: `graphData`: [`ExplorerGraphPayload`](../shared/types.ts.mdmd.md#symbol-explorergraphpayload); `_unnamed_`: [`ExplorerLinkPayload`](../shared/types.ts.mdmd.md#symbol-explorerlinkpayload)

##### `buildTestCoverageMap` — Summary
Build a map of implementation node IDs to their covering test nodes.

A test "covers" an implementation if there's a link from test → implementation.
This allows showing test coverage badges on non-test nodes.

#### `isDocumentArchetypeLike` {#symbol-isdocumentarchetypelike}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L78)

##### `isDocumentArchetypeLike` — Summary
Whether a node archetype represents documentation: a first-class scanned Markdown `document` or a legacy projected `related-doc`.

#### `buildDocCoverageMap (function overload 1)` {#symbol-builddoccoveragemap-function-overload-1}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L90)
- Returns: [`DocCoverageMap`](./types.ts.mdmd.md#symbol-doccoveragemap)

##### `buildDocCoverageMap (function overload 1)` — Summary
Build a map of source file IDs to their linked documentation entries (`"cites"` and `"cited-by"`).

Derives `Documented` backing marks directly from `graphData.links` (where one endpoint is a document node and the
other is a non-document file: `doc -> file` = `"cited-by"`, `file -> doc` = `"cites"`) merged with any legacy
`relatedDocLinks`, or from `relatedDocLinks` alone when called with the legacy single-argument signature.

#### `buildDocCoverageMap (function overload 2)` {#symbol-builddoccoveragemap-function-overload-2}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L93)
- Returns: [`DocCoverageMap`](./types.ts.mdmd.md#symbol-doccoveragemap)
- Parameters: `_unnamed_`: [`ExplorerLinkPayload`](../shared/types.ts.mdmd.md#symbol-explorerlinkpayload); `nodesById`: `ReadonlyMap`

#### `buildDocCoverageMap (function overload 3)` {#symbol-builddoccoveragemap-function-overload-3}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L99)
- Returns: [`DocCoverageMap`](./types.ts.mdmd.md#symbol-doccoveragemap)
- Parameters: `_unnamed_`: [`ExplorerLinkPayload`](../shared/types.ts.mdmd.md#symbol-explorerlinkpayload); `nodesById`: `ReadonlyMap`

#### `RELATED_DOC_PREFIX` {#symbol-related_doc_prefix}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L164)

##### `RELATED_DOC_PREFIX` — Summary
Prefix distinguishing hand-authored documentation nodes from Live Doc source file IDs.

#### `isRelatedDocId` {#symbol-isrelateddocid}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L167)

##### `isRelatedDocId` — Summary
Whether a node ID identifies a projected hand-authored documentation node (`related:<path>`).

#### `relatedDocNodeId` {#symbol-relateddocnodeid}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L170)

##### `relatedDocNodeId` — Summary
Stable node ID for a bundled hand-authored document path.

#### `relatedDocPathOf` {#symbol-relateddocpathof}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L173)

##### `relatedDocPathOf` — Summary
Workspace-relative document path for a `related:<path>` node ID, or `null` for non-document IDs.

#### `filePathOf` {#symbol-filepathof}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L177)

##### `filePathOf` — Summary
Workspace-relative path for any node or node ID, stripping the `related:` prefix on document nodes.

#### `ProjectedDocLink` {#symbol-projecteddoclink}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L185)

##### `ProjectedDocLink` — Summary
Directed link emitted for a projected hand-authored documentation relationship.

#### `RelatedDocumentProjection` {#symbol-relateddocumentprojection}
- Type: interface
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L193)

##### `RelatedDocumentProjection` — Summary
Result of projecting `relatedDocLinks` into Explorer nodes and counted directed links.

#### `projectRelatedDocuments` {#symbol-projectrelateddocuments}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L210)
- Returns: [`RelatedDocumentProjection`](#symbol-relateddocumentprojection)

##### `projectRelatedDocuments` — Summary
Shared single-source-of-truth projection of `relatedDocLinks` into `related:*` document nodes
(`archetype: "related-doc"`, `publicSymbols: []`) and counted directed citation links
(`cited-by`: `doc -> file`, `related-doc`: `file -> doc` or `doc -> doc`).

Used identically by both the 2D Local Map and the 3D Spatial Map so Display's unified
`Show Docs` switch draws the exact same document graph across both perspectives.

When `options.allowedSources` is given, edges to source files outside that set are omitted;
when `allowedSources` is empty (docs-only mode), valid document nodes linked to known source
files still surface cleanly without dangling links to hidden source files.

#### `withRelatedDocuments` {#symbol-withrelateddocuments}
- Type: function
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L303)
- Returns: [`ExplorerGraphPayload`](../shared/types.ts.mdmd.md#symbol-explorergraphpayload)
- Parameters: `graph`: [`ExplorerGraphPayload`](../shared/types.ts.mdmd.md#symbol-explorergraphpayload)

##### `withRelatedDocuments` — Summary
Returns `graph` augmented with projected `related:*` document nodes and citation links.
Preserves `graph.stats` unchanged and returns `graph` as-is when no documents are projected.

#### `resolveLinkEndpoint` {#symbol-resolvelinkendpoint}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L322)

##### `resolveLinkEndpoint` — Summary
Resolve a link endpoint to its node ID string.
Handles both string IDs and object references.

#### `escapeHtml` {#symbol-escapehtml}
- Type: const
- Source: [source](../../../../../../packages/explorer/src/client/graph-helpers.ts#L338)

##### `escapeHtml` — Summary
Escape HTML special characters for safe rendering.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.DocCoverageMap`](./types.ts.mdmd.md#symbol-doccoveragemap) (type-only)
- [`types.TestCoverageMap`](./types.ts.mdmd.md#symbol-testcoveragemap) (type-only)
- [`staticExplorerData.RelatedDocLink`](../shared/staticExplorerData.ts.mdmd.md#symbol-relateddoclink) (type-only)
- [`types.ExplorerGraphPayload`](../shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerLinkPayload`](../shared/types.ts.mdmd.md#symbol-explorerlinkpayload) (type-only)
- [`types.ExplorerNodePayload`](../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->
