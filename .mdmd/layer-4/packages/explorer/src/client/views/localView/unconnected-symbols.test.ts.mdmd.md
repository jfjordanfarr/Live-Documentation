# `packages/explorer/src/client/views/localView/unconnected-symbols.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/unconnected-symbols.test.ts`
- File Bytes: 13799
- Generated At: 2026-12-07T05:04:54.855Z

## Authored
### Purpose
Holds which symbols count as unconnected (one used from another file, one that uses another file, one tied only within its file, one tied to nothing, a file with no symbols) and how each value of the Unconnected lever treats a row.

### Notes
- Written 2026-11-23 with `unconnected-symbols.ts`, for the trial of that day ([the day's record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-23/2026-11-23.1.record.md#turn-5)). The within-file tie is a bare type name of the file's own, as the Explorer's graph carries one, so that the case exercises the same path the card's laces take.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`subgraph-builder.buildSelfLoopEdges`](./subgraph-builder.ts.mdmd.md#symbol-buildselfloopedges)
- [`unconnected-symbols.CardExpansionLevel`](./unconnected-symbols.ts.mdmd.md#symbol-cardexpansionlevel) (type-only)
- [`unconnected-symbols.symbolDisclosurePlan`](./unconnected-symbols.ts.mdmd.md#symbol-symboldisclosureplan-function)
- [`unconnected-symbols.unconnectedRow`](./unconnected-symbols.ts.mdmd.md#symbol-unconnectedrow-function)
- [`unconnected-symbols.unconnectedSymbols`](./unconnected-symbols.ts.mdmd.md#symbol-unconnectedsymbols-function)
- [`symbolAnchors.normalizeSymbolIdentifier`](../symbolAnchors.ts.mdmd.md#symbol-normalizesymbolidentifier)
- [`types.ExplorerLinkPayload`](../../../shared/types.ts.mdmd.md#symbol-explorerlinkpayload) (type-only)
- [`types.ExplorerNodePayload`](../../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
