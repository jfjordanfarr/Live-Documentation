# `tests/e2e/directory-boxes.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/directory-boxes.spec.ts`
- File Bytes: 6018
- Generated At: 2026-12-07T05:04:56.735Z

## Authored
### Purpose
Holds Visual Foundations' rule that a box never changes size with the zoom ([Spacing and sizing](../../../layer-2/design-system/visual-foundations.mdmd.md#rules-for-spacing-and-sizing)) for directories: a closed directory's box, its name and More, and an opened directory's label strip, handle and controls are read in layout pixels at the reading, connections and overview looks and must not differ; the room the stylesheet keeps for a label's controls (`--dir-controls`) must be what they take.

### Notes
Written on 2026-12-03, before the mend it guards. December 1's pass made a closed directory's name pressable over the whole box at the far looks by a padding of `10px 12px 56px` taken back by margins, and gave the directory controls a 24 px box whose height followed the label's held scale ([the card mend's measurement](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-02/Probes/gate-red/README.md) found the same mistake on cards). On that stylesheet this case failed: on this repository a closed name's box went from 76×25 to 260×81 layout px and its room across from 76 to 236 at the connections look, and at the overview an opened label's handle went from 24 to 18 px tall and its More from 24×24 to 24×18; the estate's `PaymentService/Data` the same. No closed box itself changed there, since the pictures' names do not wrap.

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
- [`still-picture.AT_READING_SIZE`](./still-picture.ts.mdmd.md#symbol-at_reading_size)
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
<!-- LIVE-DOC:END Dependencies -->
