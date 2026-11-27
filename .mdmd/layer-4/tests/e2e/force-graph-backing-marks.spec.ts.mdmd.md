# `tests/e2e/force-graph-backing-marks.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/force-graph-backing-marks.spec.ts`
- Generated At: 2026-11-27T18:59:55.786Z

## Authored
### Purpose
Holds the 3D Local Map's backing marks in the browser, read from the buffers the page submits and held to an expectation computed in the case from the bundle by the 2D cards' own maps, with the rule written out again rather than imported. With `palette.ts`, both test-backed and documented, as the subject at one hop: under Edge and ring and under Rings, switched in Tuning as a person does, the subject, a test-backed sphere and a documented sphere each wear the marks the rule gives, a sphere too small on screen wears none, and the key names the marks in the shapes drawn. With Show Tests off, and with all three switches off, a press on the marked subject and on marked neighbours brings no file of a switched-off kind on screen, and a press on a ring does not take its sphere. At a past moment of the history sample no sphere wears a mark, while today some do. With Group Wrappers Off no ring of backing is drawn under either choice and the documented subject keeps its rim.

### Notes
- Written 2026-11-27 with the trial it holds ([Turn 8 of the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-8); [the pictures](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Screenshots/backing-marks-3d/README.md)). The owner's condition for the trial was that "clicking on nodes which have this 'x-backed' treatment doesn't cause those unselected node types to appear on the screen"; the second case is that condition.
- Every case first asserts that what it needs is on screen (a sphere of each kind large enough to carry its marks, two presses made, a backed file in the history sample today), so a picture that loses them fails rather than passing on nothing.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`graph-helpers.buildDocCoverageMap`](../../packages/explorer/src/client/graph-helpers.ts.mdmd.md#symbol-builddoccoveragemap)
- [`graph-helpers.buildTestCoverageMap`](../../packages/explorer/src/client/graph-helpers.ts.mdmd.md#symbol-buildtestcoveragemap)
- [`graph-helpers.resolveLinkEndpoint`](../../packages/explorer/src/client/graph-helpers.ts.mdmd.md#symbol-resolvelinkendpoint)
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`types.BackingMarks`](../../packages/explorer/src/client/types.ts.mdmd.md#symbol-backingmarks) (type-only)
- [`types.GroupWrappers`](../../packages/explorer/src/client/types.ts.mdmd.md#symbol-groupwrappers) (type-only)
- [`forceGraphBackingMarks.BACKING_LEAST_RADIUS`](../../packages/explorer/src/client/views/forceGraphBackingMarks.ts.mdmd.md#symbol-backing_least_radius)
- [`graph.explorerGraphOf`](../../packages/explorer/src/shared/graph.ts.mdmd.md#symbol-explorergraphof)
- [`StaticExplorerData`](../../packages/explorer/src/shared/staticExplorerData.ts.mdmd.md#symbol-staticexplorerdata) (type-only)
- [`force-graph-observation.cameToRest`](./force-graph-observation.ts.mdmd.md#symbol-cametorest)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.rayAt`](./force-graph-observation.ts.mdmd.md#symbol-rayat)
- [`force-graph-observation.renderedBacking`](./force-graph-observation.ts.mdmd.md#symbol-renderedbacking)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
<!-- LIVE-DOC:END Dependencies -->
