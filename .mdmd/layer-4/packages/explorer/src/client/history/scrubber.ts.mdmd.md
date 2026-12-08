# `packages/explorer/src/client/history/scrubber.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/history/scrubber.ts`
- File Bytes: 28340
- Generated At: 2026-12-08T20:42:22.721Z

## Authored
### Purpose
The history's scrubber along the bottom of the 3D Local Map: a track with one tick per step from the tick model, the thumb, the ruler of dates beneath, the date and the hash read out, play and pause, and the authors toggle; the slider grammar on the keys and a drag coalesced to one call per animation frame.

### Notes
- Built 2026-10-18 for ticket C4 of [the change-over-time plan](../../../../../../../.mdmd/layer-3/change-over-time.mdmd.md#open-questions), for the feel of the drag the owner put before play ([October 17](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-17/2026-10-17.1.record.md#turn-3): "the ability to scrub and have it feel good and useful sounds way more useful"). The track is a slider by role, its value spoken as the date and the commit's subject; the arrows move a step, Page Up and Page Down between the model's stops (the major ticks, the ends among them), Home and End to the ends, each a rest. While the pointer drags, the steps it crosses are kept to one `onScrub` per animation frame, so the thumb never lags the hand, and the release is one `onRest`; the control places the first without a tick and settles at the second.
- The ticks and the ruler are redrawn only when the model changes; a ruler label that would land on its neighbour is hidden, and one past the track's right edge is drawn ending at it, measurements of the page that the pure model leaves to the DOM. A history cut at its beginning (a shallow clone, or a window an export carries; scenario 8) gets a hatched band before its first tick, with its words on hover, the lane and the ruler starting after it; the band grew from a thread beside the track after the first look, where the thumb at step 0 covered it ([the pictures](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-18/Screenshots/history/README.md)). Authors are text in the panel only; the toggle rides the address (the plan's C8). Held by `tests/e2e/history-scrubber.spec.ts`.
- Since 2026-10-20 ([Turn 9](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-20/2026-10-20.1.record.md#turn-9)) the ruler's labels are placed again whenever the ruler's width changes, as when the reader opens and the scrubber ends at its edge; before, they were measured once when drawn, and a narrower scrubber could have laid them on each other.
- Since 2026-10-22 ([Turn 9 of the October 21 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-9)) the thumb stands at its step's position in the model, whatever the granularity; its own rule (the step's tick, or else the step's index) misplaced it by date inside a grouped period.
- Since 2026-10-22 ([Turn 10 of the October 21 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-21/2026-10-21.1.record.md#turn-10)) the pointer reaches three pixels (`POINTER_REACH_PX`) on the axis by date: a tick is one or two pixels wide, and a click on one must choose it.

- Since 2026-10-31 ([Turn 8 of the October 31 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#turn-8)) the speed stands beside play, a select of steps a second that is the same setting as Tuning's Play Rate, because the owner found the panel "gone too quick to read anything in it at all" and the rate reachable only in Tuning; a rate set in Tuning that the select does not offer is shown as an option of its own, so that the control never lies.
- Since 2026-10-30 ([Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)) the scrubber carries the step panel's toggle, "Step details", pressed while the panel shows, so that the picture can be seen whole while the scrubber stays; `focusDetails` gives it the focus when the panel's own button hid the panel.

The [November 1 repairs](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-01/2026-11-01.1.record.md#turn-2) added previous/next controls and a commit finder on the date/hash readout. Search matches hashes, displayed dates and messages. Range start/end use the selected commit; the pure navigation module recomputes density in that inclusive interval without dropping any sequence entries. Home/End, arrows and playback respect the range; direct seek outside it restores the whole range. The range is temporary presentation state. Container queries give a narrow scrubber two rows without a resize observer changing its own box.

- Since 2026-11-19 ([Turn 14 of the November 18 record](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-14)) a toggle states itself once. Play shows Play or Pause, so its name changes and it carries no `aria-pressed`, where a screen reader had heard "Pause, pressed"; its highlight while playing is the class `is-playing`. Authors shows one drawing, so its name stays "Authors" and its `aria-pressed` speaks. Before, it was renamed "Show authors" or "Hide authors" as well.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The history's scrubber, along the bottom of the 3D Local Map (the plan's
C4; the owner, 2026-10-17: "the ability to scrub and have it feel good and
useful sounds way more useful" than play). A track with one tick per step
from the tick model, the major and minor ticks drawn apart and the quiet
ones faint; a thumb; the ruler of dates beneath; the date and the commit's
hash read out beside it, and the date and subject spoken as the slider's
value; play and pause as a second control, with the speed beside it, since
the owner found the step panel "gone too quick to read anything in it at
all" and the rate buried in Tuning (2026-10-31); the toggle of the step panel,
which holds while the history is open (2026-10-30); and the authors toggle,
which rides the address. Two pairs of buttons move the thumb, as a
microscope's two knobs (2026-11-19): the fine, Previous and Next commit, a
step at a time; the coarse, Previous and Next marked commit, between the
marks on the track (`stops`). The slider grammar is on the keys: the arrows
move a step, Page Up and Page Down as the coarse pair, Home and End to the
ends, plus and minus zoom about the step. The buttons and the keys that move
by a step or a mark may carry the thumb past an end of the range, which then
slides to hold it. Since 2026-11-19 the track zooms: a wheel over the track or
its ruler, or a trackpad's pinch, narrows or widens the range about the step
under the pointer; a sideways wheel, or Shift with the wheel, slides it; on
touch two fingers pinch and slide (`zoom.ts`). The step shown may then stand
outside the range, and a mark in the thumb's look at that end of the track
slides the range back to hold it. While the thumb drags, the steps it
crosses are coalesced into one call per animation frame, so that the thumb
never lags the hand; when it rests, one call says so.

The left edge is marked truncated when the history begins where the
knowledge does rather than where the repository did (scenario 8).
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `ScrubberState` {#symbol-scrubberstate}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/history/scrubber.ts#L46)

##### `ScrubberState` — Summary
What the scrubber draws.

#### `ScrubberOptions` {#symbol-scrubberoptions}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/history/scrubber.ts#L74)

##### `ScrubberOptions` — Summary
What the scrubber tells.

#### `Scrubber` {#symbol-scrubber}
- Type: interface
- Source: [source](../../../../../../../packages/explorer/src/client/history/scrubber.ts#L97)

##### `Scrubber` — Summary
The scrubber as the control drives it.

#### `PLAY_RATES` {#symbol-play_rates}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/history/scrubber.ts#L113)
- Returns: `ReadonlyArray`

##### `PLAY_RATES` — Summary
The speeds the control offers, in steps a second, with their words; a rate set elsewhere that is not among them is offered as its own option.

#### `rateWords` {#symbol-ratewords}
- Type: const
- Source: [source](../../../../../../../packages/explorer/src/client/history/scrubber.ts#L116)

##### `rateWords` — Summary
The words for a rate: the control's own, or the number for one set in Tuning.

#### `createScrubber` {#symbol-createscrubber}
- Type: function
- Source: [source](../../../../../../../packages/explorer/src/client/history/scrubber.ts#L119)
- Returns: [`Scrubber`](#symbol-scrubber)
- Parameters: `options`: [`ScrubberOptions`](#symbol-scrubberoptions)

##### `createScrubber` — Summary
Make the scrubber under its parent, hidden until synced.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- [`format.CommitInfo`](../../../../engine/src/live-docs/history/format.ts.mdmd.md#symbol-commitinfo) (type-only)
- [`navigation.HistoryRange`](./navigation.ts.mdmd.md#symbol-historyrange) (type-only)
- [`navigation.findCommits`](./navigation.ts.mdmd.md#symbol-findcommits)
- [`tick-model.TickModel`](./tick-model.ts.mdmd.md#symbol-tickmodel-interface) (type-only)
- [`tick-model.nextStop`](./tick-model.ts.mdmd.md#symbol-nextstop)
- [`tick-model.stepAtPosition`](./tick-model.ts.mdmd.md#symbol-stepatposition)
- [`zoom.View`](./zoom.ts.mdmd.md#symbol-view) (type-only)
- [`zoom.panView`](./zoom.ts.mdmd.md#symbol-panview)
- [`zoom.rangeOfView`](./zoom.ts.mdmd.md#symbol-rangeofview)
- [`zoom.slideToHold`](./zoom.ts.mdmd.md#symbol-slidetohold)
- [`zoom.wheelFactor`](./zoom.ts.mdmd.md#symbol-wheelfactor)
- [`zoom.zoomView`](./zoom.ts.mdmd.md#symbol-zoomview)
- [`icon-button.iconButton`](../panels/icon-button.ts.mdmd.md#symbol-iconbutton)
- [`types.HistoryAxis`](../types.ts.mdmd.md#symbol-historyaxis) (type-only)
<!-- LIVE-DOC:END Dependencies -->

<!-- LIVE-DOC:BEGIN Cited By -->
### Cited By
- [`.mdmd/layer-3/architectural-decisions.mdmd.md`](../../../../../../layer-3/architectural-decisions.mdmd.md)
- [`.mdmd/layer-3/change-over-time.mdmd.md`](../../../../../../layer-3/change-over-time.mdmd.md)
<!-- LIVE-DOC:END Cited By -->
