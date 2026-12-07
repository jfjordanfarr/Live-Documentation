# `tests/e2e/local-map-pins.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/local-map-pins.spec.ts`
- File Bytes: 13406
- Generated At: 2026-12-07T05:04:57.340Z

## Authored
### Purpose
Exercises pin management as browser journeys across sharing, directory release, root browsing and ancestor navigation.

### Notes
The tests protect newest-first ordering and surviving DOM identities, independent child selections, external connections after subtree clearing, an actually unpinned root after reload, and legible ancestor controls at reduced diagram scale. Text collision and truncation checks cover the new tray and disclosure after their visual inspection.

The last-symbol test changed on 2026-10-15 ([Turn 10](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-10)): releasing the last pinned symbol on a card leaves the file pinned whole and the subject in place, and the tray's release is what drops it; it had asserted that the symbol's release dropped the file and moved the subject.

That test now activates the explicit **Unpin run in processor.ts** control; the name states the action on an already pinned symbol. The label itself inspects under the [October 19 accepted grammar](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-19/2026-10-19.1.record.md#turn-24), continued on [October 20](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-2). The last-symbol fallback, independent tray release and resulting subject assertions are unchanged.

Introduced for the owner’s [October 14 pin-management request](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-11--pin-management-approved-ancestor-disclosure-and-directory-hubs).

Since 2026-11-12 a case holds that Escape closes the open tray ([the first-visit review](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md), finding 15): from the toggle, which keeps the focus; from inside the tray, the focus returning to the toggle; and after the search field and then a card's menu have each taken the first Escape, the tray staying open until the second; the pins and opened directories untouched. It fails on the previous commit's build at the first Escape.

Since Flow became Opened Directory's default on 2026-11-13 the unpinned scan root a cleared tray returns to stands in Flow, so the case that clears the pins expects no wire between symbols and only the pair lines of files directly at the scan root.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.UrlStateSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot) (type-only)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`compressed-url-state.decompressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-decompresssnapshot)
- [`retained-state.retainedKey`](../../packages/explorer/src/client/views/retained-state.ts.mdmd.md#symbol-retainedkey)
- [`design-audit.describeFaults`](./design-audit.ts.mdmd.md#symbol-describefaults)
- [`design-audit.overlapsAmong`](./design-audit.ts.mdmd.md#symbol-overlapsamong)
- [`design-audit.textBoxes`](./design-audit.ts.mdmd.md#symbol-textboxes)
- [`design-audit.truncations`](./design-audit.ts.mdmd.md#symbol-truncations)
- [`still-picture.arriveAtReadingSize`](./still-picture.ts.mdmd.md#symbol-arriveatreadingsize)
- [`still-picture.askEveryCard`](./still-picture.ts.mdmd.md#symbol-askeverycard)
- [`still-picture.localMapSettled`](./still-picture.ts.mdmd.md#symbol-localmapsettled)
- [`still-picture.panIntoView`](./still-picture.ts.mdmd.md#symbol-panintoview)
<!-- LIVE-DOC:END Dependencies -->
