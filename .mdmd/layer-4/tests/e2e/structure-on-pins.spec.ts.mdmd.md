# `tests/e2e/structure-on-pins.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/structure-on-pins.spec.ts`
- File Bytes: 18262
- Generated At: 2026-12-07T05:04:57.767Z

## Authored
### Purpose
Browser regressions for the shared Structure (2×2 rounded grid) and Flow (open-ring S-curve wire) toolbar icons and for 2D Structure mode on pinned files: opening a file-pin link and toggling to Structure with on-demand hover wires, pinning a file inside an opened 2D Structure directory without breaking calm rest, clearing the amber 3D cue in Structure on cyclic pinned files, and disabling Structure only during an active Path.

### Notes
Added on 2026-12-05 (Turn 5) after the owner chose the 2×2 rounded-square grid and open-ring Bézier wire pair and asked for 2D Structure to regroup pinned dependency cards into their directories with unmistakable visual cues showing why pulled-in cards appear.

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
- [`compressed-url-state.decompressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-decompresssnapshot)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`search-bar.pathAddress`](./search-bar.ts.mdmd.md#symbol-pathaddress)
- [`still-picture.AT_READING_SIZE`](./still-picture.ts.mdmd.md#symbol-at_reading_size)
- [`still-picture.EVERY_CARD`](./still-picture.ts.mdmd.md#symbol-every_card)
- [`still-picture.localMapSettled`](./still-picture.ts.mdmd.md#symbol-localmapsettled)
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
<!-- LIVE-DOC:END Dependencies -->
