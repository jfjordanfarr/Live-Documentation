# `packages/explorer/src/client/views/wheel.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/wheel.ts`
- File Bytes: 372
- Generated At: 2026-12-09T01:05:33.120Z

## Authored
### Purpose
Normalizes mouse-wheel and trackpad deltas into CSS pixels for camera zoom.

### Notes
The normalization first accompanied the October 3, 2026 perspective-boundary experiment. The [October 12 walkthrough](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-12/2026-10-12.1.record.md#turn-3) retired the boundary while retaining device-independent wheel arithmetic. This module requests no view change.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Normalizes `WheelEvent` deltas across pixel, line, and page delta modes into
consistent CSS pixels for 2D and 3D camera zoom.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `wheelPixels` {#symbol-wheelpixels}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/wheel.ts#L7)

##### `wheelPixels` — Summary
Wheel units normalized to CSS pixels for consistent mouse and trackpad zoom.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
