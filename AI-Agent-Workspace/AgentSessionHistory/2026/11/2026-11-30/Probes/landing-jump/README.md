# Why a landing on the 2D map ends with a jump

This is a historical record of 2026-11-30, not a current document. A builder measured it for the root between 17:05 and 17:45 UTC, on a worktree's build of `fe239cec4`, after the first motion sheets ([main over mend](../../Screenshots/main-over-mend/README.md)) showed the landing ending in one late picture with no move. The motion sheet is `npm run motion:sheet` ([its section in internal tooling](../../../../../../../.mdmd/layer-2/internal-tooling.mdmd.md#motion-sheet)); the owner asked for it at [Turn 1](../../2026-11-30.1.record.md#turn-1).

## What was found, in short

- **It is not a second render.** The picture is laid out once in the whole landing. No card moves or changes size at the jump.
- **It is the change of look at rest.** The map draws text at three zoom "looks": *reading*, *connections* and *overview*. The default Arrival setting is *Look After*: the map keeps the reading look through the 0.7 s ease back to the neighbours, then switches to the connections look once the camera stops.
- **The switch has a 160 ms cross-fade, and nobody sees it.** The fade is ended by a 200 ms timer. That timer starts inside the switch's own long task, so it fires before the browser has shown a single picture of the new look. The switch and its fade's end then cost the page's thread about 1.1 to 1.3 s with nothing presented.
- **What a person sees.** The ease comes to rest with small grey prose on every card. Nothing changes for about 1.2 s. Then the bold connections-look names stand there all at once, over the old prose, which fades out in the next 3 to 6 pictures.
- **Search on.** The same thing happens. About 1.2 s after the jump's picture, the continuing search's first step after the ease adopts a new arrangement. That one *is* drawn as a move, in 3 pictures, with cards travelling up to about 300 px.

## The probe

[`landing-jump.mts`](landing-jump.mts) opens the motion sheet's `landing` scenario cold. The scenario is the link that retains `packages/engine/src/live-docs/graph.ts` and `packages/explorer/src/shared/staticBuilder.ts`. The probe serves `dist/explorer` on a private port (47831) and uses the browser suite's launch options, at 1800 by 1100 like the sheet.

On one clock, the page's `performance.now()`, it records:

- every frame the page is given, with the drawn boxes of the first dozen cards and the camera's transform;
- every change to the map container's and the picture root's attributes, as the frames saw them;
- the long tasks;
- the pictures the browser presented (the screencast, as the sheet takes them);
- the page's own console lines that begin `[probe]`, with stacks mapped through the bundle's source map;
- a CPU profile of the whole landing (DevTools protocol, 500 µs sampling).

The profile is put on the page's clock by a marker. The probe's page hook runs a 25 ms busy loop named `__probeAlignMarker` and notes when it began. The first profile sample inside that loop fixes the offset between the two clocks. The samples inside each long task are then named through the source map.

Run it from the repository's root, after `npm run build` and `npm run live-docs:visualize`, through the lane:

```bash
node scripts/browser-lane.mjs --label landing -- npx tsx --tsconfig ./tsconfig.base.json \
  AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/landing-jump/landing-jump.mts \
  --search off --runs 5 --profile --pictures <scratch folder> --out <scratch file.json>
```

**The temporary logging.** The runs below were made on a build that carried four temporary `console.debug("[probe] …")` lines: at `render()` in `controller.ts`, and at the end of `renderBranches`, at the top of `refreshReadingGeometry` and at the top of `showScene` in `branch-renderer.ts`. They ran a handful of times per landing. They were then removed by hand, and the motion sheets were drawn on a clean rebuild.

The printed outputs are [`printed-search-off.txt`](printed-search-off.txt) and [`printed-search-on.txt`](printed-search-on.txt). The search-on file is trimmed: it leaves out the profile tables of long tasks starting after 10 s, and says so at its top. A real-clock sheet that shows the jump, with its log, is [`landing.real.search-off.png`](landing.real.search-off.png) / [`.json`](landing.real.search-off.json): the fifth search-off sheet below.

## How often

**Probe, search off.** Five runs at about 17:20 UTC, machine load 1.5 to 1.9, CPU profile and screencast on. Five of five show the jump.

