# `tests/integration/programs/c/modular/src/metrics.c`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `tests/integration/programs/c/modular/src/metrics.c`
- File Bytes: 556
- Generated At: 2026-12-07T05:04:58.650Z

## Authored
### Purpose
Provides the averaging and clamping routines for the C modular benchmark so analyzer coverage spans shared headers.

### Notes
Function signatures mirror `metrics.h`; keep them aligned to avoid breaking downstream includes.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `compute_average` {#symbol-compute_average}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/c/modular/src/metrics.c#L6)

##### `compute_average` — Summary
Implementation for compute_average declared in metrics.h.

#### `clamp` {#symbol-clamp}
- Type: function
- Source: [source](../../../../../../../../tests/integration/programs/c/modular/src/metrics.c#L22)

##### `clamp` — Summary
Implementation for clamp declared in metrics.h.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`metrics.clamp`](./metrics.h.mdmd.md#symbol-clamp)
- [`metrics.compute_average`](./metrics.h.mdmd.md#symbol-compute_average)
<!-- LIVE-DOC:END Dependencies -->
