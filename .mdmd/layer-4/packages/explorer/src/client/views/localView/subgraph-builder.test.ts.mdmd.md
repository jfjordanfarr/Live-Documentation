# `packages/explorer/src/client/views/localView/subgraph-builder.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/subgraph-builder.test.ts`
- File Bytes: 10433
- Generated At: 2026-12-08T20:42:24.428Z

## Authored
### Purpose
Checks self-reference construction and explicit path adjacency, including missing files, direction and symbol metadata.

### Notes
Originated with the December 19, 2025 extraction. Neighborhood, filter and cycle tests now exercise the shared disclosure in branches.test.ts, after retiring the separate three-column builder.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Unit tests for subgraph-builder pure functions.

Tests cover the graph-theoretic operations for building local subgraphs
and path subgraphs from explorer graph data.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`subgraph-builder.LinkEndpointResolver`](./subgraph-builder.ts.mdmd.md#symbol-linkendpointresolver) (type-only)
- [`subgraph-builder.NodeResolver`](./subgraph-builder.ts.mdmd.md#symbol-noderesolver) (type-only)
- [`subgraph-builder.buildPathSubgraph`](./subgraph-builder.ts.mdmd.md#symbol-buildpathsubgraph)
- [`subgraph-builder.buildSelfLoopEdges`](./subgraph-builder.ts.mdmd.md#symbol-buildselfloopedges)
- [`types.ExplorerGraphPayload`](../../../shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerLinkPayload`](../../../shared/types.ts.mdmd.md#symbol-explorerlinkpayload) (type-only)
- [`types.ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
- [`types.ExplorerPublicSymbol`](../../../shared/types.ts.mdmd.md#symbol-explorerpublicsymbol) (type-only)
- [`types.ExplorerTypeReference`](../../../shared/types.ts.mdmd.md#symbol-explorertypereference) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
