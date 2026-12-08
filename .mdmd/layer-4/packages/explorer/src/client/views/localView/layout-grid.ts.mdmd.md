# `packages/explorer/src/client/views/localView/layout-grid.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/layout-grid.ts`
- File Bytes: 1868
- Generated At: 2026-12-08T20:42:24.330Z

## Authored
### Purpose
The browser's layout grid (1/64 px) and the snap that puts a length read from the drawn, camera-transformed page back on it, so that a measurement of the 2D Local Map is a function of the layout alone. The renderer's pins and rows (`branch-renderer.ts`) and the card reading's rooms (`card-reading.ts`) both read through it.

### Notes
- Made on November 30, 2026 ([the day's first turn](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). The snap had lived in `branch-renderer.ts` since November 6 for the pins and rows; the card reading wrote its rooms unsnapped, and a row's line height of 12.640625 px was written 12.640 or 12.641 by where the camera stood, so the same build drew pictures differing by a hundredth of a pixel from run to run. Over 30 settled pictures every raw reading stood within 0.19 of a unit (3 thousandths of a pixel) of the grid: the snap removes noise and moves no true value ([the probe](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/first-draw-pricing/README.md)).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The layout's grid: where every box the browser lays out stands, and how a length read from the drawn page is put back
on it. Pure-function module: no DOM. The renderer's pins and rows (`branch-renderer.ts`) and the card reading's rooms
(`card-reading.ts`) read the page through the camera's transform and snap what they read here, so that a measurement
is a function of the layout alone and not of the camera, of earlier measurements or of the moment (2026-11-30).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `LAYOUT_UNIT` {#symbol-layout_unit}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/layout-grid.ts#L14)

##### `LAYOUT_UNIT` — Summary
Chromium's and WebKit's layout unit, 1/64 px. Gecko's is 1/60 px: there the snap moves a value by under 1/128 px and
never across a pin's rounding, since no sixtieth lies within that of a half but the half itself, which both grids hold.

#### `onLayoutGrid` {#symbol-onlayoutgrid}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/layout-grid.ts#L27)

##### `onLayoutGrid` — Summary
A length in the map's own units read from the drawn page, put back on the layout's grid, where every box the layout
gives stands. The page is always transformed, at reading scale too (the camera's own scale and translation), and a
transformed page's boxes are computed in single precision, so a reading carries noise that grows with its distance
down the picture: far down a tall one it reached a few thousandths of a pixel (an Internals dot laid out at 4292.5
read back at 4292.4984 one press out, against 4292.5 at reading scale, the root's review of the far bands,
2026-11-06), enough to tip a half-pixel pin's rounding. The snap takes away noise under half a unit, and so is what
makes readings at different scales agree. On 2026-11-30 the card reading's rooms were found written with that noise
still in them, a row's line height 12.640625 written as 12.640 or 12.641 by where the camera stood, and are snapped
here too.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
