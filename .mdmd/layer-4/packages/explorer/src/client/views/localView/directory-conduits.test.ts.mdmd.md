# `packages/explorer/src/client/views/localView/directory-conduits.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/directory-conduits.test.ts`
- File Bytes: 10950
- Generated At: 2026-12-08T20:42:24.216Z

## Authored
### Purpose
Unit tests for 2D closed-directory conduit aggregation, Offers → Uses directionality, Flow vs Folder Grid visibility filtering, stroke widths, tooltips, and routing.

### Notes
Added alongside `directory-conduits.ts` on 2026-11-25 ([Turn 3](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-3)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Unit tests for aggregated closed-directory conduits (`directory-conduits.ts`).

Verifies Offers -> Uses aggregation across closed directory boxes and open file cards,
exclusion of internal intra-folder links and file-to-file links, node-filter adherence,
deterministic sorting, Flow vs Folder Grid visibility rules, logarithmic stroke width
scaling, tooltip wording, and non-overlapping conduit path geometry.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.BezierTuning`](../../types.ts.mdmd.md#symbol-beziertuning) (type-only)
- [`directory-conduits.computeDirectoryConduits`](./directory-conduits.ts.mdmd.md#symbol-computedirectoryconduits)
- [`directory-conduits.conduitDescription`](./directory-conduits.ts.mdmd.md#symbol-conduitdescription)
- [`directory-conduits.conduitKey`](./directory-conduits.ts.mdmd.md#symbol-conduitkey)
- [`directory-conduits.conduitRoute`](./directory-conduits.ts.mdmd.md#symbol-conduitroute)
- [`directory-conduits.conduitStrokeWidth`](./directory-conduits.ts.mdmd.md#symbol-conduitstrokewidth)
- [`directory-conduits.visibleDirectoryConduits`](./directory-conduits.ts.mdmd.md#symbol-visibledirectoryconduits)
- [`types.ExplorerLinkPayload`](../../../shared/types.ts.mdmd.md#symbol-explorerlinkpayload) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