| Run | Ease's last new picture | Next new picture | Gap | Long tasks between (start+length, ms) |
| ---: | ---: | ---: | ---: | --- |
| 1 | 6,151 | 7,218 | 1,067 | 5,934+638, 6,572+123, 6,696+149, 6,845+392 |
| 2 | 6,410 | 7,777 | about 1,370 | 6,248+792, 7,040+123, 7,164+177, 7,341+467 |
| 3 | 6,303 | 7,457 | about 1,150 | 6,162+628, 6,790+119, 6,910+170, 7,080+393 |
| 4 | 6,414 | 7,575 | 1,162 | 6,231+672, 6,903+125, 7,029+152, 7,181+417 |
| 5 | 6,406 | 7,619 | about 1,210 | 6,235+676, 6,912+137, 7,050+157, 7,207+434 |

Times are ms from the page's start. "About" marks a gap measured from an unchanged picture the screencast sent in between.

**Probe, search on.** Five runs, load 1.8 to 2.4. Five of five show the same gap before the new look, from about 0.75 to 1.2 s. The continuing search had adopted one or two pictures before the ease, and adopted 10 or 11 more over the 18 s after it. Each was drawn as a move (`data-moving` true) in about 3 pictures, 100 ms apart.

The first adoption after the ease moved cards about 1.2 to 1.9 s after the jump (in runs 1 and 3, its first moving picture came 1.2 and 1.3 s after the jump's picture):

- runs 1, 3 and 5: the first dozen cards moved up to 298, 308 and 304 px;
- run 4: up to 85 px;
- run 2: under 20 px.

Each adoption is preceded by a 0.6 to 1.0 s task of the search's own: `searchStep` in `branch-renderer.ts`, measuring the page through `card-reading.ts`.

**Motion sheets, search off** (`npm run motion:sheet -- --only landing --clock real --search off`). Five sheets, loads 1.3 to 3.0. The first was drawn on the build with the temporary logging, the other four on the clean rebuild.

- **Three show the late picture**, at 7,805, 6,852 and 6,564 ms from the act, after gaps of 1,404, 1,126 and 1,091 ms.
- **Two show nothing after the ease** (`off2`, `off3`). Their logs hold the same four long tasks after the ease (5,958+600 … 6,862+355 and 6,223+562 … 7,090+352).
- **The two blank sheets are misses, not landings without the jump.** The capture ends ("still") once no picture has come for 800 ms and the page answers that it is at rest. That answer waits for the page's thread, so it comes back as the last of the four tasks ends. The screencast is then stopped, racing the one picture those tasks produce. The late picture comes 1.1 to 1.4 s after the one before it, longer than the 800 ms quiet.
- **This explains the day's "three of four".** The probe, which waits five quiet seconds, saw the jump in ten landings of ten.
- **Worth a mend in `scripts/motion-sheet/real-clock.ts`** (not done here): keep the screencast one more quiet period after the page says it is at rest.

**Motion sheets, search on**: see the section at the end.

## The cause, with its evidence

### No second render

The temporary logging printed exactly one `render()` in each of the ten probe landings, at about 0.5 to 0.7 s. Its stack runs `startExplorer` → `renderCurrentView` → `localView.render`.

Each landing also printed one `renderBranches`, which runs one `showScene`, with `previous=false moveMs=0`: the first picture, which has nothing to move from. No later line came. `refreshReadingGeometry` was never called.

The overview's files-only form is not involved. The look goes from reading to connections, and `data-overview-files` is never set.

### Nothing moves at the jump

The first dozen cards' drawn boxes are read in every frame. During the ease all twelve move and shrink with the camera. In the frame that first carries the connections look, **no card resized, and none moved more than 1 px**:

- in runs 1 and 5 of the search-off file, 10 of the 12 shifted by at most 1 px (the camera's last step);
- in runs 2 to 4, none moved at all.

No frame after it moves a card. The sheet's own tracked cards agree: in `off1`, `graph.ts` stands at [532.6, 336.6, 154.7 × 406.8] from the ease's last frame through the frames after the jump.

What changes is inside the cards:

- the file names, held in the reading look at a small size, grow to the connections look's bold names;
- the descriptions shrink to one line;
- the symbol rows' names grow;
- the directory handles' paths are cut afresh.

At the sheet's thumbnail size this reads as a new arrangement.

### The attribute changes, and their times

These are from run 1 of the search-off file. Every run is the same up to the clock.

| ms | What changes |
| ---: | --- |
| 488 | `data-arrival` settling, `data-look` reading, `data-camera` moving |
| 3,738 | `data-arrival` resting |
| 5,238 | `data-arrival` easing: the 0.7 s ease begins |
| ≈ 5,934 | The ease's last tick runs. The new state is first seen by the frame at 6,571, after the 638 ms task. |
| 6,571 | `data-arrival` gone, `data-camera` gone, `data-look` reading → connections, `data-lod` reading → far, `data-step` 0 gone, `data-look-from` reading, class `local-look-fading` added |
| 6,671 | class `local-look-fading` removed |
| 7,218 | The first presented picture since 6,151 |

### The four long tasks, named

From the CPU profile. Run 2 of the search-off file gives these numbers; every run has the same four, with the same functions.

1. **6,248 ms, 792 ms long: the switch of look.** The task is the arrival's last animation frame: `tick` inside `beginArrival`, `controller.ts`.
   - The pose comes out `done`, and `tick` calls `releaseLook`. That clears `heldLook` and calls `updateMapTransform` → `applyLevelOfDetail`.
   - `applyLevelOfDetail` writes `data-look="connections"` and calls `morphLook`. `morphLook` adds `local-look-fading` and sets the 200 ms timer. `applyLevelOfDetail` then calls `syncHandleParents` (`branch-renderer.ts`).
   - `syncHandleParents` → `parentFit` reads `getComputedStyle(row).width` and `offsetWidth` on the first directory label. That forces the browser to restyle and lay out the whole map in the new look, there and then: **563 ms of self time in `parentFit`**.
   - The rest is `drawConnections` (57 ms) and the frame's own work. The removal of `data-camera` in the same tick also ends the compositor layer that carried the moving camera, so the next paint draws the whole map afresh at its resting scale.
2. **7,040 ms, 123 ms: two frame callbacks the switch scheduled.**
   - The ladder's redraw of the wires, at their new dots: `applyLevelOfDetail`'s `requestAnimationFrame` → `drawConnections`.
   - The prose hidden for the far look: `updateMapTransform`'s `readingFrame` → `card-reading.ts` `updatePresentation`.
   - Plus the legend's own update.
3. **7,164 ms, 177 ms: the cross-fade's end.** `morphLook`'s 200 ms timer removes `local-look-fading` and calls `drawConnections`. Removing the class invalidates the style of every card. `drawConnections` → `measureLayoutExtents` → `withTransformReset` then reads the layout and forces that restyle: **117 ms**.
4. **7,341 ms, 467 ms: the browser's own frame.** 463 ms of `(program)` with no script on the stack: the style, layout and paint of the frame, painted without a graphics card in this suite's browser. The first picture since the ease comes when it ends: 7,777 ms (screencast clock, about 30 ms off the page's).

### Why no move is drawn

- **The change is not a move of cards,** so nothing in `startMove` or `showScene` is involved. Its only motion is the look's cross-fade: the 160 ms CSS animations in `reading.css` under `.local-look-fading`.
- **The class is set in task 1 and taken off by a timer of 200 ms of wall clock, started in task 1.** Task 1 runs 600 to 800 ms. The timer is due long before the task ends, and it fires in the first slot after it: tasks 2 and 3 run before the browser renders a frame.
- **By the first presented picture, the class is gone.** The whole fade lies inside the 1.1 to 1.3 s in which nothing is presented. A person sees no fade.
- **What survives is the prose's own opacity fade** (about 150 ms, `local.css`). It runs after the class is gone, and gives the 3 to 6 pictures, 40 to 70 ms apart, that follow the jump. In the first of them the new names stand over the old grey prose, which is why the jump looks like a double exposure before it clears.

### Why it is a known shape

On 2026-11-21 the pull-back was measured and *Look After* was built ([arrival pull-back](../../../2026-11-21/Probes/arrival-pull-back/README.md)). That probe said its single change at rest would show as "the map holds still for half a second and the names cross-fade up to their connections size". On this repository's landing the stillness is 1.1 to 1.3 s on this machine, and the cross-fade is not seen. The same record measured that about 78 % of a look change's restyle belongs to cards outside the window.

## What a mend could show a person

None of these was built here. Another builder holds `packages/explorer/src/client/views/localView/**` this hour.

1. **Let the cross-fade be seen: the smallest mend of what was asked about, "no move between".**
   - *The change:* `morphLook` in `controller.ts` starts its 200 ms clock at the first animation frame after the change, not at the change. One `requestAnimationFrame` around the existing `setTimeout`, or the timer replaced by the names' `animationend`.
   - *What a person would see:* the same stillness of about 1 s after the ease, then the names growing from their held reading size and the descriptions fading over 160 ms, in the pictures the machine gives (here 40 to 70 ms apart, so 3 or 4), then at rest. The change is explained by motion instead of popping in.
   - *Its cost:* the class's removal still restyles the whole map (task 3, 120 to 180 ms), now after the fade. A short second hitch at the fade's end is likely. That is a prediction, not a measurement.
   - *What could break:*
     - The *Look Before* lead in `beginArrival` waits for the class to go (`arrival.faded` / `arrival.cleared`), so it would lengthen by the time to the first presented frame.
     - `tests/e2e/still-picture.ts` and `look-change-cost.spec.ts` wait on the class, and would wait a little longer.
     - The stepped clock of the motion sheet drives `requestAnimationFrame` itself, which suits this form.
2. **Shorten the stillness.** It is three whole-map restyles and one paint. Two are forced by script.
   - *(a)* `syncHandleParents` inside `applyLevelOfDetail` forces the look's restyle synchronously in the arrival's tick (370 to 560 ms here). Running it in the frame after, or only when a handle's held scale changes, would let the browser do that restyle once, in its own frame. It would not remove the restyle.
   - *(b)* The fade's end restyles everything again. Keeping `local-look-fading` until the next change, as `data-look-from` already is kept (the 2026-11-19 lesson in `morphLook`'s comment), would remove that pass. It needs a study first: some rules under the class set more than animations (the held file name's `::before` / `::after` and `overflow`).
   - *(c)* The 2026-11-21 recommendation, `content-visibility: auto` held through the arrival, would take the unseen cards' 78 % out of every restyle. It is untried.
   - *What a person would see:* the same pop, sooner. On this machine perhaps 0.5 s instead of 1.2 s, if (a) and (b) each save what they cost here. That is an estimate.
3. **Change the look while the picture is still, before the ease: the existing *Look Before* value of the Arrival lever.**
   - *What a person would see:* at reading size the names swell and the prose goes, then the camera eases with the connections look throughout. The 2026-11-21 record measured the ease after it as smooth on full hardware.
   - It is the owner's choice already on file, not a mend, and it costs the swell over words the person may be reading.

**My recommendation.** Mend 1 removes what the brief asked about: a change of look shown without its motion. It touches one function and one timer. Mend 2(a) is the next cheapest cut of the stillness. 2(c) is the lever with the most in it.

## Search on: what follows the jump

With the continuing search on, as the owner's page runs by default, the search pauses while the arrival eases (`isArrivalEasing` stops its resumption). The arrival's end resumes it. Its first step after the ease runs a 0.7 to 1.0 s task (`searchStep` → `measure` in `branch-renderer.ts` and `card-reading.ts`). In three of five landings that step adopts an arrangement that moves the first dozen cards by about 300 px, drawn as the 450 ms move in about 3 pictures. Steps of the same kind follow every 1.3 to 2 s for about 18 s, each moving cards a few pixels.

So on the owner's page, a landing ends with:

1. the unseen look change;
2. about a second of stillness;
3. a stuttering re-arrangement;
4. a long tail of small ones.

The tail belongs with the search's cost, not with this fault.

## Motion sheets, search on

Five sheets were drawn with `--search on` on the clean rebuild, at about 17:40 UTC, load 2.1 to 2.8. **All five show the late picture after the ease.** The gaps after the ease's last new picture were 1,212, 1,237, 1,145, 1,195 and 1,033 ms.

Each sheet then shows ten more gaps of 0.7 to 1.3 s over the next 17 s, one for each step of the continuing search, and a last gap of 3.0 to 3.9 s before the final picture at 22.9 to 24.8 s. These sheets ran until the search settled, so none ended before the late picture.
