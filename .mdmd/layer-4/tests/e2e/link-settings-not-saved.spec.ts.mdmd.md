# `tests/e2e/link-settings-not-saved.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/link-settings-not-saved.spec.ts`
- File Bytes: 9992
- Generated At: 2026-12-07T05:04:57.183Z

## Authored
### Purpose
The browser's proof of the owner's rule "Opening a sent link shouldn't cause your local settings to change" (2026-11-16): a reader whose own settings differ from a link's opens it, sees the link's settings, and then moves a Tuning lever, turns a Display switch, presses Reset to defaults or takes it back, or goes Back to an entry carrying other settings; what the browser then keeps is their own with only that act's change, and a plain address afterwards shows it.

### Notes
- Written on 2026-11-29 ([Turn 5 of the November 29 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#turn-5)). On the build before the mend all five cases failed, each at its first read of what was saved: the link's column gap, band gap and switches were kept and the reader's own column gap was lost.
- The reader's settings are seeded once, in a fresh context's storage, so that what the page saves later is read back as it wrote it; what is kept is read from `localStorage` under `live-docs-explorer:ui:v2` and compared whole. The companion case for a link opened and left with no control touched is the visitor case of `link-command.spec.ts`.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Browser`, `Page`, `expect`, `test`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.UrlStateSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot) (type-only)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`local-storage.PERSISTED_UI_KEY`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_key)
- [`local-storage.PERSISTED_UI_VERSION`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persisted_ui_version)
- [`local-storage.PersistedUi`](../../packages/explorer/src/client/persistence/local-storage.ts.mdmd.md#symbol-persistedui) (type-only)
- [`still-picture.panIntoView`](./still-picture.ts.mdmd.md#symbol-panintoview)
<!-- LIVE-DOC:END Dependencies -->
