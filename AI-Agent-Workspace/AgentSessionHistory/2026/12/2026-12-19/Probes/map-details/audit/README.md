# The three-pin link, from Fit to reading size and back

The same links open in a fresh browser. Use [the checked-in scenarios](../../../../../../../../scripts/motion-sheet/scenarios.ts) to generate a fresh address for `storedForm.ts`, `export.ts` and `headCheck.ts` at 1440 × 900. For the estate sample, [estate-audit.cjs](estate-audit.cjs) substitutes `IPaymentService.cs`, `PaymentService.cs` and `PaymentHub.cs` and the corresponding folder names into the same checks.

## What failed first

[Initial results](initial.json) and [timings](initial-tasks.json) are from the Dec 19 shared build before the wheel fix. The [repository board](06-structure-2d.png) passed all 19 static checks. [The estate](estate-initial.json) flagged a potential four-dot ending in a `PaymentsContext.cs` excerpt. [The browser actually cut off the final word](../reading/README.md). The real clock also caught a 252 ms task returning to reading size and 19 tasks over 200 ms on a wheel sweep, worst 590 ms. The direction, pauses and frame gaps matter as much as the final picture.

The [estate directory opening](open-directory-estate.stepped.png) initially failed for six frames. [Ink measurements](ink.json) on a private replay show the new `PaymentService.csproj` title and its whole card rising together from opacity 0.0014 to 0.31 and then 0.49. Each frame entry lists the frame, time, scale and visible samples. Each sample lists the leaf, card opacity, name opacity, effective text size and card width and height in screen pixels. The stepped check now requires the new name to keep pace until readable and still be visible at rest. An existing card losing its name at any frame still fails at 0.35.

A second error ran in the opposite direction. A transparent filename with its old box counted as visible. Looking for actual lettering, including the schematic caption, exposed a missing title on the 79 × 20 px `address.test.ts` card at Fit and 13 titles shrinking from 11 to 10.2 px while zooming **in**.

## Reading and zoom comparison

[15 px](patched-reset.png), [17 px](size17-reset.png) and [18 px](size18-reset.png) on the same 20 px title line. [Sizes](sizes.json) shows all 34 files in the three-pin view kept the same line count, title height, card width and card height. No clipped titles or collisions with header controls. [Replay](sizes.cjs) opens each folder passed after an output directory, e.g. `node --import tsx "$probe/sizes.cjs" "$out/sizes" dist/explorer` in the browser lane. Other boards with long names can wrap differently.

On the third press out, at scale 0.6421, [the original](patched-out-3.png) shows a 9.63 px title **and** a pin button with the same name above it. Increasing to 18 px alone fixes the size but leaves two copies. [The 17 px version](size17-out-3.png) puts the pin button inside the card and switches to schematic at 0.65, when the full heading is still 11.05 px. This costs the last part of reading mode between 0.62 and 0.65. The private build used for this comparison shared a shorter 18 px line box across files and folders. In the final code closed folders keep their previous 20 px box and only files use the shorter one. In [Fit](size17-fit.png) a slightly shorter single-line caption area lets all 34 files carry names. Some are abbreviated, including `address.test.ts` just above `export.ts`.

## Wheel profile

[Zoom profile](zoom-profile.cjs) uses Chromium's script profiler and a long-task observer. Send 16 wheel events of +120 and 16 of −120 over the export link, 90 ms between events. Rest 450 ms and read the projected names and camera after each leg. All 32 events were consumed. Both runs reached the same scales, 0.125312 and 2.23235. The [far](measured-far.json) and [near](measured-near.json) positions match their [far](patched-far.json) and [near](patched-near.json) counterparts. In the [far view](patched-far.png) very short tiles still need a hover or focus for a name. Three pinned titles and three folder buttons are visible.

| Build | Tasks over 200 ms | Longest task | Longest gap between frame callbacks |
|---|---:|---:|---:|
| [Dec 18 served site](dec18-explorer.json) | 21 | 530 ms | 535 ms |
| [Dec 19 before](measured.json) | 23 | 784 ms | 783 ms |
| [Same code and data with clipping and wheel changes](patched.json) | 0 | 141 ms | 216 ms |

These are single runs, with no artificial CPU throttle. Dec 18 is context only. The two Dec 19 builds kept function names by disabling identifier minification, with syntax and whitespace minified. Avoid esbuild's `keepNames` here because it inserts work inside the short-lived clipping functions. The first exploratory profile using that option inflated times and was discarded. Each JSON includes the leading function counts, task start and duration, callback times and scales, and wheel times, deltas and cancellation flags.

