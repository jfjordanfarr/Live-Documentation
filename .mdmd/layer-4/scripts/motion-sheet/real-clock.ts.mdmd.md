# `scripts/motion-sheet/real-clock.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/real-clock.ts`
- File Bytes: 19030
- Generated At: 2026-12-08T20:42:25.522Z

## Authored
### Purpose
The motion sheet's real clock captures an act of the built Explorer the way the browser presents it, with no fake clock. Every picture comes with the time it was drawn. On the same clock it records the act, every frame the page is given, and the page's long tasks. This is the clock that can show a freeze, a late start, or a move drawn in three pictures.

### Notes
- Written on 2026-11-30 ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). That morning the root had measured a directory's Open on this repository's map ([move-seen](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/move-seen/README.md)): one task of about three seconds, then a 450 ms move given three or four frames. The 2026-11-27 trial's stepped clock cannot show that.
- **The pictures.** The DevTools protocol's screencast (`Page.startScreencast`, JPEG at quality 80) sends each presented picture with its time in seconds since 1970. Each picture is acknowledged as soon as it arrives, because the browser sends the next only then.
  - A picture the same to the byte as the one before is marked `same` and is not counted as new.
  - When the screencast starts, the browser presents a few pictures of its own for about 100 ms. So the act waits until nothing new has come for 400 ms.
- **The page's log.** A script installed before the page's own records each frame:
  - when the frame was stamped and when its callbacks ran;
  - `data-moving`, `data-layout-ms`, the camera, the arrival, the look's fade and the search's status;
  - the tracked cards' boxes, read in the task after the frame's rendering (through a `MessageChannel`), where the layout the frame drew is still clean and costs nothing to read.

  Long tasks come from a `PerformanceObserver`. Page times are put on the pictures' clock through `performance.timeOrigin`.
- **The plants** prove the capture can see. In the page's chosen frame after the act, the capture's own frame loop either busy-waits (`stall`) or lays a magenta band across the window and takes it away in the next frame (`flash`). No product code changes.
  - On the first captures, a 1,000 ms stall held the pictures for 1,102 and 1,134 ms. The hold began 37 and 46 ms after the stall began and ended 138 and 180 ms after it ended: the drawing of the frames on either side.
  - The flash showed in exactly one picture, 149 and 168 ms after its frame began ([the sheets](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Screenshots/motion-sheets/README.md)).
- **When it stops.** The capture stops when the last frame says the map is at rest (not moving, the camera still, no arrival, no fade, and no search running when the search is on) and no new picture has come for 800 ms. The screencast then runs one more quiet period of 800 ms counted from the page's answer, and the capture ends only if no picture came in it. It also stops at a cap of 30 s, times the CPU throttle.

  The extra period came on 2026-11-30 ([the landing-jump probe](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/landing-jump/README.md)). The page's answer waits for its thread, so it came back as the last long task ended, and the screencast was stopped in a race with the one picture that task draws. Two of five landings lost their last picture, the change of look.
- **Whether cards moved.** Since the same day, each frame's log also holds the map's look (`data-look`), the most any drawn card's box moved since the frame before (`cardsMoved`), and how many cards were drawn. The sheet uses these to tell a move from a change of look.

  Two more additions on that day:
  - `drawn`: when the frame's rendering was done on the page's thread, by which a picture is matched to the frame it shows.
  - A frame of the page as the act found it (`M.snapshot`), against which the first picture after a press is measured.

  Only cards seen in the window count.

  The fourth round of that day mended two notes that named a move no picture showed:
  - A card's move counts only where it is seen in the window both before and after; one that comes from out of sight is counted in `cardsEntered`, "came into view". A landing's first map read "moved 3669 px" because its cards had stood 3,669 px below the window a frame before.
  - The cards are read for the newest frame whose callbacks have run, and frames passed over are logged `unread`. A long task can hold the reading back past a later frame; on that landing a frame read behind a task of 541 ms had logged the next frame's places as its own.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The motion sheet's real clock: an act of the built Explorer captured as the browser presents it, with no
fake clock. Every picture the browser presents comes over the DevTools protocol's screencast with the time it was
drawn; on the same clock the page logs the act, every frame it is given (whether the map says it is moving, its own
report of its layout's time, the tracked cards' places as drawn in that frame) and its long tasks. A freeze, a late
start and a move drawn in three pictures are what this clock shows and the stepped clock cannot.

Its means is proved by plants (`plant`): a stall of a known length and a one-frame flash, made by the capture's own
frame loop in the page and never by the product's code, whose times the log keeps beside the pictures that show them.
<!-- LIVE-DOC:END Description -->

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
- Source: [source](../../../../scripts/motion-sheet/real-clock.ts#L60)

##### `Picture` — Summary
One presented picture: when it was drawn, in ms from the act, and where its file is in the run's work folder; `same`
where it is the picture before it to the byte, which the browser presents when something changed that draws nothing
new, such as a frame of the compositor's own while the page's thread is held.

#### `RealCapture` {#symbol-realcapture}
- Type: interface
- Source: [source](../../../../scripts/motion-sheet/real-clock.ts#L67)

##### `RealCapture` — Summary
Everything one build's real-clock capture of one scenario logged.

#### `captureReal` {#symbol-capturereal}
- Type: function
- Source: [source](../../../../scripts/motion-sheet/real-clock.ts#L268)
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
