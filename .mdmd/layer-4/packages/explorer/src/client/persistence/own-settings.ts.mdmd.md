# `packages/explorer/src/client/persistence/own-settings.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/persistence/own-settings.ts`
- File Bytes: 5259
- Generated At: 2026-12-08T20:42:23.030Z

## Authored
### Purpose
Holds the reader's own Display switches and Tuning apart from what the page shows, so that what a link (or any address Back or Forward returns to) brings is shown and never saved, and a control's change saves only what it changed. `index.ts` tells it when an address has been shown, when the reader acted on a control, and when Reset to defaults was pressed or taken back; the saved settings (`local-storage.ts`) are written from its `own()`.

### Notes
- Written on 2026-11-29 to mend a leak the design-system review wrote down on 2026-11-18 as its fork 12: a link carries the sender's layout settings and filters, and the next time the receiver touched any filter or Tuning control, `createPersistUiScheduler` saved everything on screen, the link's values among them, and lost the receiver's own values the link had overridden. Back and Forward did the same with an entry's settings. The owner's rule is of 2026-11-16: "So: by default, no. Opening a sent link shouldn't cause your local settings to change." ([Turn 5 of the November 29 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-29/2026-11-29.1.record.md#turn-5), where the owner's Tuning count fell from 2 to 1 after using a link the link command printed.)
- An act is found by comparison, not reported by each control: the page's controls change `state.tuning` and `state.filters` in place, about sixty of them, and each then asks for a save. At that moment what differs from a copy of the screen taken after the last act or address (the baseline) is what the act changed, and only that is written into the reader's own. So no control had to change, and there is still one path that saves settings. Routing each control's change to two records was rejected for the sixty places it would touch and the drift it would invite.
- Reset to defaults cannot be found by comparison: a setting the link holds at its default, which the reader's own holds elsewhere, does not change on screen when reset. So the panel says which press it was (`tuning-reset.ts`, `TuningReset`), and the reset does to the reader's own what it does to the screen, by the same `takeTuning`: every lever to its default, the frame and the picture's reading kept. Its taking back gives the reader's own as it was before the reset, not the link's picture the screen returns to.
- The screen's copy is taken again after the Tuning panel first sets its controls, since a control may bring a shown value into its range, and that is no act of the reader's.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The reader's own settings, held apart from what the page shows (2026-11-29).

The owner's rule of 2026-11-16: "Opening a sent link shouldn't cause your local settings to change." An address, a
link someone sent or an entry Back or Forward returns to, may carry layout settings and Display switches; the page
shows them, and they are never saved. Only the reader's own act on a control is saved, and only for what that act
changed. Until this module the page saved everything it showed at the reader's next touch, the address's values among
them, so one touch after opening a link made the sender's settings the reader's own.

The page keeps one set of settings on screen (`state.filters`, `state.tuning`), changed in place by every control and
replaced by an address. This bookkeeping holds the reader's own beside it, and a copy of the screen as it stood after
the last act or address (the baseline). An act is told as it happens: what differs between the screen and the
baseline is what the act changed, and only that is written into the reader's own. An address is told when it has
been shown: the baseline moves to the screen and the reader's own is untouched. Reset to defaults is the reader's act
on every Tuning setting, and taking the reset back gives them their own Tuning as it was before it.

Pure: it reads and writes no page and no storage; `index.ts` tells it what happened and saves {@link OwnSettings.own}.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Settings` {#symbol-settings}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/own-settings.ts#L26)

##### `Settings` — Summary
The settings a person can keep: the Display switches and the Tuning.

#### `OwnSettings` {#symbol-ownsettings}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/own-settings.ts#L32)

##### `OwnSettings` — Summary
The reader's own settings beside what the page shows.

#### `createOwnSettings` {#symbol-createownsettings}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/persistence/own-settings.ts#L70)
- Returns: [`OwnSettings`](#symbol-ownsettings)
- Parameters: `own`: [`Settings`](#symbol-settings); `shown`: [`Settings`](#symbol-settings)

##### `createOwnSettings` — Summary
The reader's own settings, starting from `own` (what they saved, over the defaults) while the page shows `shown`
(their own with the first address's overlay). Both are copied, so that no later change to the screen reaches the
reader's own except through {@link OwnSettings.act}.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`tuning-changes.takeTuning`](../panels/tuning-changes.ts.mdmd.md#symbol-taketuning)
- [`types.ExplorerFilters`](../types.ts.mdmd.md#symbol-explorerfilters) (type-only)
- [`types.TuningConfig`](../types.ts.mdmd.md#symbol-tuningconfig) (type-only)
<!-- LIVE-DOC:END Dependencies -->