The placement and clipping functions accounted for 9,533 of 18,500 samples before. Reject a segment on the wrong side of a box before clipping it. Skip wire scoring for a placement already beaten on its primary criteria. Leave the active ease alone when another outward wheel tick wants the same limit. The [exact clipping comparison](clip-check.cjs) found zero differences in 208,192 calls, including tangencies, signed zero and NaN.

The first replay of the ordinary motion clock passed [Fit and Reset](patched-fit-and-reset.json). [Wheel](patched-zoom-wheel-sweep.json) still reported a 522 ms gap between different pictures. At that point the camera stayed at 0.1253 for 22 callbacks before resuming. A separate 216.5 ms gap occurred during real motion. The updated check subtracts time only **between** promptly rendered frames at the same disabled zoom limit while the camera is still. Missed, unread, moving or delayed frames still count. The 200 ms task and active gap budgets remain.

## Production replay

In the combined private run Chromium saved 1,312 frames of the wheel test. The 150 second hold ended before the full sheet and its verdict could be drawn. [The clock replay](clock.cjs) uses the same real clock and checks, including the default 30-second wait limit, and writes the readings directly. This avoids decoding and comparing thousands of JPEGs for a sheet.

On the shared morning build the [repository](final-steps.json) and [estate](final-estate.json) passed 19 static checks each, all four stepped journeys passed 13 checks together, and all 26 related browser tests and 72 targeted unit tests passed. Under the real clock, [opening the estate folder](final-open-directory-estate.json) took at most 117 ms per task and [Fit and Reset](final-fit-and-reset.json) 139 ms. Both settled.

[The wheel sweep](final-zoom-wheel-sweep.json) **failed**. All 304 checked size changes went the right way. One task lasted 245 ms at +779 ms, crossing from 0.6977 to 0.6101 as three cards entered view. The active frame gap reached 207 ms. Both exceed the 200 ms budget. Capture reached the 30 s wait limit with 1,065 pictures. No script errors. Each clock file retains the full task list and frame measurements in [the order recorded](clock.cjs).

[A second run](independent-wheel.json) with no simultaneous build passed both checks at 03:15 UTC. The longest task was 151 ms. All 304 changes went the right way. Capture again stopped at the 30 s limit (1,362 pictures), with two `local-wire-flow` animations still running on the pins. [Chrome traces](../traced/README.md) show where the time went. [Limiting the effects of wire width on text](../traced/isolated/README.md) cut the number of elements restyled in two tasks, without a measurable improvement in the longest task.

The [next complete sweep](width-wheel.json) with the three selectors took at most 144 ms per task. The longest active picture gap was **204 ms**, above the 200 ms limit. Between the pictures at 3,976 and 4,518 ms, 338 ms were ordinary frames sitting at the far limit. As the wheel reversed, the first moving frame was still at the limit. [A private copy](progress.cjs) skipped the first update if no time had elapsed. [Its sweep](skip-first-wheel.json) had a 232 ms task approaching the far limit and 235 ms between pictures. I left that change out. All 318 size checks in the first run passed. Crossing the limit smoothly every time remains open.

## Replay

Run at the repository root after building the site. Give each compared folder a distinct basename.

```sh
probe=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-19/Probes/map-details/audit
out=$(mktemp -d)
export TSX_TSCONFIG_PATH="$PWD/tsconfig.base.json"
node scripts/browser-lane.mjs --label replay-motion --max-seconds 300 -- npm run motion:sheet -- --clock stepped --bundle dist/explorer --only open-directory-estate,zoom-out-near,zoom-in-near,fit-and-reset --static-audit --check --out "$out/maps" --work "$out/work"
node scripts/browser-lane.mjs --label replay-clock --max-seconds 180 -- node --import tsx "$probe/clock.cjs" "$out/real" dist/explorer
node scripts/browser-lane.mjs --label replay-estate --max-seconds 90 -- node --import tsx "$probe/estate-audit.cjs" "$out/estate"
node scripts/browser-lane.mjs --label replay-zoom --max-seconds 150 -- node --import tsx "$probe/zoom-profile.cjs" "$out/profile" dist/explorer
src=packages/explorer/src/client/views/localView/far-zoom-overlay.ts
git show a48710ef3:"$src" > "$out/before.ts"
node "$probe/clip-check.cjs" "$out/before.ts" "$src"
```
