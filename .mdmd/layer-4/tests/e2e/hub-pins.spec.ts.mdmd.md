# `tests/e2e/hub-pins.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/hub-pins.spec.ts`
- File Bytes: 20899
- Generated At: 2026-12-07T05:04:57.118Z

## Authored
### Purpose
The browser case of Tuning's Pin That Many Use, a trial of 2026-12-03 and the default since 2026-12-04 ([the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)). It covers a pin on a file that 300 others use. The picture must draw at most N cards and the pin. Every connected file must be counted on its folder: the closed folders and the pin's own folder's handle, by side. The folder counts must sum to the users and the used. A press on a count (Open Connected) must draw that folder's part. Nothing the trial folds away may be said to be hidden by a filter. The pin's longest task must stay under a bound.

### Notes
- **The neighbourhood is made, not taken.** The case writes a small TypeScript program into a temporary folder, builds an Explorer over it as the samples are built (`scripts/live-docs/visualize-sample.ts`), and serves the Explorer itself. The folder size is chosen, and the suite needs no network.
- **The longest-task bound is provisional.** It is set at twice the 472 ms that dbatools' 223-card pin took under the trial beside load, until the quiet machine's measurement sets it by the repository's rule.
- **It opens the picture as it ships.** Until 2026-12-04 the trial was off by default and the case set it in the address it opened; it is the default now, and the address says nothing of it.
- The rule the case holds is `foldHub` in `packages/explorer/src/client/views/localView/branches.ts`. Its unit oracle is the hub cases in `branches.test.ts`.
- Its record is in `AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Screenshots/pin-on-a-hub/`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- `node:child_process` - `execFileSync`
- `node:fs` - `fs`
- `node:http` - `http`
- `node:os` - `os`
- `node:path` - `path`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`branches.HUB_LIMIT`](../../packages/explorer/src/client/views/localView/branches.ts.mdmd.md#symbol-hub_limit)
- [`word-seams.seamsOf`](../../packages/explorer/src/client/views/localView/word-seams.ts.mdmd.md#symbol-seamsof)
- [`pin-state.EMPTY_PIN_SET`](../../packages/explorer/src/client/views/pin-state.ts.mdmd.md#symbol-empty_pin_set)
- [`pin-state.addPin`](../../packages/explorer/src/client/views/pin-state.ts.mdmd.md#symbol-addpin)
- [`still-picture.localMapSettled`](./still-picture.ts.mdmd.md#symbol-localmapsettled)
<!-- LIVE-DOC:END Dependencies -->
