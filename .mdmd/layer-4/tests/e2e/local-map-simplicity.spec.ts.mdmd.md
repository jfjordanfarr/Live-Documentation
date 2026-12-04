# `tests/e2e/local-map-simplicity.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/local-map-simplicity.spec.ts`
- Generated At: 2026-12-04T05:33:54.294Z

## Authored
### Purpose

Verifies that the inspected membrane-simplicity improvement survives real browser interaction and that the continuing browser competition matches its headless command.

### Notes

The generator case changes the live simplicity slider, requires fewer steps and a better complete score under the chosen weight, and preserves every rendered file, symbol and reference. The higher setting pays for the remaining engine-top alignment when compactness wins at the lower setting. Estate, generator and warehouse cases compare final scores, alignment trials, membrane coordinates and card geometry exactly with headless refinement; each must try an alignment, and the estate and generator must adopt one, so that an adopted picture is compared on each bundle. The warehouse adopted until [2026-10-20](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#the-layout-lab-caught-the-label-buttons), when the symbol rows' controls made its first placement start at the one step its search used to reach; it stays as the case whose tried alignment is rejected, covering the warehouse’s duplicate symbols and asset endpoints. These regressions follow the visual comparisons; they do not substitute a numerical score for the owner’s visual judgment.

Created for the owner’s October 13, 2026 request to tune aesthetic preferences within the existing competition: [the originating discussion](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-2--recovered-owner-scope-reply).

The [November 4–5 reading pass](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-04/2026-11-04.1.record.md#turn-8) changed the estate card dimensions. All seven default five-file alignment trials now cost more, the closest by 94; rejecting them is correct. The original case retains its full browser/headless agreement checks. An additional case uses the same five files with row levelness 0.25, the setting already used by the generator comparison: two adopted alignments remove two outline steps and improve cost by 23.75 and 44.75. It retains mandatory adoption and exact final geometry agreement without changing the judge or thresholds.

The animation case reads, since 2026-10-22, whichever membranes stand differently once the new weight has settled, and requires each to have passed through intermediate poses; until then it watched the engine's band alone, and the dependency the generator gained that day (`relatedDocs.ts`, for the `Cited By` sections) left that band a rectangle under both weights, so the band it watched had nothing to animate ([Turn 2 of the October 22 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-22/2026-10-22.1.record.md#turn-2)).

The generator case's middle weight asserts, since 2026-11-12, only what holds of any picture: the alignment trials run, no fact is lost, no step is added, and the picture shown is no worse than the old one priced under the new weight. That day the generator came to import `tooling/gitIgnored.ts`; the picture gained that card and stood at three steps where it had six, and at 50 its three trials each cost more than the step they would remove, so nothing was adopted, which is the competition working. The removal of a step is asserted at 100, where this picture makes it (three steps to two), beside the engine band's joined top. Measured on both builds the same hour: the day before's picture, 26 cards, six steps to five at 50; that day's, 27 cards, three steps at 0 and at 50, two at 100 ([the November 12 record's Turn 5 notes](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/2026-11-12.1.record.md#turn-5)).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`local-storage.getDefaultTuning`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-getdefaulttuning)
- [`capture.captureFromPage`](../../scripts/layout-lab/capture.ts.mdmd.md#symbol-capturefrompage)
- [`evaluate.baselineConfig`](../../scripts/layout-lab/evaluate.ts.mdmd.md#symbol-baselineconfig)
- [`evaluate.driftOf`](../../scripts/layout-lab/evaluate.ts.mdmd.md#symbol-driftof)
- [`evaluate.layOut`](../../scripts/layout-lab/evaluate.ts.mdmd.md#symbol-layout-function)
- [`refine`](../../scripts/layout-lab/refine.ts.mdmd.md#symbol-refine)
- [`scopes.ScopeRun`](../../scripts/layout-lab/scopes.ts.mdmd.md#symbol-scoperun) (type-only)
- [`scopes.loadBundleGraph`](../../scripts/layout-lab/scopes.ts.mdmd.md#symbol-loadbundlegraph)
- [`scopes.DECK_SCOPES`](./scopes.ts.mdmd.md#symbol-deck_scopes)
- [`still-picture.AT_READING_SIZE`](./still-picture.ts.mdmd.md#symbol-at_reading_size)
- [`still-picture.EVERY_CARD`](./still-picture.ts.mdmd.md#symbol-every_card)
- [`still-picture.localMapSettled`](./still-picture.ts.mdmd.md#symbol-localmapsettled)
- [`still-picture.localRetainUrl`](./still-picture.ts.mdmd.md#symbol-localretainurl)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/live-documentation-explorer.mdmd.md`](../../../layer-3/live-documentation-explorer.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
