# `packages/explorer/src/client/views/localView/symbol-highlight.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/symbol-highlight.test.ts`
- File Bytes: 17097
- Generated At: 2026-12-08T20:42:24.437Z

## Authored
### Purpose
Unit tests for symbol highlight computation. Covers edge-symbol matching, `__internals__` handling, collapse mode detection, and node-wide exporter identification (barrel files, assets).

### Notes
Created during Dev Day 50 (12/19). Tests `computeSymbolHighlight()` with various subgraph configurations to ensure correct related symbol/edge/node set computation without DOM involvement.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Unit tests for symbol-highlight pure computation functions.

Tests cover the logic for computing which symbols, edges, and nodes
should be highlighted when a symbol is hovered or pinned.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`directory-flow.pairLines`](./directory-flow.ts.mdmd.md#symbol-pairlines)
- [`symbol-highlight.computeSymbolHighlight`](./symbol-highlight.ts.mdmd.md#symbol-computesymbolhighlight)
- [`types.LocalEdge`](./types.ts.mdmd.md#symbol-localedge) (type-only)
- [`types.LocalSubgraph`](./types.ts.mdmd.md#symbol-localsubgraph) (type-only)
- [`types.LocalViewOptions`](./types.ts.mdmd.md#symbol-localviewoptions) (type-only)
- [`types.ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
