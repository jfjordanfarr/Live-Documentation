# `scripts/motion-sheet/motion-sheet.ts`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `scripts/motion-sheet/motion-sheet.ts`
- Entry: command `motion:sheet` of [`package.json`](../../package.json.mdmd.md)
- File Bytes: 32159
- Generated At: 2026-12-08T20:42:25.513Z

## Authored
### Purpose
The command line of `npm run motion:sheet`. It captures an interaction of a built Explorer on two clocks and draws each capture as a sheet of time-stamped pictures, with a log beside it, so that motion can be judged by eye and its numbers read. With `--against`, a second build is drawn above the first on the same time axis.

### Notes
- Made on 2026-11-30, because the owner asked that the 2D map's speed-up come with "some way of checking the motion (i.e. taking many closely-spaced screenshots and placing them in a grid to make sure the motion is sane)". They also expected the speed-up to change how motion looks ([Turn 1](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/2026-11-30.1.record.md#turn-1)). It builds on the blind trial of 2026-11-27 ([its method](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/motion-reading/key/README.md)), whose stepped clock it keeps and whose stated limit (no slow-machine effects) the real clock answers.
- **What it writes.** Sheets (PNG) and logs (JSON), never the pictures they are made of, so that no clip is kept twice. The pictures go to a work folder and are removed at the end; `--keep-pictures` leaves them there for a maintainer. The default output is the open dev day's `Screenshots/motion-sheets/`, found by `scripts/layout-lab/dev-day.ts`. `numbers.json` there collects every scenario's numbers across runs.
- **File names** say how a run differs from the plain one: `<scenario>.<clock>[.cpu<n>][.search][.stall<ms>|.flash].png`.
- **A new picture** on the real clock's grid is one that changed visibly in at least 0.3% of its pixels (`LITTLE`). The first landing sheet gave a fresh cell every 50 ms for four and a half seconds, each a loading spinner's turn, and ran to 120 cells. Cells and folds where only smaller changes came are marked "little change", and the log keeps every picture with its share.
- **Two options from the second round of 2026-11-30.**
  - `--data shared|own`: with `--against`, `shared` (the default) serves the `--against` build's code with the `--bundle` build's data, and the heading says which was used.
  - `--repeatable`: captures the `--bundle` build three times on the stepped clock, compares the second and the third with the first, writes `<scenario>.stepped.repeat-<n>-over-1`, and exits non-zero on any differing frame.

  Both answer the root's first use of the command, in which Pin differed from itself as much as from the mend.
- **Third round, 2026-11-30.**
  - Under every new picture of a real-clock sheet, a note says how far cards moved since the cell's last new picture and where the look changed (`changeBetween` and `changeWords` in `timeline.ts`). The root had told the owner that a landing's last picture rearranged the cards, when it was the reading look giving way to the connections look with no card moving more than a pixel.
  - `--cell` and `--across` size the real sheet's cells.
  - `--runs <n>` makes a real capture `n` times, which is how the mend of the screencast's early stop was proved on five landings.
- **`--plant`** captures on the real clock only. Its proof is printed and written into the log.
- **Options and what each clock can and cannot show** are in [internal tooling](../../../layer-2/internal-tooling.mdmd.md#motion-sheet).

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
Captures an interaction of a built Explorer on two clocks and draws each as a sheet of stamped pictures
with a log beside it, so that motion can be judged by eye and its numbers read: the owner, 2026-11-30, asked that the
2D map's speed-up come with "some way of checking the motion (i.e. taking many closely-spaced screenshots and placing
them in a grid to make sure the motion is sane)".

The stepped clock (`stepped-clock.ts`) shows the motion's own path, free of the machine; the real clock
(`real-clock.ts`) shows what a person is shown: the wait, the first picture, how many pictures a move is given and
the longest time between them. With `--against`, a second build is captured the same way and drawn above the first
on the same time axis.

## Usage

```bash
npm run motion:sheet -- [--bundle dist/explorer] [--label <name>] [--against <built site> --against-label <name>]
  [--only open-directory,pin-member] [--clock stepped|real|both] [--cpu-throttle 4] [--search on|off]
  [--order-starts <0 to 16, the page's 8 when not given>] [--least-gain <per cent, the page's 0.1 when not given>]
  [--step <ms>] [--before <ms>] [--fold <cells>] [--plant stall:<ms>|flash] [--out <dir>] [--work <dir>] [--keep-pictures]
```

