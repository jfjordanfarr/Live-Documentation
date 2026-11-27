# `packages/explorer/src/client/views/forceGraphBackingMarks.test.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `packages/explorer/src/client/views/forceGraphBackingMarks.test.ts`
- Generated At: 2026-11-27T19:37:57.753Z

## Authored
### Purpose
Holds the rules of `forceGraphBackingMarks.ts` over a small hand-made graph whose maps are built by the 2D cards' own functions: that a test file is never test-backed and a document never documented; that the marks a drawn file wears are the same in all eight positions of the sidebar's three switches (Show Tests, Show Related Docs, Show Citing Docs); the marks under Edge and ring and under Rings; none at a moment of the history; no ring of backing with Group Wrappers Off; the history's rim winning the edge and leaving the ring; a mark's line and strength on screen by the sphere's size, with the rim kept to at most 31% of the disc wherever it stands at full strength; and what the key names.

### Notes
- Written 2026-11-27 with the trial it holds ([Turn 8 of the day's record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-8)). What the browser draws from these rules is held by `tests/e2e/force-graph-backing-marks.spec.ts`; how the batches upload them by `forceGraphBatches.test.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`graph-helpers.buildDocCoverageMap`](../graph-helpers.ts.mdmd.md#symbol-builddoccoveragemap)
- [`graph-helpers.buildTestCoverageMap`](../graph-helpers.ts.mdmd.md#symbol-buildtestcoveragemap)
- [`graph-helpers.resolveLinkEndpoint`](../graph-helpers.ts.mdmd.md#symbol-resolvelinkendpoint)
- [`types.BACKING_MARKS`](../types.ts.mdmd.md#symbol-backing_marks)
- [`types.BackingMarks`](../types.ts.mdmd.md#symbol-backingmarks) (type-only)
- [`forceGraphBackingMarks.BACKING_FULL_RADIUS`](./forceGraphBackingMarks.ts.mdmd.md#symbol-backing_full_radius)
- [`forceGraphBackingMarks.BACKING_GLOW_LINES`](./forceGraphBackingMarks.ts.mdmd.md#symbol-backing_glow_lines)
- [`forceGraphBackingMarks.BACKING_LEAST_RADIUS`](./forceGraphBackingMarks.ts.mdmd.md#symbol-backing_least_radius)
- [`forceGraphBackingMarks.BackingScene`](./forceGraphBackingMarks.ts.mdmd.md#symbol-backingscene) (type-only)
- [`forceGraphBackingMarks.NO_BACKING`](./forceGraphBackingMarks.ts.mdmd.md#symbol-no_backing)
- [`forceGraphBackingMarks.backingFacts`](./forceGraphBackingMarks.ts.mdmd.md#symbol-backingfacts)
- [`forceGraphBackingMarks.backingGap`](./forceGraphBackingMarks.ts.mdmd.md#symbol-backinggap)
- [`forceGraphBackingMarks.backingLine`](./forceGraphBackingMarks.ts.mdmd.md#symbol-backingline)
- [`forceGraphBackingMarks.backingRingCode`](./forceGraphBackingMarks.ts.mdmd.md#symbol-backingringcode)
- [`forceGraphBackingMarks.backingStrength`](./forceGraphBackingMarks.ts.mdmd.md#symbol-backingstrength)
- [`forceGraphBackingMarks.legendBacking`](./forceGraphBackingMarks.ts.mdmd.md#symbol-legendbacking)
- [`forceGraphBackingMarks.sphereBacking`](./forceGraphBackingMarks.ts.mdmd.md#symbol-spherebacking-function)
- [`staticExplorerData.RelatedDocLink`](../../shared/staticExplorerData.ts.mdmd.md#symbol-relateddoclink) (type-only)
- [`types.ExplorerGraphPayload`](../../shared/types.ts.mdmd.md#symbol-explorergraphpayload) (type-only)
- [`types.ExplorerNodePayload`](../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
- `vitest` - `describe`, `expect`, `it`
<!-- LIVE-DOC:END Dependencies -->
