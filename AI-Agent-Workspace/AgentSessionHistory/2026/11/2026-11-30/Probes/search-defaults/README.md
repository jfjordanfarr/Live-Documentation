# Eight starts before the picture and a least gain of 0.1: the defaults measured

_A historical record of 2026-11-30, not a current document. A builder measured it for the root between 22:15 and 23:30 UTC, after the owner's decision at 22:20 UTC ("Yes, make 8 and 0.1 the defaults", [Turn 4 of the day's record](../../2026-11-30.1.record.md#turn-4)). Everything was run in the browser suite's headless Chromium through the browser lane, on a worktree's build of `d831443fd` (before) and of the same commit with the two defaults changed (after), with two or three other builders' runs on the machine; every run carries the machine's one-minute load. The measurement that led to the decision is [the search's steps](../search-steps/README.md)._

## In short

- **After a landing, an Open and a Pin, no card moves once the picture is shown.** At the new defaults the search adopted nothing after the picture in any of eight landings, eight Opens and three Pins; the only move is the press's own. It still runs its trials (80 a landing) and settles. The build before, at two starts and no least gain, adopted twelve pictures after every landing (one of 7,818 px, seed 3), fourteen after every Open (one of 1,314 px, seed 7) and seven after every Pin (up to 280 px).
- **The map is at rest for good about 6 s after the picture where it took 16 to 18.** Interleaved with the build before at like loads: 5.7 to 5.8 s after a landing's first picture (16.1 to 18.0 before), 5.7 to 5.9 s after an Open's press (16.3 to 16.4), 10.1 to 10.3 s after a Pin's press (16.5 to 17.3).
- **The wait before the picture is 0.2 to 0.6 s longer**, interleaved: a landing's first picture at 3.06 to 3.21 s against 2.48 to 2.85; an Open's press task 2.30 to 2.34 s against 1.72 to 1.80; a Pin's 2.69 to 2.80 s against 2.23 to 2.34.
- **The settled price is dearer**, as measured before the decision: 2,363,535 against 2,360,535 on the landing (0.13 %), 2,565,622 against 2,562,854 after the Open (0.11 %), 4,250,009 against 4,247,954 after the Pin (0.05 %).
- **Over the other pictures** the search adopts nothing after the picture but on the estate sample: two moves there, the larger a gain of 0.19 % with cards moving up to 71 px, where the build before made three.
- **The landing's sheet, looked at:** the cards stand at about 4.3 s from the load; the cells marked moved from 6.0 to 6.7 s are the camera's ease back from reading size, cards coming into view (the page's own record says no move ran); the look changes to connections at about 8.15 s; after that nothing changes. The sheet's log says "no move".

## How each measurement is run

From the repository's root, after `npm run build`, `npm run live-docs:visualize` and `npm run e2e:bundles`. The build before the change was copied whole (`dist/explorer`, its data included) to a scratch folder before the defaults were changed, and served from there; the build after is `dist/explorer`. The two data files differ by the Live Docs of the files the change touched.

- **The first picture and the press's task**: [`search-steps.mts`](../search-steps/search-steps.mts) with no tuning given, so the page's own defaults: `--scenario landing` (the link that retains `graph.ts` and `staticBuilder.ts`, opened cold; the first picture is the first frame with a card, from the load), `--scenario open` (that page at rest, held at reading size, then Open on `packages/engine/src/live-docs`; the press's task is the long task the press ran in) and `--scenario pin` (then Pin on `document.ts`), `--site <build>`, through the lane: `node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/search-steps/search-steps.mts --scenario landing --runs 5 --site <build>`.
- **Interleaved**: one hold running the two builds in turn, one run each, three rounds (two for the Pin), so that the two meet the same load.
- **The sheets**: `npm run motion:sheet -- --only landing,open-directory --clock real --search on --out <this folder>/sheets`, no other option, so the page's defaults. In [`sheets/`](sheets/): `landing.real.search.png` and `open-directory.real.search.png`, their logs (`.json`) and `numbers.json`.
- **Other pictures**: `search-steps.mts --scenario one|dir-grid|estate|tidepool|rosetta|pin --runs 1`, the after build, one hold.

## The landing of the two retained files

Five runs each, the after runs at a higher load than the before:

| Build | Load | First picture (ms) | Page's layout (ms) | At rest after it (s) | Long tasks over 200 ms after it | Adoptions; moving a card | Settles at |
| --- | --- | --- | --- | --- | --- | --- | ---: |
| before | 4.0, 3.6, 3.6, 3.0, 2.9 | 3256, 3265, 2800, 3099, 2816 | 1816, 1940, 1611, 1836, 1635 | 17.9, 16.9, 17.9, 17.2, 16.8 | 16, 9, 15, 12, 12 | 12; 9 (largest 7,818 px, seed 3, 22.8 %) | 2,360,535 |
| after | 4.3, 4.1, 4.2, 4.9, 5.4 | 3464, 3899, 4147, 5536, 4591 | 2008, 2375, 2508, 3527, 2799 | 7.2, 7.3, 8.2, 9.4, 9.6 | 5, 4, 5, 4, 5 | 0 | 2,363,535 |

Interleaved, before then after in each round:

| Round | Before: load, first picture, layout, at rest | After: load, first picture, layout, at rest |
| --- | --- | --- |
| 1 | 1.3, 2481 ms, 1415 ms, 16.1 s | 1.3, 3124 ms, 1927 ms, 5.7 s |
| 2 | 1.6, 2538 ms, 1430 ms, 18.0 s | 2.7, 3206 ms, 1966 ms, 5.8 s |
| 3 | 2.6, 2846 ms, 1612 ms, 17.1 s | 2.3, 3064 ms, 1869 ms, 5.8 s |

So the six seeds more cost about 0.4 to 0.5 s of the page's layout on this picture, and the first picture comes 0.2 to 0.6 s later. What is left over 200 ms after it at the new defaults is the arrival's frame (about 0.55 to 0.6 s), the look's change and its neighbours (0.5 to 0.9 s): none of them the search's.

## The Open of `packages/engine/src/live-docs`

Five runs each:

| Build | Load | Press's task (ms) | Page's layout (ms) | At rest after the press (s) | Long tasks over 200 ms after it | Moves after the press's own | Settles at |
| --- | --- | --- | --- | --- | --- | --- | ---: |
| before | 2.4, 1.9, 2.1, 3.9, 4.1 | 1804, 1872, 1848, 2193, 2054 | 1317, 1390, 1323, 1572, 1416 | 16.5, 16.7, 22.7, 19.7, 17.7 | 2, 2, 19, 15, 6 | 14 adoptions, 10 moving a card (largest 1,314 px, seed 7, 0.42 %) | 2,562,854 |
| after | 5.5, 5.2, 4.5, 3.8, 3.2 | 3758, 2333, 2287, 2733, 2374 | 2925, 1829, 1777, 2164, 1859 | 7.7, 5.7, 5.6, 6.4, 5.7 | 2, 0, 0, 0, 0 | none | 2,565,622 |

The press's own move at the new defaults: 1,492 px in the picture, 57 of 101 cards (1,374 px before, since it starts from another picture). Interleaved: before 1802, 1720, 1748 ms (loads 2.7, 1.9, 2.5), at rest 16.3, 16.3, 16.4 s; after 2304, 2335, 2296 ms (loads 2.3, 2.6, 2.0), at rest 5.7, 5.7, 5.9 s.

## The Pin after Open

Interleaved, two rounds: before 2234 and 2340 ms (loads 1.9 and 1.6), page's layout 1607 and 1685 ms, at rest 17.3 and 16.5 s after the press, seven adoptions after the Pin's own move (cards moving 61, 61, 27, 0, 51, 125, 280 px); after 2797 and 2693 ms (loads 2.0 and 2.6), layout 2105 and 2072 ms, at rest 10.3 and 10.1 s, no adoption. The Pin's own move is the same in both: 5,513 px in the picture, 101 of 119 cards.

A first run of the Pin at the new defaults, in the hold of the other pictures at load 4.7, gave a press's task of 12.1 s (layout 9.4 s). It was not seen again in two interleaved runs at loads 2.0 and 2.6, and the Pin's starts after the first are priced from the page's kept answers, as every start is since that morning; it is taken for the machine's load at that moment, not established.

## The other pictures at the new defaults

One run each, after build, loads 3.2 to 5.1; "before" from [the search's steps](../search-steps/README.md#a-third-cadence-the-improvement-found-before-the-first-picture-the-second-round-2020-to-2125-utc), one run each at the old defaults:

| Picture | Adoptions after the picture, before | After | Largest move after |
| --- | --- | --- | --- |
| `graph.ts` alone | 3 (largest gain 0.03 %, 261 px) | 0 | none |
| `live-docs` by `dir=` | 0 | 0 | none |
| the estate sample | 3 (largest gain 0.19 %, up to 71 px) | 2 (each at least 0.1 %, the larger 0.19 %; moves of 3 px and 71 px, 1 and 15 of 20 cards) | 71 px |
| tidepool | 0 | 0 | none |
| Rosetta in TypeScript | 0 | 0 | none |
| Pin after Open | 7 (largest gain 0.02 %, up to 280 px) | 0 | none (the Pin's own move only) |

## The browser cases

Run at two workers through the lane on the after build: `first-draw-pricing`, `search-adoption-pricing`, `layout-lab`, `local-map-search`, `camera-intent`, `explorer-navigation`, `flow-directory-trial` and `design-audit`, 82 cases, 79 passed in 10.4 minutes. The three red:

- `search-adoption-pricing`'s two cases on this repository's map: "the search adopted a picture with the oracle on", the record null. At the new defaults the search adopts nothing on these two pictures, at either look or after any press, so the oracle had nothing to compare. The cases now ask for the search as it was (`orderStarts: 2, searchLeastGain: 0`), which adopts by the same code; the estate's case keeps the defaults and passed.
- `explorer-navigation`'s case tagged `@alone`, "a bundle whose docs declare one entry point lands on it": `.local-placed` not visible within 5 s, at two workers, where the tag says it is run alone.

Not run by this builder, the lane being taken by three other builders' queues from 23:10 UTC: `search-adoption-pricing`'s two repository cases with the search as it was (expected: the one-file case green and the two-file case red as it was on `d831443fd`, pins a pixel off after a change of look, which another builder is mending); `explorer-navigation` alone at one worker; every other spec that draws the 2D map (the seventeen other `local-map-*` files, and among others `still-picture`, `overview-files`, `wire-answers`, `card-reading`, `closed-directory-looks`, `zoom-looks`, `way-down`, `search-bar`, `tuning`, `tuning-reset`, `return-cost`, `inspection`). The whole suite takes the page's default starts, since only `searchStarts: 0` is seeded, so any case may meet a different first picture.