Run through the browser lane, after `npm run build` and `npm run live-docs:visualize` (and `npm run e2e:bundles` for
the estate scenario). Sheets (PNG) and logs (JSON) go to the open dev day's `Screenshots/motion-sheets/` unless `--out`
says otherwise; the pictures they are made of are written to a work folder and removed at the end.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Browser`, `chromium`
- `node:fs` - `fs`
- `node:os` - `os`
- `node:path` - `path`
- [`dev-day.openDevDay`](../layout-lab/dev-day.ts.mdmd.md#symbol-opendevday)
- [`cli.UsageError`](../live-docs/cli.ts.mdmd.md#symbol-usageerror)
- [`cli.optionValue`](../live-docs/cli.ts.mdmd.md#symbol-optionvalue)
- [`cli.runCommand`](../live-docs/cli.ts.mdmd.md#symbol-runcommand)
- [`browser.CaptureOptions`](./browser.ts.mdmd.md#symbol-captureoptions) (type-only)
- [`browser.Served`](./browser.ts.mdmd.md#symbol-served) (type-only)
- [`browser.VIEWPORT`](./browser.ts.mdmd.md#symbol-viewport)
- [`browser.composeSite`](./browser.ts.mdmd.md#symbol-composesite)
- [`browser.serve`](./browser.ts.mdmd.md#symbol-serve)
- [`compare.FrameDifference`](./compare.ts.mdmd.md#symbol-framedifference) (type-only)
- [`compare.PlaceComparison`](./compare.ts.mdmd.md#symbol-placecomparison) (type-only)
- [`compare.STRONG_LEVEL`](./compare.ts.mdmd.md#symbol-strong_level)
- [`compare.boxWords`](./compare.ts.mdmd.md#symbol-boxwords)
- [`compare.comparePlaces`](./compare.ts.mdmd.md#symbol-compareplaces)
- [`compare.comparisonLine`](./compare.ts.mdmd.md#symbol-comparisonline)
- [`compare.differenceWords`](./compare.ts.mdmd.md#symbol-differencewords)
- [`compare.differingWords`](./compare.ts.mdmd.md#symbol-differingwords)
- [`compare.regionsOf`](./compare.ts.mdmd.md#symbol-regionsof)
- [`compare.restDifferences`](./compare.ts.mdmd.md#symbol-restdifferences)
- [`compare.wireDifferences`](./compare.ts.mdmd.md#symbol-wiredifferences)
- [`draw.DIFFERENCE_TILE`](./draw.ts.mdmd.md#symbol-difference_tile)
- [`draw.DrawnCell`](./draw.ts.mdmd.md#symbol-drawncell) (type-only)
- [`draw.DrawnColumn`](./draw.ts.mdmd.md#symbol-drawncolumn) (type-only)
- [`draw.PixelDifference`](./draw.ts.mdmd.md#symbol-pixeldifference) (type-only)
- [`draw.drawSheet`](./draw.ts.mdmd.md#symbol-drawsheet)
- [`draw.pixelDifferences`](./draw.ts.mdmd.md#symbol-pixeldifferences)
- [`draw.shareOfColour`](./draw.ts.mdmd.md#symbol-shareofcolour)
- [`draw.visibleChanges`](./draw.ts.mdmd.md#symbol-visiblechanges)
- [`real-clock.Plant`](./real-clock.ts.mdmd.md#symbol-plant) (type-only)
- [`real-clock.RealCapture`](./real-clock.ts.mdmd.md#symbol-realcapture) (type-only)
- [`real-clock.captureReal`](./real-clock.ts.mdmd.md#symbol-capturereal)
- [`SCENARIOS`](./scenarios.ts.mdmd.md#symbol-scenarios)
- [`scenarios.Scenario`](./scenarios.ts.mdmd.md#symbol-scenario) (type-only)
- [`stepped-clock.SteppedCapture`](./stepped-clock.ts.mdmd.md#symbol-steppedcapture) (type-only)
- [`stepped-clock.captureStepped`](./stepped-clock.ts.mdmd.md#symbol-capturestepped)
- [`timeline.Numbers`](./timeline.ts.mdmd.md#symbol-numbers) (type-only)
- [`timeline.changeBetween`](./timeline.ts.mdmd.md#symbol-changebetween)
- [`timeline.changeWords`](./timeline.ts.mdmd.md#symbol-changewords)
- [`timeline.columnsOf`](./timeline.ts.mdmd.md#symbol-columnsof)
- [`timeline.foldHeld`](./timeline.ts.mdmd.md#symbol-foldheld)
- [`timeline.gridTimes`](./timeline.ts.mdmd.md#symbol-gridtimes)
- [`timeline.numbersLine`](./timeline.ts.mdmd.md#symbol-numbersline)
- [`timeline.numbersOf`](./timeline.ts.mdmd.md#symbol-numbersof)
- [`browser-launch.browserLaunchOptions`](../../tests/e2e/browser-launch.ts.mdmd.md#symbol-browserlaunchoptions)
<!-- LIVE-DOC:END Dependencies -->
