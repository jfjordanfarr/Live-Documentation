# `packages/explorer/src/client/views/forceGraphChamber.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/forceGraphChamber.test.ts`
- File Bytes: 17294
- Generated At: 2026-12-07T22:16:45.860Z

## Authored
### Purpose
Verifies the pure geometry, doorway clustering, collimated light shafts, analytical floor contact shadows, palette derivation, draw-call ceiling (`<= 4`), non-pickability, and zero-doorway / open-top skylight invariants of [forceGraphChamber.ts](./forceGraphChamber.ts.mdmd.md).

### Notes
Added alongside `forceGraphChamber.ts` in the 2026-12-07 3D chamber pass ([record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-07/2026-12-07.1.record.md#turn-8)) to lock down room clearance margins across `cube`/`tile`/`drum`, sun vs. moon palette derivation across every built-in palette, oracle isolation tagging, and zero floating aperture quads for open-top `terrarium` skylights.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`palette.GRAPHITE_VIVID`](../palette.ts.mdmd.md#symbol-graphite_vivid)
- [`palette.PALETTES`](../palette.ts.mdmd.md#symbol-palettes)
- [`palette.PAPER`](../palette.ts.mdmd.md#symbol-paper)
- [`palette.groundKey`](../palette.ts.mdmd.md#symbol-groundkey)
- [`forceGraphChamber.CHAMBER_SHAPES`](./forceGraphChamber.ts.mdmd.md#symbol-chamber_shapes)
- [`forceGraphChamber.CHAMBER_STYLES`](./forceGraphChamber.ts.mdmd.md#symbol-chamber_styles)
- [`forceGraphChamber.ChamberBody`](./forceGraphChamber.ts.mdmd.md#symbol-chamberbody) (type-only)
- [`forceGraphChamber.ChamberDoorwayPoint`](./forceGraphChamber.ts.mdmd.md#symbol-chamberdoorwaypoint) (type-only)
- [`forceGraphChamber.MAX_CHAMBER_APERTURES`](./forceGraphChamber.ts.mdmd.md#symbol-max_chamber_apertures)
- [`forceGraphChamber.MAX_CHAMBER_SHADOWS`](./forceGraphChamber.ts.mdmd.md#symbol-max_chamber_shadows)
- [`forceGraphChamber.chamberPaletteTokens`](./forceGraphChamber.ts.mdmd.md#symbol-chamberpalettetokens-function)
- [`forceGraphChamber.clusterDoorwayLoci`](./forceGraphChamber.ts.mdmd.md#symbol-clusterdoorwayloci)
- [`forceGraphChamber.computeChamberApertures`](./forceGraphChamber.ts.mdmd.md#symbol-computechamberapertures)
- [`forceGraphChamber.computeChamberBounds`](./forceGraphChamber.ts.mdmd.md#symbol-computechamberbounds)
- [`forceGraphChamber.computeContactShadows`](./forceGraphChamber.ts.mdmd.md#symbol-computecontactshadows)
- [`forceGraphChamber.createSpatialChamber`](./forceGraphChamber.ts.mdmd.md#symbol-createspatialchamber)
- [`forceGraphChamber.normalizeChamberStyle`](./forceGraphChamber.ts.mdmd.md#symbol-normalizechamberstyle)
- `three` - `BackSide`, `FrontSide`, `InstancedMesh`, `Mesh`, `PerspectiveCamera`, `Raycaster`, `Scene`, `ShaderMaterial`, `Vector2`, `Vector3`
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
