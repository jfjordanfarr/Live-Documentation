# `tests/e2e/display-filters.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/display-filters.spec.ts`
- File Bytes: 17638
- Generated At: 2026-12-08T22:32:19.216Z

## Authored
### Purpose
End-to-end Playwright regression suite verifying Display filters across both the 2D and 3D Local Map: `Show Unsupported Files` visibility and filtering in 3D, `Show Code` toggling and persistence in 2D and 3D, honest closed-folder counts when working code is hidden, 3D docs-only mode when all file types are unchecked alongside `Show Related Docs` / `Show Citing Docs`, and clean all-filters-off empty states without console errors.

### Notes
Added on 2026-12-05 after the owner noted that `Show Unsupported Files` could not be unchecked in 3D and asked for `Show Code` so readers can isolate tests or inspect pure project documentation in 3D. Covers GPU-rendered 3D sphere membership, 3D/2D legend updates, pinned-file retention, URL (`?s=`) round-trips, and `localStorage` persistence.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`graph-helpers.isDocumentArchetypeLike`](../../packages/explorer/src/client/graph-helpers.ts.mdmd.md#symbol-isdocumentarchetypelike)
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`compressed-url-state.decompressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-decompresssnapshot)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`force-graph-observation.cameToRest`](./force-graph-observation.ts.mdmd.md#symbol-cametorest)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.renderedLinks`](./force-graph-observation.ts.mdmd.md#symbol-renderedlinks)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
<!-- LIVE-DOC:END Dependencies -->
