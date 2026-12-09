# `packages/explorer/src/client/panels/pin-tray.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/panels/pin-tray.ts`
- File Bytes: 9948
- Generated At: 2026-12-09T01:05:32.690Z

## Authored
### Purpose
Presents the retained working set in either Local Map representation, with stable rows for showing and releasing files, symbols and directories. Delegates changes to the application and preserves keyboard access as rows or the tray disappear.

### Notes
Rows use stable selection identities and appear newest first. Updating the list preserves surviving elements and transfers keyboard focus when the selected row disappears. Closing the tray while a row holds focus returns it to the toggle. A whole-file selection is one entry; directory bulk clearing is a separately named action. Its order comes from the shared exploration snapshot, rather than from the arrangement of cards on screen. The words of a row come from `describeRetained` (2026-10-14), shared with the search bar.

Opening calls the application's `onOpen` hook; the application coordinates the reader and tray through that callback and the tray's `close` operation. Neither a synthetic click on the reader's Close button nor a mutation observer decides shared state. This preserves the explicit ownership required by the [inspect-first implementation](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-2). Showing a retained item and changing retention remain separate application operations.

Introduced for the owner’s [October 14 pin-management request](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-11--pin-management-approved-ancestor-disclosure-and-directory-hubs).

At a moment of the history (2026-10-18, ticket C4 of [the change-over-time plan](../../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions) and its scenario 9) a pin whose thing does not stand there is said so on its row, "not yet created" for a file (until 2026-10-30, "not yet born") and "nothing under it at this commit" for a directory, faint beneath its words, and never dropped; the client gives `sync` the words through `absent`.

Since 2026-11-12 Escape closes the open tray ([the first-visit review](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/first-visit/README.md), finding 15). The listener stands on the window, so that the surfaces above the tray, the search field, a card's menu and the reader, which take their Escape on the way up and mark it used, act first; an open popover or modal dialog, which the browser closes on the same key, and a key typed inside an `aria-modal` surface are left alone. The focus returns to the toggle when it was inside the tray.

Since 2026-11-19 ([Turn 14 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-14)) Clear all's accessible name is "Clear all pins". It was "Clear exploration pins", which held none of the words shown, and a person using speech says what they see (WCAG 2.2 SC 2.5.3, Label in Name).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Collapsible working-set tray showing pinned files, symbols, and opened
directories newest-first across both 2D and 3D Local Map perspectives.

Reuses existing row elements across state updates so keyboard focus survives
list changes, marks items that do not exist at a historical commit instead of
dropping them, and delegates all state mutations back to the application.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `PinTrayOptions` {#symbol-pintrayoptions}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/panels/pin-tray.ts#L16)

##### `PinTrayOptions` — Summary
Actions operate on the shared selection; opening the tray or focusing a row does not retain anything.

#### `createPinTray` {#symbol-createpintray}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/panels/pin-tray.ts#L38)
- Parameters: `options`: [`PinTrayOptions`](#symbol-pintrayoptions)

##### `createPinTray` — Summary
A newest-first working set with stable row elements and a persistent collapse handle. At a moment of the history a
pin whose thing does not stand there is said so on its row, never dropped (the plan's scenario 9, 2026-10-18); `absent`
gives the words, or null when the pin stands.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`icon-button.CLOSE_ICON`](./icon-button.ts.mdmd.md#symbol-close_icon)
- [`icon-button.DIRECTORY_ICON`](./icon-button.ts.mdmd.md#symbol-directory_icon)
- [`icon-button.FILE_ICON`](./icon-button.ts.mdmd.md#symbol-file_icon)
- [`icon-button.MORE_ICON`](./icon-button.ts.mdmd.md#symbol-more_icon)
- [`icon-button.iconButton`](./icon-button.ts.mdmd.md#symbol-iconbutton)
- [`item-menu.ItemCommand`](./item-menu.ts.mdmd.md#symbol-itemcommand) (type-only)
- [`retained-state.RetainedItem`](../views/retained-state.ts.mdmd.md#symbol-retaineditem) (type-only)
- [`retained-state.RetainedState`](../views/retained-state.ts.mdmd.md#symbol-retainedstate) (type-only)
- [`retained-state.describeRetained`](../views/retained-state.ts.mdmd.md#symbol-describeretained)
- [`retained-state.retainedItems`](../views/retained-state.ts.mdmd.md#symbol-retaineditems)
- [`retained-state.retainedKey`](../views/retained-state.ts.mdmd.md#symbol-retainedkey)
- [`types.ExplorerNodePayload`](../../shared/types.ts.mdmd.md#symbol-explorernodepayload) (type-only)
<!-- LIVE-DOC:END Dependencies -->
