# Opening a folder and following a wire

In 2D Flow, start on `packages/engine/src/live-docs/pathfind.ts` at reading size. Search for `live-docs/history` and choose the engine folder. The [first and last frames](ends.jpg) show the original above and the change below. In the original, the top of the title on the starting card already jumped from y=95 to −825 by the first frame. A second jump came when a worker changed the folder from nine to thirteen columns. The camera held the folder after its label had already moved up 42 px. That left the label behind the search bar, at y=25 with the view starting at 50.

The [comparison](motion.jpg) shows 192, 288, 448 and 560 ms after choosing the folder. The rows below are in the same order. A fifth run in [the measurements](motion.tsv) moves the arriving card with its folder but starts the pan late.

| Change | Final label y | Frames with ≤5% card area | Largest vertical gap from label top to first card top |
| --- | ---: | ---: | ---: |
| Original | 25 | 13 | 102 px |
| Move the folder outline from the first frame | 67 | 11 | 980 px |
| Also pan during the opening | 67 | 0 | 980 px |
| Also keep the arriving first card under the name | 67 | 0 | 60 px |

In the last row I can follow the folder into the upper left and see its first card as the other files move away. The old cards and wires still cross in front of it. The folder starts too small to contain the new card, which is fading in. From 240 ms onward, all four points 2 px inside the corners of `summary.ts` stay inside the outline, including while the worker moves the rest of the picture.

## The edge button

At 1080 × 800, press the wire from `pathfind.ts` to `graph.ts` around (303, 570). [Before](wire-before.jpg) the panel covers the name. [After](wire-after.jpg) the panel sits below the pointer, and the other file's edge button lies above it. Moving the panel alone covered that button.

| Width | Title button x | Actual name x | Panel x | Panel y before → after |
| ---: | --- | --- | --- | --- |
| 1080 | 444–898 | 444–510 | 273–614 | 62–163 → 590–691 |
| 1280 | 544–998 | 544–610 | 927–1268 | 62–163 → 449–550 |
| 1440 | 624–1078 | 624–690 | 1087–1428 | 449–550 → 449–550 |

Title buttons occupy y=95–115 at all three widths. At 1280 the panel overlapped only the far end of the button. At 1080 the edge button moved from y=593–619 to 521–547 once it took the panel into account.

After rescanning 1,993 files, the 1080 px test could no longer find a point to press on the wire. It sampled eleven fractions up to 90% along each line. Sampling every 3 px with the same clearances found three reachable references. Pressing each point below opened the matching parameter and showed the edge button for `graph.ts`. The test now walks from the middle of the line towards both ends in steps of at most 6 px and requires the source to be the selected file.

| Parameter on `pathfind.ts` | Type in `graph.ts` | Clear samples | Point pressed | Distance along wire |
| --- | --- | ---: | --- | ---: |
| `isEntry` · file | GraphFile | 33 | 385, 372 | 96% |
| `getNeighbors` · graph | LiveDocGraph | 49 | 379, 346 | 95% |
| `searchSymbolPath` · graph | LiveDocGraph | 33 | 384, 438 | 96% |

## Method

Chromium with the same 1,991-file Explorer data throughout, from the interrupted gate at `3c1d3492b`. SHA-256 of the served `explorer-data.json` was `b6a0b2e9920379ba5332e48e33bda5619fb8e8dfc9443548e937aa52fa4564ff`. The [camera case](../../../../../../../tests/e2e/camera-intent.spec.ts) uses reading size, every connected file a card and zero local search starts. At 1280 × 800 the [stepped clock](../../../../../../../scripts/motion-sheet/stepped-clock.ts) advanced 16 ms per sample. Card area is the sum of card rectangles clipped to the visible map (261,50)–(1280,730) as a percentage of that frame. It can count overlaps and transparent cards, so compare the pictures too. The [wire audit](../../../../../../../tests/e2e/wire-answers.spec.ts) uses reading size, zero search starts and direction marks against the wires. Both tests use the current scan, so the layout can change.
