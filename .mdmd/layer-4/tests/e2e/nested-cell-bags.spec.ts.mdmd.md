# `tests/e2e/nested-cell-bags.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/nested-cell-bags.spec.ts`
- File Bytes: 5510
- Generated At: 2026-12-07T05:04:57.396Z

## Authored
### Purpose
Playwright WebGL regression verifying that a veiled 3D directory shell renders bounded nested directory cell bags inside its outer skin (drawing zero file dots and preserving the translucent-container / veiled-leaf invariant) instead of a single featureless blank sphere.

### Notes
Added on 2026-12-05 alongside the nested cell-bag change in [`forceGraphShells.ts`](../../packages/explorer/src/client/views/forceGraphShells.ts.mdmd.md), after the owner noted that seeing a hard empty sphere inside the largest veiled shell felt jarring and chose rendering subdirectories as nested cell bags down to a visible-size floor. Runs against the `samples/history-veil` bundle (`directory:big` veiled by `pictureVeils` beside `directory:wide`). Before/after screenshots across `dnn-platform`, `websitepanel-trunk`, and this repository live in [the nested cell bags evidence](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-05/Screenshots/nested-cell-bags/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`forceGraphShells.DRAWN_FILES`](../../packages/explorer/src/client/views/forceGraphShells.ts.mdmd.md#symbol-drawn_files)
- [`forceGraphShells.FAIR_MAX_BODY_BALLOONS`](../../packages/explorer/src/client/views/forceGraphShells.ts.mdmd.md#symbol-fair_max_body_balloons)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
<!-- LIVE-DOC:END Dependencies -->
