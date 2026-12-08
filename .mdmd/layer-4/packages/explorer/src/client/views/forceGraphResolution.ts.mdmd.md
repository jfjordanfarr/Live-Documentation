# `packages/explorer/src/client/views/forceGraphResolution.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphResolution.ts`
- File Bytes: 4235
- Generated At: 2026-12-08T20:42:23.559Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The 3D map's drawing buffer drawn smaller while the picture moves and the drawing is slow, a trial of 2026-12-04 for
the owner's eye (Tuning → 3D Layout → Appearance → While Moving; Full Size, today's, is the default).

Where no graphics card draws WebGL, the browser draws it in software, and on a small picture most of a frame's cost is
its pixels: half the buffer each way gave 0.63 to 0.81 of the frame on two and four cores (the probe of 2026-12-03,
`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/3d-in-software/README.md`). So, by the drawing's own
milliseconds a frame and never by asking the machine what it is: once the drawing has stayed slower than
`SLOW_DRAWING_MS` for `SLOW_FOR_MS` while the picture moves, the buffer is drawn at the chosen share of the canvas each
way and shown at the canvas's size; once the picture has been still for `REST_MS`, it is drawn once more at full size,
so that a still picture is exactly today's. A graphics card draws a frame in a few milliseconds and never comes near the
threshold, so it keeps today's look whatever the choice.

Pure: the view feeds it each frame what it measured, and draws at the scale it answers.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `WhileMoving` {#symbol-whilemoving}
- Type: type (type-only)
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L19)

#### `MOVING_SCALE` {#symbol-moving_scale}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L22)

##### `MOVING_SCALE` — Summary
The share of the canvas each way that each choice draws while moving and slow.

#### `SLOW_DRAWING_MS` {#symbol-slow_drawing_ms}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L29)

##### `SLOW_DRAWING_MS` — Summary
The drawing's milliseconds a frame past which it is slow: 20 frames a second. A graphics card drew this repository's
start in under 20 ms (49 frames a second, measured 2026-11-17); software drew the estate's start in 54 ms on two cores
and 30 on twenty (2026-12-03 and 04).

#### `SLOW_FOR_MS` {#symbol-slow_for_ms}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L32)

##### `SLOW_FOR_MS` — Summary
How long the drawing must stay slow, while moving, before the buffer is drawn smaller: one hitch is not slowness.

#### `REST_MS` {#symbol-rest_ms}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L35)

##### `REST_MS` — Summary
How long the picture must be still before it is drawn once more at full size: a pause in a drag is not rest.

#### `DrawScaleState` {#symbol-drawscalestate}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L38)

##### `DrawScaleState` — Summary
What the rule remembers between frames.

#### `FULL_SIZE` {#symbol-full_size}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L48)
- Returns: [`DrawScaleState`](#symbol-drawscalestate)

##### `FULL_SIZE` — Summary
Full size, nothing measured yet.

#### `DrawScaleFrame` {#symbol-drawscaleframe}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L51)

##### `DrawScaleFrame` — Summary
What a frame tells the rule.

#### `nextDrawScale` {#symbol-nextdrawscale}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L63)
- Returns: [`DrawScaleState`](#symbol-drawscalestate)
- Parameters: `state`: [`DrawScaleState`](#symbol-drawscalestate); `frame`: [`DrawScaleFrame`](#symbol-drawscaleframe)

##### `nextDrawScale` — Summary
The state after a frame: smaller once slow for long enough while moving, full size again once still for long enough.

#### `drawScale` {#symbol-drawscale}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphResolution.ts#L77)
- Parameters: `state`: [`DrawScaleState`](#symbol-drawscalestate); `choice`: [`WhileMoving`](../types.ts.mdmd.md#symbol-whilemoving)

##### `drawScale` — Summary
The share of the canvas each way to draw at, in the state and choice given.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`types.WhileMoving`](../types.ts.mdmd.md#symbol-whilemoving) (type-only)
<!-- LIVE-DOC:END Dependencies -->
