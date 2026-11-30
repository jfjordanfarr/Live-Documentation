# `scripts/motion-sheet/real-clock.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/real-clock.ts`
- Generated At: 2026-11-30T15:36:18.447Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `Plant` {#symbol-plant}
- Type: type
- Source: [source](../../../../scripts/motion-sheet/real-clock.ts#L22)

##### `Plant` — Summary
A fault planted to prove the capture can see: the page stalls `ms` at its `frame`th frame after the act, or flashes one frame there.

#### `LoggedFrame` {#symbol-loggedframe}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/real-clock.ts#L29)

##### `LoggedFrame` — Summary
One frame the page was given, as its frame loop logged it, in ms from the act: `at` is the time the browser stamped
the frame with, `ran` when its callbacks ran. They differ after a long task: the browser stamps the frame it began to
prepare when the page first asked for one, before the task, and runs its callbacks after the task.

#### `Picture` {#symbol-picture}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/real-clock.ts#L47)

##### `Picture` — Summary
One presented picture: when it was drawn, in ms from the act, and where its file is in the run's work folder; `same`
where it is the picture before it to the byte, which the browser presents when something changed that draws nothing
new, such as a frame of the compositor's own while the page's thread is held.

#### `RealCapture` {#symbol-realcapture}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/real-clock.ts#L54)

##### `RealCapture` — Summary
Everything one build's real-clock capture of one scenario logged.

#### `captureReal` {#symbol-capturereal}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/real-clock.ts#L204)
- Parameters: `browser`: `Browser`; `scenario`: [`Scenario`](./scenarios.ts.mdmd.md#symbol-scenario); `options`: [`CaptureOptions`](./browser.ts.mdmd.md#symbol-captureoptions)

##### `captureReal` — Summary
Captures one scenario of one build on the real clock. The screencast runs from before the act until the picture has
been at rest for a while and no new picture has come for `quietMs`, or until the cap; each picture is written into
`work` as it comes.
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Browser`, `CDPSession`, `Page` (type-only)
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- [`browser.AWAY`](./browser.ts.mdmd.md#symbol-away)
- [`browser.CaptureOptions`](./browser.ts.mdmd.md#symbol-captureoptions) (type-only)
- [`browser.addressOf`](./browser.ts.mdmd.md#symbol-addressof)
- [`browser.mapStill`](./browser.ts.mdmd.md#symbol-mapstill)
- [`browser.openPage`](./browser.ts.mdmd.md#symbol-openpage)
- [`browser.prepare`](./browser.ts.mdmd.md#symbol-prepare)
- [`scenarios.Act`](./scenarios.ts.mdmd.md#symbol-act) (type-only)
- [`scenarios.Scenario`](./scenarios.ts.mdmd.md#symbol-scenario) (type-only)
<!-- LIVE-DOC:END Dependencies -->
