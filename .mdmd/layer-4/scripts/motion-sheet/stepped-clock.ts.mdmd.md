# `scripts/motion-sheet/stepped-clock.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/stepped-clock.ts`
- File Bytes: 14601
- Generated At: 2026-12-08T20:42:25.535Z

## Authored
### Purpose
The motion sheet's stepped clock. The page's clocks move only when the capture moves them, one 16 ms frame at a time, and a picture is taken between steps. Each picture therefore shows the motion's own path at a known instant, whatever the machine's speed. Two builds whose motion agrees give identical pictures.

### Notes
- This is the method of the blind trial of 2026-11-27 ([its method](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/motion-reading/key/README.md), [its capture.ts](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/motion-reading/key/capture.ts)). It was made a repository command on 2026-11-30 for the 2D map's speed-up ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)).
- **The two clocks.** Playwright's fake clock, installed before the page loads, holds `performance.now`, `Date`, timers and `requestAnimationFrame`. The document timeline of CSS and Web Animations is stopped through the DevTools protocol, and every running animation is moved on by hand by the same amount. An animation first seen at a step is left at its start, true to within one frame.
- **The act falls at the start of a frame.** The fake clock runs frames at whole 16 ms steps from where it was installed, while the freeze lands anywhere between two of them. At first, the same build captured twice differed by up to 49 px in a card's place at frame 8 of a directory's Open, because the move's frames fell up to 16 ms apart. The clock is now moved on a millisecond at a time to the next frame before the act. Frames 2 to 16 of the same build then agreed to the pixel and in every logged place.
- **What still differs.** Frame 1, the picture at rest before the act, still differed by 245 pixels between two loads of the same build: one wire drawn about a pixel apart. This is the page's own state at rest, not the capture's, and the frames after the press agree.
- **Repeatable from the prepare on (second round, 2026-11-30).** The root found Pin's frames differing between two captures of one build as much as between two builds. Three changes followed:
  - The presses that bring the page to the start are now made on the stepped clock (`Time.press`, a frame at a time until the map has been at rest for five frames). On the real clock, the camera's hold on the held card, read in 64ths of a pixel, had ended a few thousandths apart from run to run.
  - The clock stops only after every animation of a finite length has ended. A directory's outline still changing colour had been caught at a different point each time.
  - Every capture logs the animations met at the freeze, every card's box and every wire's path at rest, and the camera's transform and a sum of every card's box at each frame, so that a difference with places the same can be named. Places are logged to a thousandth of a pixel.

  The causes found are in [the day's sheets](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Screenshots/motion-sheets/README.md#is-the-stepped-clock-repeatable-second-round-the-same-day).
- **The caret is hidden** in its pictures: it blinks on the browser's own clock, which the capture does not hold.
- **No load.** A load cannot be stepped, because the fetch, the parse and the first layout run in real time between steps. The `landing` scenario has no stepped capture, and `arrival` is stepped from the pointer leaving the subject, as the trial took it.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The motion sheet's stepped clock, the method of the blind trial of 2026-11-27: the page's clocks move
only when the capture moves them, together, one 16 ms frame at a time, and a picture is taken between steps. The
script's clock is Playwright's fake clock (`performance.now`, `Date`, timers and `requestAnimationFrame`), installed
before the page loads; the clock of CSS transitions, CSS animations and Web Animations is stopped through the DevTools
protocol and every running animation is moved on by hand by the same amount. Whatever the machine's speed, the
frames show the motion's own path at known instants: two builds whose paths agree give the same frames.
<!-- LIVE-DOC:END Description -->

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
- Source: [source](../../../../scripts/motion-sheet/stepped-clock.ts#L34)

##### `SteppedCapture` — Summary
One build's stepped capture of one scenario.

#### `captureStepped` {#symbol-capturestepped}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/stepped-clock.ts#L156)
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
