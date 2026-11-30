# The 2D map's first draw priced from one measurement: the instruments and what they found

_A historical record of 2026-11-30, not a current document. It measures the Explorer built from the commits of that day's cost builder on the development machine, in the suite's headless Chromium, through the browser lane; every timing carries the machine's one-minute load as the lane found it, which another builder's runs raised at times. It is the evidence under the change that measures the 2D Local Map's page once a render and prices the order step's other starts from that measurement, and under the snap of the card reading's rooms to the layout grid ([the day's first turn](../../2026-11-30.1.record.md#turn-1))._

## The instruments

All three run from the repository's root after `npm run build` and `npm run e2e:bundles`, through the browser lane:

```bash
node scripts/browser-lane.mjs --label <who> -- npx tsx --tsconfig ./tsconfig.base.json AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-30/Probes/first-draw-pricing/<instrument> <arguments>
```

- [picture-record.mts](picture-record.mts) `<out folder> <scenario...|all>` records settled pictures as data. A record holds, per settled picture, the scenario instrument's reading (`tests/e2e/scenarios/instrument.ts`: every card's box, dot, sampled wire and name in screen pixels) and what the page wrote: every wrapper's, card's and row's style, every wire's and membrane's path, every band, label and lane, and the root's record of the start it chose with its price and signals. Its 21 scenarios are seven pictures at the three zoom looks: this repository's map with `graph.ts` and `staticBuilder.ts` retained, read settled and after `live-docs` is opened, `document.ts` pinned and `live-docs` closed (`two`); `graph.ts` landed on (`landing`); `live-docs` given by `dir=` in the folder grid and in Flow; the estate sample's five files; the tidepool and Rosetta TypeScript samples' roots. That is 30 settled pictures. The records are tens of megabytes and are not committed. Hold the lane's five-minute cap by recording the three `two` scenarios in one hold and the other eighteen in another.
- [compare.mjs](compare.mjs) `<folder A> <folder B> [scenario...]` compares two folders of records value for value: written values (styles with their declarations sorted, paths, bands, the root's record) and screen readings, the largest numeric difference of each.
- [press-time.mts](press-time.mts) times Open, Pin, Unpin and Close on the two-file picture, three rounds, and the longest task of landing on `graph.ts` as the one declared entry among its 59 neighbours, three loads. It extends the root's [move-seen probe](../move-seen/README.md) and the [landing-time probe](../../../2026-11-29/Probes/landing-time/README.md).
- [profile.mts](profile.mts) `<press...>` profiles presses on the two-file picture and prints the time by original function through the bundle's source map; `open-frames` and `close-frames` profile only the move's frames after the press's task.

## What was found

### The first draw priced from one measurement (the builder's first round)

The oracle `tests/e2e/first-draw-pricing.spec.ts` laid every start of every render out both ways, measured on the page and priced from the kept answers: 62 renders, 221 starts, 9,505 card layouts and 43,305 wires on this repository's map and three samples at the three looks, no difference; it failed on every start when one kept height was made a pixel taller. The press's task on the two-file picture, three rounds each, in milliseconds (the round-one timer was a copy of the move-seen probe with the Pin added; `press-time.mts` is its committed form):

| Press | Before (load 1.5 to 1.9) | After (load 1.9 to 2.6) |
| --- | --- | --- |
| Open | 4295, 3569, 3278 | 2006, 1596, 1633 |
| Pin | 5039, 4630, 5001 | 2233, 2731, 2422 |
| Unpin | 3470, 3440, 4396 | 1845, 1746, 1574 |
| Close | 3340, 3032, 2971 | 1484, 1490, 1231 |

The page's own layout time (`data-layout-ms`) fell from 2583 to 4376 ms to 885 to 1813 ms. Landing on one entry: the longest task from 2274, 2211, 2530 ms (load 1.5 to 1.6) to 1464, 1519, 1474 ms (load 1.7 to 2.0). `local-map-directories.spec.ts`: its encasing cases from 26.5 s (Flow) and 21.9 s (grid) to 15.0 and 13.9 s of their half minute, the whole file from 2.7 to 2.0 minutes (load about 2 to 3).

The settled pictures before and after were not the same to the digit: the card reading's rooms (a row's line height in its third decimal, two name widths in their first) and the wires' ends differed by under a hundredth of a pixel, after presses.

