# `scripts/motion-sheet/stepped-clock.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/stepped-clock.ts`
- Generated At: 2026-11-30T15:36:18.456Z

## Authored
### Purpose
_Pending authored purpose_

### Notes
_Pending notes_

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
#### `TICK` {#symbol-tick}
- Type: const
- Source: [source](../../../../scripts/motion-sheet/stepped-clock.ts#L20)

##### `TICK` — Summary
One frame of the page's own time.

#### `SteppedFrame` {#symbol-steppedframe}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/stepped-clock.ts#L23)

##### `SteppedFrame` — Summary
One stepped frame: its number from 1, its time in ms of the page's own clock from the act, its picture and what the page said.

#### `SteppedCapture` {#symbol-steppedcapture}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/stepped-clock.ts#L32)

##### `SteppedCapture` — Summary
One build's stepped capture of one scenario.

#### `captureStepped` {#symbol-capturestepped}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/stepped-clock.ts#L97)
- Parameters: `browser`: `Browser`; `scenario`: [`Scenario`](./scenarios.ts.mdmd.md#symbol-scenario); `options`: [`CaptureOptions`](./browser.ts.mdmd.md#symbol-captureoptions)

##### `captureStepped` — Summary
Captures one scenario of one build on the stepped clock: `count` frames at the scenario's spacing, the first before the act.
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
