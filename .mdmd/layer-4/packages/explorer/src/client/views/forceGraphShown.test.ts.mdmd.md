# `packages/explorer/src/client/views/forceGraphShown.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/forceGraphShown.test.ts`
- File Bytes: 2387
- Generated At: 2026-12-07T05:04:53.811Z

## Authored
### Purpose
Verify the rule that a settling 3D picture is drawn again only for a move a person can see: a quarter of a pixel on the screen, measured against where the spheres were last drawn.

### Notes
Introduced with `forceGraphShown.ts` on 2026-12-04. The cases hold the threshold, that small moves add up against the drawn place rather than vanish tick by tick, that the measure is on the screen so the same move counts near the camera and not far from it, and that a new membership, a first picture and a newly placed sphere are always drawn. The browser half, that the page holds changes back and draws the picture at rest where it stands, is `tests/e2e/force-graph-rest-draws.spec.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`forceGraphShown.Place`](./forceGraphShown.ts.mdmd.md#symbol-place) (type-only)
- [`forceGraphShown.VISIBLE_SHIFT_PX`](./forceGraphShown.ts.mdmd.md#symbol-visible_shift_px)
- [`forceGraphShown.shownPlaces`](./forceGraphShown.ts.mdmd.md#symbol-shownplaces-function)
- [`forceGraphShown.visiblyMoved`](./forceGraphShown.ts.mdmd.md#symbol-visiblymoved)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