### The card reading's rooms put on the layout grid (the second round)

- **Were the raw readings on the grid?** The card reading's every length read through the camera, recorded on the mended build over the 30 settled pictures before the snap (with the `two-overview` scenario recorded again alone after the lane's cap cut it at a load of 22), stood from its nearest sixty-fourth of a pixel by at most: the file name's place in its card 0.19 of a unit (3.0 thousandths of a pixel), a row's top in its card 0.18, a row's line height 0.17, a dot's laid-out top 0.16, the name's top 0.14, the wrapper's top 0.13, More's top 0.11, the text ranges' widths 0.008, the dots' edges 0.009, the name's left 0.009, the label's width 0.010. None near a half: the snap removes noise only.
- **Determinism.** The snapped, mended build recorded twice: every written value the same but the wires' ends, which differed in 1,686 path values on four pictures, all at the overview look or arrived at by the overview's zoom (`landing-overview`, `two-overview` before and after its presses). The wires' ends are read by `createAnchorMeasurer` in `connections.ts` through the camera and are not on the grid (below).
- **Equality.** The unmended rendering with the snap (commit `0f3b8aa96` with the snap picked onto it, and the clamped cubic, on a branch since deleted) against the mended, snapped build: every written value the same but the wires' ends and one directory label's `--cells-words` (130.438 against 123.203, `packages/explorer/src/client/views/localView`'s label, 15 pictures). That value is written by `writeHandleNeeds` in `branch-renderer.ts` once a label is filled, from the drawn width of the count's words; the unmended build of the first round wrote the value the mended one writes, the mended build gave 123.203 in three recordings and 130.438 with the closed-skin batching below on top of it, and the unmended build with the snap gave 130.438 with and without the clamped cubic. It takes one of two values by build, as a measurement made once at a moment that varies would; its cause is not established.
- **What the snap moved.** The mended build before and after the snap: on 11 pictures, besides the wires' ends, row values in their last written digit: a row's line height (485 rows, by 0.001 or 0.002), its fill heights (525, by 0.001), its even places (253, 0.00 against 0.01 or -0.00), two even heights (0.01) and 21 name widths written to a tenth (by 0.1 where the true width stood at a twentieth's edge).

### The wires' anchor measurer

`createAnchorMeasurer` reads each wire's end, the anchor's box and its card's, through the camera. Its raw readings on six scenarios (the two-file picture with its presses and the estate, at the three looks): at the reading look every one is on the grid to the digit, but the centre of a box of odd height, which stands on a half unit by its own arithmetic. At the connections look a dot is drawn shifted and scaled, and its drawn top and centre stand anywhere up to half a unit from the grid, as does its shift itself (0.34 of a unit): its place as drawn is not on the grid, and a snap of it would tip. At the overview look every reading, cards untransformed included, stands up to half a unit off (a card's left edge 0.39 of a unit): the camera's scale there multiplies the single-precision noise by its inverse. A snap at the measurer would tip there too.

### Mends measured and not kept

Reading every closed directory's box before drawing any skin left the settled record the same but saved nothing: the profile put `drawClosedSkins`'s time at 259 ms self against 253 to 293 ms for the box-by-box drawing. That time is the one layout of the whole page the first read after the card reading's writes forces, wherever that read stands. It was committed and reverted.

### The move's last frame

The frame that ended a move drew every wire for its eased pose and then, the move ended on the same pose, every wire again; each drawing about 45 to 60 ms of script on the two-file picture. The wires are now drawn once there. The settled record is the same in every written value but the wires' ends and the label's `--cells-words`, which this build wrote 130.438 again with nothing it reads changed: that value varies with the build's timing, not with its code.

## The press after the round (load 3.7 to 5.0, another builder's runs on the machine)

| Press | Round 1 | Round 2 | Round 3 |
| --- | ---: | ---: | ---: |
| Open | 2516 | 1993 | 2449 |
| Pin | 2817 | 3147 | 3126 |
| Unpin | 2152 | 3113 | 2473 |
| Close | 1903 | 2722 | 1728 |

Landing on one entry: 1855, 1442 and 1474 ms (load 3.7 to 4.3).
