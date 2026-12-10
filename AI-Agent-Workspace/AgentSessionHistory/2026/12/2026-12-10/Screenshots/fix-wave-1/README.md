# Fix Wave 1 Root Visual Verification (`day/2026-12-10`)

_Historical verification screenshots from `day/2026-12-10` (2026-12-10, at merge commit `297cc15f5`, captured on `1280×720` viewport against `dist/explorer` and `dist/explorer/samples/estate`)._

## Screenshots Inspected by Eye

1. [`01-estate-world-payments-tooltip.jpg`](01-estate-world-payments-tooltip.jpg) — Estate World Map with `payments` pinned (long `net.tcp://...` and `{http://...}IPaymentService` URIs wrap cleanly inside `.world-evidence`, `scrollWidth === clientWidth`) and hovering the `Built on` icon displaying the viewport-clamped `Built on (U)` tooltip while `?s=` encodes the pinned piece and `Built on` state.
2. [`02-estate-world-help-clamped.jpg`](02-estate-world-help-clamped.jpg) — World Map `?` Help popover clamped cleanly inside the `1280×720` viewport (`top: 110`, `bottom: 664`) and scrolling internally (`scrollTop: 0 → 260`) on mouse wheel without zooming the board.
3. [`03-estate-door-to-2d-flow.jpg`](03-estate-door-to-2d-flow.jpg) — Clicking `Post` inside `portal`'s World Map panel lands in 2D Flow with `1 pin` (`PaymentsController.cs`, no stale second pin) and preserves the `POST` / `GET` doorway badges cleanly after arrival settles into Connections look.
4. [`04-multipin-flow-framing.jpg`](04-multipin-flow-framing.jpg) — Multi-pin Flow link (`6 pins`: `worldMap/controller.ts`, `compressed-url-state.ts`, `localView/connections.ts`, `wire-answers.ts`, `camera-intent.ts`, `forceGraphView.ts`) frames all six pinned cards simultaneously in view on arrival instead of clipping onto a single subject card.
5. [`05-test-badge-compact-unsup-footer.jpg`](05-test-badge-compact-unsup-footer.jpg) — `tsconfig.base.json` displays the disambiguated `TEST tests/tsconfig.json` badge beside sibling `tsconfig.json`, `.gitattributes` renders as a compact `94 px` unsupported card without an empty `Internals` row, and unchecking `Show Docs` adds `· 1,896 of 1,967 files shown` to the 2D sidebar status footer.
6. [`06-3d-label-orbit-after.jpg`](06-3d-label-orbit-after.jpg) — Dragging across the `forceGraphView.ts` 3D text label smoothly orbits the 3D scene (`forceGraphView.ts` shifts from `(853, 321)` to `(692, 245)`) while preserving `2 pins` and triggering zero click/pin toggles or sphere grabs.
