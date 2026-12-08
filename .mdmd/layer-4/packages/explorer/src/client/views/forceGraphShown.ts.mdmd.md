# `packages/explorer/src/client/views/forceGraphShown.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/views/forceGraphShown.ts`
- File Bytes: 3339
- Generated At: 2026-12-08T20:42:23.654Z

## Authored
### Purpose
Decide whether a change of the 3D picture's places is one a person can see, so that the view draws a settling picture only when some sphere has moved a quarter of a pixel on the screen since it was last drawn, and once more at rest.

### Notes
Introduced on 2026-12-04, after the owner's picture with `tests` opened in Flow was measured drawing some twelve times a second through the last ten seconds of its settle, each draw of a change under half a pixel, on a machine where a draw costs most of a frame ([the measurement](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/3d-in-software/README.md#where-the-flow-settle-goes-settle-printedtxt-profile-printedtxt)). Moves are measured against the places last drawn, not the last tick's, so that small moves add up and none is lost; the view's final draw at rest is in `forceGraphView.ts` (`animateFocus`), and the page counts what it held back in `data-motion-undrawn`. The design system's rule is "The 3D picture is drawn again for a move a person can see, and once more at rest".

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Whether a change of the 3D picture's places is one a person can see (2026-12-04): the motion moves its spheres by less
and less as it comes to rest, and the last tens of seconds of a large picture's settle move nothing by a quarter of a
pixel, yet each frame drew the picture again. A still 3D picture is already held to no draws
(`tests/e2e/force-graph-rest-draws.spec.ts`); this holds a picture still to the eye to none either. A change is drawn
once some sphere stands `VISIBLE_SHIFT_PX` or more from where it was last drawn, measured on the screen with the
camera in force, so that small moves add up and none is lost; and once more when the motion comes to rest, so that the
picture at rest is exactly where the motion left it.

Measured before (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/Probes/3d-in-software/README.md`): the
owner's picture with `tests` opened in Flow, 1,307 spheres, moved under half a pixel in every half second from 53.6 s
and was said at rest at 63.4 s, drawing some twelve times a second between.

Pure: the view hands it the places and a projection to the screen.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `VISIBLE_SHIFT_PX` {#symbol-visible_shift_px}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShown.ts#L18)

##### `VISIBLE_SHIFT_PX` — Summary
The least move on the screen, in CSS pixels, that a person can see: a quarter of a pixel.

#### `ShownPlaces (interface)` {#symbol-shownplaces-interface}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShown.ts#L21)

##### `ShownPlaces (interface)` — Summary
Where the spheres stood when the picture was last drawn for a change of place.

#### `Place` {#symbol-place}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShown.ts#L29)

##### `Place` — Summary
A sphere's place, as the simulation holds it.

#### `ToScreen` {#symbol-toscreen}
- Type: type
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShown.ts#L36)

##### `ToScreen` — Summary
A projection of a place in the picture to the screen, in CSS pixels.

#### `shownPlaces (function)` {#symbol-shownplaces-function}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShown.ts#L39)
- Returns: [`ShownPlaces`](#symbol-shownplaces-interface)

##### `shownPlaces (function)` — Summary
The places of the spheres now, to compare later changes against.

#### `visiblyMoved` {#symbol-visiblymoved}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/views/forceGraphShown.ts#L49)
- Parameters: `shown`: [`ShownPlaces`](#symbol-shownplaces-interface); `toScreen`: [`ToScreen`](#symbol-toscreen)

##### `visiblyMoved` — Summary
Whether any sphere now stands `least` pixels or more on the screen from where it was shown, or the spheres are not the
ones shown. Spheres that did not move are not projected, so a picture of which a few still drift costs little.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
