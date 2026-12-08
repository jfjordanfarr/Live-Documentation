# `packages/explorer/src/client/views/localView/pan-zoom.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/localView/pan-zoom.test.ts`
- File Bytes: 10880
- Generated At: 2026-12-08T20:42:24.395Z

## Authored
### Purpose
Unit tests for the pan-zoom pure functions. Validates clamp behavior, easing curves, and zoom-at-point calculations including the invariant that the point under the cursor stays fixed during zoom.

### Notes
Created during Dev Day 50 (12/19) to provide coverage for the Phase 4 extraction. Tests mathematical properties rather than DOM behavior, ensuring the pure functions are independently verifiable.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Unit tests for pan-zoom pure functions.

Tests cover the mathematical computations for zoom, clamping, and easing
without requiring DOM or runtime dependencies.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`pan-zoom.WHEEL_ZOOM_DURATION_MS`](./pan-zoom.ts.mdmd.md#symbol-wheel_zoom_duration_ms)
- [`pan-zoom.clamp`](./pan-zoom.ts.mdmd.md#symbol-clamp)
- [`pan-zoom.easeOutCubic`](./pan-zoom.ts.mdmd.md#symbol-easeoutcubic)
- [`pan-zoom.interpolateMapTransform`](./pan-zoom.ts.mdmd.md#symbol-interpolatemaptransform)
- [`pan-zoom.zoomAtPoint`](./pan-zoom.ts.mdmd.md#symbol-zoomatpoint)
- [`runtime.LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime) (type-only)
- [`types.MapTransform`](./types.ts.mdmd.md#symbol-maptransform) (type-only)
- [`zoom-limits.UNMEASURED_FLOOR`](./zoom-limits.ts.mdmd.md#symbol-unmeasured_floor)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
