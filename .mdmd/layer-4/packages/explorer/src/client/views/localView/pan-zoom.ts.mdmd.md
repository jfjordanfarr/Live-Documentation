# `packages/explorer/src/client/views/localView/pan-zoom.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/pan-zoom.ts`
- File Bytes: 10412
- Generated At: 2026-12-08T20:42:24.400Z

## Authored
### Purpose

Pure functions for pan/zoom/inertia behavior in the Local Map. Handles mouse drag, wheel zoom, zoom-at-point calculations, and smooth animated transitions with easing curves.

### Notes

Wheel, button and animated zoom share a 0.05–3 camera range. Zoom never requests a perspective change; this preserves the zoom-out the [owner wanted during exploration](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-12/2026-10-12.1.record.md#turn-3).

- Extracted from controller.ts during Dev Day 50 (12/19) as part of Phase 4 tech-debt reduction. All functions take runtime state as input and callback for state updates, enabling testability without DOM dependencies.
- `animateMapTransform` keeps its target on the runtime (`mapAnimationTarget`) and reads it each frame, so that the controller can shift the camera while an animation runs, when the toolbar above the map grows, without the animation overwriting the shift ([Turn 10 of 2026-10-01](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-01/2026-10-01.1.record.md#turn-10)).
- `applyMapTransform`, which nothing called (the controller applies the transform itself), was deleted on 2026-10-08 in [the dead code sweep](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-08/Probes/dead-code-sweep.md).

Since 2026-11-06 (the breakpoint pass, [Turns 17 to 19](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-17--november-6)) `startDrag` clears the animation's destination with its frame: left standing after a drag took the camera, it said that the camera was still on its way, which held the layout's search, sent the next wheel zoom from that destination, and would have kept the camera's motion (`data-camera`) from ending.

Since the far bands' second milestone (2026-11-06) the farthest zoom is the runtime's `zoomFloor`, which the controller derives from the map (`zoom-limits.ts`): the ladder's last step, or four fifths of the scale that frames the whole map where that is farther. The fixed 0.05 is gone; until the map is measured only a guard keeps the scale positive. The closest zoom stays at three.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Pan-zoom controller functions for Local Map.

These are pure functions that operate on the runtime object,
allowing the LocalViewController to delegate pan/zoom behavior
while keeping the logic testable and independently improvable.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `clamp` {#symbol-clamp}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L25)

##### `clamp` — Summary
Clamps a value to a range.

#### `easeOutCubic` {#symbol-easeoutcubic}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L32)

##### `easeOutCubic` — Summary
Easing function for smooth animations.

#### `zoomByFactor` {#symbol-zoombyfactor}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L40)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime)

##### `zoomByFactor` — Summary
Zooms by a factor around the center of the viewport.

#### `zoomAtPoint` {#symbol-zoomatpoint}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L60)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime)

##### `zoomAtPoint` — Summary
Zooms at a specific point in viewport coordinates.

#### `DEFAULT_ANIMATION_DURATION_MS` {#symbol-default_animation_duration_ms}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L80)

##### `DEFAULT_ANIMATION_DURATION_MS` — Summary
Default duration for programmatic camera animations (fit, focus, settle).

#### `WHEEL_ZOOM_DURATION_MS` {#symbol-wheel_zoom_duration_ms}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L83)

##### `WHEEL_ZOOM_DURATION_MS` — Summary
Crisp duration for wheel zoom notches so single ticks feel snappy and rapid scrolling tracks cleanly.

#### `interpolateMapTransform` {#symbol-interpolatemaptransform}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L92)
- Returns: [`MapTransform`](./types.ts.mdmd.md#symbol-maptransform)
- Parameters: `from`: [`MapTransform`](./types.ts.mdmd.md#symbol-maptransform); `to`: [`MapTransform`](./types.ts.mdmd.md#symbol-maptransform)

##### `interpolateMapTransform` — Summary
Interpolates between two map transforms at normalized easing fraction `eased` in [0, 1].
Scale progresses logarithmically (`from.k * (to.k / from.k)^eased`) so zoom velocity feels
uniform across scale changes, while translation advances by `tScale = (k - from.k) / (to.k - from.k)`
so the zoom focal point stays locked with 0.00 px drift and every world point travels in a
straight screen-space line without curved swooping.

#### `animateMapTransform` {#symbol-animatemaptransform}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L112)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime); `target`: [`MapTransform`](./types.ts.mdmd.md#symbol-maptransform)

##### `animateMapTransform` — Summary
Animates the map transform to a target value.

#### `startInertia` {#symbol-startinertia}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L166)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime)

##### `startInertia` — Summary
Starts inertia-based panning after a drag release.

#### `cancelInertia` {#symbol-cancelinertia}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L200)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime)

##### `cancelInertia` — Summary
Cancels any ongoing inertia animation.

#### `handleDragMove` {#symbol-handledragmove}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L210)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime)

##### `handleDragMove` — Summary
Handles mouse move during drag.

#### `handleDragEnd` {#symbol-handledragend}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L243)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime)

##### `handleDragEnd` — Summary
Handles mouse up after drag, potentially starting inertia.

#### `handleWheel` {#symbol-handlewheel}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L271)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime); `event`: `WheelEvent`

##### `handleWheel` — Summary
Handles wheel events for pan and zoom.

#### `startDrag` {#symbol-startdrag}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/pan-zoom.ts#L311)
- Parameters: `runtime`: [`LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime)

##### `startDrag` — Summary
Starts a drag operation.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`runtime.LocalViewRuntime`](./runtime.ts.mdmd.md#symbol-localviewruntime) (type-only)
- [`types.MapTransform`](./types.ts.mdmd.md#symbol-maptransform) (type-only)
- [`zoom-limits.CLOSEST_SCALE`](./zoom-limits.ts.mdmd.md#symbol-closest_scale)
- [`zoom-limits.UNMEASURED_FLOOR`](./zoom-limits.ts.mdmd.md#symbol-unmeasured_floor)
<!-- LIVE-DOC:END Dependencies -->
