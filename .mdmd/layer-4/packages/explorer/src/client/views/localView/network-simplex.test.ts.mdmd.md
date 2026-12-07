# `packages/explorer/src/client/views/localView/network-simplex.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/network-simplex.test.ts`
- File Bytes: 6616
- Generated At: 2026-12-07T05:04:54.751Z

## Authored
### Purpose

Holds the network simplex solver to the optimum: enumeration on small instances, the shapes the placement builds, and determinism.

### Notes

The bookkeeping regression added on 2026-11-08 combines disconnected components, an isolated node, parallel constraints, zero weights and negative separations. Enumeration still supplies the optimum independently; subsequent calls with zero and changed weights verify that invocation-local scratch cannot carry one solve's balances into another. The existing oracle cases and thresholds remain intact.

The enumeration is over integer positions in a small range, so every instance's true optimum is known; a solver that stopped early or pivoted wrongly would differ from it on some seed.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`network-simplex.Constraint`](./network-simplex.ts.mdmd.md#symbol-constraint) (type-only)
- [`network-simplex.rankByNetworkSimplex`](./network-simplex.ts.mdmd.md#symbol-rankbynetworksimplex)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
