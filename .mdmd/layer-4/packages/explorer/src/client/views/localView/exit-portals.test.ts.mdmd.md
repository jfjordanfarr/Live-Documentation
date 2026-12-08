# `packages/explorer/src/client/views/localView/exit-portals.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/exit-portals.test.ts`
- File Bytes: 12336
- Generated At: 2026-12-08T20:42:24.269Z

## Authored
### Purpose
Unit tests for 2D exit-portal ray-box intersections, coordinate transforms, same-edge clustering, cut-sign obstacle avoidance, and WCAG Label-in-Name pill naming.

### Notes
Added alongside `exit-portals.ts` on 2026-11-25 ([Turn 3](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-25/2026-11-25.1.record.md#turn-3)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Unit tests for off-screen directional exit portals (`exit-portals.ts`).

Verifies ray-box intersection, camera & mirrored coordinate projection, off-screen margin
filtering, partner deduplication, edge clustering (28 px), max-4-per-edge capping without
losing partners, border obstacle avoidance (`.map-cut-sign` 44 px clearance), and WCAG SC
2.5.3 Label in Name compliance.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`exit-portals.DEFAULT_EDGE_INSET`](./exit-portals.ts.mdmd.md#symbol-default_edge_inset)
- [`exit-portals.FocusedWireEndpoint`](./exit-portals.ts.mdmd.md#symbol-focusedwireendpoint) (type-only)
- [`exit-portals.PortalFrame`](./exit-portals.ts.mdmd.md#symbol-portalframe) (type-only)
- [`exit-portals.boundsToFrame`](./exit-portals.ts.mdmd.md#symbol-boundstoframe)
- [`exit-portals.computeExitPortals`](./exit-portals.ts.mdmd.md#symbol-computeexitportals)
- [`exit-portals.layoutToFrame`](./exit-portals.ts.mdmd.md#symbol-layouttoframe)
- [`exit-portals.portalLabels`](./exit-portals.ts.mdmd.md#symbol-portallabels)
- [`exit-portals.rayBoxIntersect`](./exit-portals.ts.mdmd.md#symbol-rayboxintersect)
- [`layout-measure.Bounds`](./layout-measure.ts.mdmd.md#symbol-bounds) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
