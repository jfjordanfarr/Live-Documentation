# `packages/explorer/src/client/views/localView/mirror-turn.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/localView/mirror-turn.ts`
- File Bytes: 6348
- Generated At: 2026-12-08T20:42:24.363Z

## Authored
### Purpose
Holds the arithmetic of the motion between a 2D picture as laid out and mirrored: where the upright axis stands and what each of the two pictures asks of the camera, the angle the picture's plane has turned through at each moment of the turn and of the slide, how far away the viewer stands, and how strongly everything but the held card is drawn as the plane stands edge-on.

### Notes
- Written 2026-11-22 for the owner's idea of the change: "rotating the right side into the forward z-direction away from the viewer and rotating the left side into the reverse z-direction toward the viewer (before continuing that rotation to the other side)". Pure functions; `mirror-motion.ts` is the page's half and the stylesheet draws from the one angle.
- `mirrorAxis` replaced a measurement: the first mirror pressed the button, measured where the held card had gone and moved the camera by the difference. The closed form says the camera of both pictures before anything moves, which a motion needs, and serves the cut as well.
- The angle runs 0 to 180 to mirror and 180 to 360 to come back, never back down, so that the right side goes away from the viewer in both directions, as the owner described it.
- `turnStrength` was added after the first strip of frames: without it the card swinging nearest the viewer covered the subject whole at the edge-on instant ([the strips' record](../../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-22/Screenshots/mirror/README.md)).
- `turnKeyframes` gives the whole motion as 21 moments for the browser to run as animations, in place of an angle asked for at each frame; between two of them the browser moves in a straight line, at most a third of a degree off the eased angle and every part of the picture off by the same.
- Kept apart from `reading-direction.ts`, which another builder was extending the same day.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The motion between a 2D picture as laid out and the same picture mirrored (Tuning's Mirror Turn, a trial of
2026-11-22): where the upright axis stands, what each of the two pictures asks of the camera, and the angle the
picture's plane has turned through at each moment.

A mirror image is what a flat drawing looks like from behind, so the honest picture of the change is the drawing's
plane turned half way round about an upright axis: the owner's idea, "rotating the right side into the forward
z-direction away from the viewer and rotating the left side into the reverse z-direction toward the viewer (before
continuing that rotation to the other side)". The stylesheet draws it from one angle on the map's layer; nothing is
copied and no wire is rewritten while it runs. Pure functions: no DOM.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `MIRROR_TURN_MS` {#symbol-mirror_turn_ms}
- Type: const
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L19)

##### `MIRROR_TURN_MS` — Summary
How long the turn takes, in milliseconds; the reduced-motion cut's fade is a third of it each way.

#### `MirrorAxis (interface)` {#symbol-mirroraxis-interface}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L22)

##### `MirrorAxis (interface)` — Summary
The upright axis a picture is mirrored about, and the camera of each of its two pictures.

#### `mirrorAxis (function)` {#symbol-mirroraxis-function}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L37)
- Returns: [`MirrorAxis`](#symbol-mirroraxis-interface)

##### `mirrorAxis (function)` — Summary
The axis through `holdAt`, a place on the page that must not move (the held card's middle, or the view's), read
from the picture as it stands: `rootEdge` is the page's x of the layout's own edge, which a mirrored picture is
reflected about, and `camera` the camera now. Reflecting about the edge moves the held place by twice its distance
across, which the mirrored picture's camera gives back.

#### `reflectedSpan` {#symbol-reflectedspan}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L45)

##### `reflectedSpan` — Summary
Horizontal bounds in unscaled container coordinates after reflecting `span` about `rootEdgeInLayer`.

#### `clampMirrorX` {#symbol-clampmirrorx}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L58)
- Parameters: `frame`: [`Frame`](./layout-measure.ts.mdmd.md#symbol-frame)

##### `clampMirrorX` — Summary
Clamps a mirrored/un-mirrored target camera `x` against the target picture's horizontal bounds inside the
unobstructed viewport `frame` (2026-11-25, using the same padding rule as `computePathFitTransform`):
- When the content fits horizontally inside `frame` (`width * k + 2 * pad <= frame.width`), centres it horizontally
  so Fit views and compact neighbourhoods stay cleanly balanced.
- When the content is wider than `frame`, clamps `rawX` into `[frame.width - pad - right * k, pad - left * k]` so
  un-mirroring from an endpoint glides the endpoint to the opposite margin with zero dead void while mirroring about
  a mid-path card leaves the held card dead stationary.

#### `turnAngle` {#symbol-turnangle}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L79)

##### `turnAngle` — Summary
How far the picture's plane has turned, in degrees, at `progress` of the motion: 0 as laid out, 180 mirrored, and on
to 360 on the way back, so that the right side always goes away from the viewer and the left comes toward them.

#### `turnDistance` {#symbol-turndistance}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L89)

##### `turnDistance` — Summary
How far away the viewer stands from the turning plane, in the page's pixels: far enough that the card swinging
nearest, `reach` from the axis, passes well in front of them, and never nearer than twice the view's width, so that a
small picture is not distorted.

#### `turnStrength` {#symbol-turnstrength}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L99)

##### `turnStrength` — Summary
How strongly everything but the held card is drawn at `angle` of the turn, from 1 at rest to a faint 0.12 edge-on:
as the plane stands edge-on every card is on one line, the ones swinging toward the viewer in front of the one that
holds still, so they and the wires are faded for that moment and the held card alone keeps its strength. Seen
2026-11-22 without it: the nearest card, grown by its nearness, covered the subject whole at the edge-on instant.

#### `TurnKeyframe` {#symbol-turnkeyframe}
- Type: interface
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L104)

##### `TurnKeyframe` — Summary
One moment of the motion as the browser is given it: how far through, the plane's angle, the others' strength, and the eased share of any horizontal camera glide.

#### `turnKeyframes` {#symbol-turnkeyframes}
- Type: function
- Source: [source](../../../../../../../../packages/explorer/src/client/views/localView/mirror-turn.ts#L111)
- Returns: [`TurnKeyframe`](#symbol-turnkeyframe)[]

##### `turnKeyframes` — Summary
The whole motion as keyframes, evenly spaced, the edge-on instant among them: the browser runs the turn from these
without script, moving in a straight line between each two, so the plane, every card turned back against it, any
horizontal camera glide and the fade stay together to the frame. Twenty steps follow the eased angle to within a third of a degree.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`layout-measure.Frame`](./layout-measure.ts.mdmd.md#symbol-frame) (type-only)
- [`layout-measure.clamp`](./layout-measure.ts.mdmd.md#symbol-clamp)
- [`layout-measure.framePadding`](./layout-measure.ts.mdmd.md#symbol-framepadding)
- [`perspectiveGeometry.transitionEase`](../perspectiveGeometry.ts.mdmd.md#symbol-transitionease)
<!-- LIVE-DOC:END Dependencies -->
