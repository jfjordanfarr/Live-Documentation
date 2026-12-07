# `packages/explorer/src/client/views/localView/branch-placement.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/branch-placement.test.ts`
- File Bytes: 35422
- Generated At: 2026-12-07T05:04:54.038Z

## Authored
### Purpose

Holds the placement to its constraints and its objective: columns in order at their gaps, boxes around their members and apart in their rows, wires aligned where they can be, the heavier bundle winning, boxes tight, never worse than the stacked start, and the same answer every run.

### Notes

Every test checks the placement is well formed by the same predicate, so a change that broke a constraint would fail every test that touches it.
- Two cases of 2026-10-07 for the shape weights: under the evenness weight a stepped outline comes level by stretching, no card moving and the wire cost unchanged; under a levelness weight above the wire's the k-th cards come level and the wire pays, and below it they do not; the root and a one-column membrane are never priced.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`branch-placement.BoundaryAlignment`](./branch-placement.ts.mdmd.md#symbol-boundaryalignment) (type-only)
- [`branch-placement.PlacementBand`](./branch-placement.ts.mdmd.md#symbol-placementband) (type-only)
- [`branch-placement.PlacementInput`](./branch-placement.ts.mdmd.md#symbol-placementinput) (type-only)
- [`branch-placement.PlacementLane`](./branch-placement.ts.mdmd.md#symbol-placementlane) (type-only)
- [`branch-placement.PlacementWire`](./branch-placement.ts.mdmd.md#symbol-placementwire) (type-only)
- [`branch-placement.Segment`](./branch-placement.ts.mdmd.md#symbol-segment) (type-only)
- [`branch-placement.StackEntry`](./branch-placement.ts.mdmd.md#symbol-stackentry) (type-only)
- [`branch-placement.placeBranches`](./branch-placement.ts.mdmd.md#symbol-placebranches)
- [`branch-placement.placementCost`](./branch-placement.ts.mdmd.md#symbol-placementcost)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
