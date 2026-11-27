# A card's backing marks: Edge and ring, and Rings beside it

Historical: pictures of 2026-11-27, taken by the card-marks builder for [Turn 4 of the day's record](../../2026-11-27.1.record.md#turn-4), where the owner chose the root's form C and asked to see B beside it. They show the product as built in this work, on this repository's own bundle and the history sample, at 1600 × 1000 (the history at 1400 × 900), one device pixel to a CSS pixel. Each choice is the one a viewer's saved tuning holds (Tuning → 2D Layout → Backing Marks). The script is [capture.mjs](capture.mjs), run through the browser lane after `npm run build` and `npm run e2e:bundles`; what it measured is in [measurements.txt](measurements.txt). The grid's crop is the one of [the root's sheets](../../Probes/glows-and-zero-hops/README.md).

The pictures and the measurements were retaken the same day after the root's review, which found that the ring was not held far out while the edge was (see [the mend](#the-mend-the-two-marks-as-equals-at-every-look) below). Every picture here shows the mended product.

What was built:

- **Edge and ring**, the default. The ring outside the card is the tests' alone, with its wash and glow, and its line is 2 px of `--has-tests-line` (the tests' colour at 0.8). The card's own edge is the documentation's alone: 2 px of `hasDocs.mark` over the card's border, with no halo, wash or glow. A card with both wears both. Both lines are held at the look's control scale and are equally strong.
- **Rings (a trial).** A card with one kind of backing wears that kind's ring, held as the tests' ring is, with its wash and glow, and its border in that kind's colour. A card with both wears two rings, the tests' inside and the documentation's outside, with one glow round the whole. Measured from the card's own edge, their 2 px lines stand at 2 to 4 and 6 to 8 px at reading size. The root's sketch had put them 4 to 6 and 10 to 12 px out; at the folder grid's least gap between stacked cards, 23.7 px, two such cards' outer rings then met. Now 7.7 px of map stays between them, and the rings stay inside the outline a directory keeps round its cards. The grid's gaps were not changed.
- *Correction:* before the mend, this README and the design system said "9 px out" and "5.7 px". Those figures measured a ring from the card's padding edge, one border inside its own edge. Measured from the card's own edge, the figures are 8 px and 7.7 px.

## The folder grid of `packages/explorer/src/client`

Thirty cards: 8 with both kinds of backing, 4 test-backed only, 6 documented only, 12 with neither.

| Picture | What I see, judged uncharitably |
| --- | --- |
| [Side by side at reading size](compare-reading.png) ([edge](grid-reading-edge.png), [rings](grid-reading-rings.png)) | **Edge and ring:** the green ring and the purple edge are now lines of one weight, so a card with both shows two equal frames, green outside and purple inside, with the wash between. Six cards lose a glow they had, so the grid is calmer than with the split halo. The ring is heavier than the 1 px ring at 0.45 the owner saw in the probe, so a test-backed card is louder at reading size than in the picture they chose from. A newcomer who has not read the legend may take the purple edge for a selection, but the subject's edge is silver (below), and no other card wears it. **Rings:** a card with both is the loudest thing in the grid, and both colours read. The green inner ring sits 2 px off the card and can pass for the card's own border. The two stacked pairs (`graph-helpers.ts` over `palette.ts`, `errors.ts` over `markdown.ts`) keep 7.7 px between their purple rings, but their glows meet in the gap, so the column reads as one long purple frame broken by a dark line. |
| [Side by side, four presses out](compare-zoomed.png) (the connections look) | **Edge and ring:** the edge and the ring are each 1.93 px on screen, the ring 1.45 px off the card. Both are crisp, and a test-backed card is as easy to find as a documented one; the haze of the first pictures is gone. **Rings:** a card with both shows two 1.45 px lines with 1.45 px of map between them, green inside and purple outside, so it reads as two rings. A lone documented ring is now a 1.93 px purple line where it was a 0.5 px glow, so that card reads as a purple frame of about the same weight as a card with both. The card with both is told apart by its two colours, not by its weight. |
| [Side by side, ten presses out](compare-farthest.png) (the overview's farthest press) | **Edge and ring:** both lines are 1.13 px on screen and equally strong. The green ring now reads as a line on `reading-state.ts`, `reader-links.ts` and `stored-scan.ts`, where it was a faint rim. On a card with both, the ring stands only 0.36 px off the purple edge, so the two meet in a green-and-purple frame. Each colour is still there, but they are no longer two separate rings. **Rings:** at the overview a card with both wears the same two marks as under Edge and ring (see the mend below), so the two choices look alike this far out. The only difference left is that a lone documented card wears a purple ring outside it rather than an edge. |
| [Hovering `palette.ts`, edge](grid-hover-edge.png), [rings](grid-hover-rings.png) | The card's hover in the folder grid (the hover that fades cards on this map) keeps the cards joined to it and fades 26 others. Every faded card with a mark has its ring and its edge at opacity 0 and its border back to a card's, under both choices ([measurements.txt](measurements.txt)). So no faded card outshines `palette.ts`. Under Rings, `palette.ts`'s own double ring is the only coloured frame left on the screen. |

## The documented subject (`palette.ts`, both kinds of backing)

| Picture | What I see |
| --- | --- |
| [Edge and ring, the card](subject-edge.png), [on its map](subject-map-edge.png) | From outside in: the green test ring and its wash, the selection's faint silver ring, the selection's solid silver 2 px border, then the purple 2 px edge just inside it. Each mark is its own colour and stands in its own place, and the selection looks the same as on any other subject. The fork decided: the selection keeps the card's border, its channel before this work, and the documentation's edge moves 1 px inward on the subject only, so that neither covers the other. The first alternative was the purple over the border with the selection as a ring outside it. That was rejected because a ring outside the card is the tests' mark under this choice, and because the selection would look different on documented subjects. Uncharitably, the silver and the purple are adjacent, so at a glance they read as one two-tone frame, and a reader must know the silver to separate them. **Under Moonlit Ink this fails:** the documentation's colour `#fef4e1` stands 6.5 (OKLab × 100) from the selection's `#dfe5ef`, so the two edges read as one white frame. Graphite Vivid stands 28.9 apart, Today 15.4 and Slate Structure 17.0. I did not change a palette. |
| [Rings, the card](subject-rings.png), [on its map](subject-map-rings.png) | The silver border and its faint ring, then the green ring, then the purple ring. The selection's ring and the tests' ring are 1 px apart, so the frame is busy. Each colour can still be read. |
| [A row's hover, edge](subject-row-hover-edge.png), [rings](subject-row-hover-rings.png) | Not what the brief asked for. On this map every card stands in the subject's own column, so a row's hover fades rows and wires and **no card**. The map had no returning lace, the other hover that fades cards here. The cards fading under a hover are therefore pictured in the grid (above). The marks are unchanged by the row's hover, as they should be. |

## The legend

| Picture | What I see |
| --- | --- |
| [Edge and ring](legend-edge.png) | Test-backed is a small card with a grey edge inside a 2 px green ring. Documented is a small card with a 2 px purple edge and no ring, so it looks smaller than the test sample, as the card does on the map. The words are unchanged. The tooltips now say "this green ring" and "marked in this purple", which are true under both choices. |
| [Rings](legend-rings.png) | As before today: each sample is a card in its colour inside a ring of its colour. No third row says "both": under Rings a card with both wears both samples' rings, which the two rows teach. |

## The history

| Picture | What I see |
| --- | --- |
| [Today's step of the history sample](history-today.png) | The brief asked for a step whose changed card is documented. The product cannot show one: a past moment draws no backing (no tests and no documentation, which are today's facts; `controller.ts` gives a moment's cards an empty `docBacking`), and at today's step, the last, the changed file `src/engine/model.ts` is not documented. Here `main.ts` is documented, test-backed and the subject, and it is drawn as above. |
| [Forced: `main.ts` drawn as changed](history-forced-documented-changed.png) | **Not the product's state:** the capture added the class a changed card wears, `is-history-changed`, to `main.ts` at today's step, to show the three marks together. From outside in: the green ring, the gold change rim and its glow, the selection's silver, then the purple edge. Nothing collides and each colour holds its place. The gold is the loudest, as the history's event should be. |

## The mend: the two marks as equals at every look

The root's review of the first pictures: the edge was held on screen but the ring was not, so far out a person saw which files are documented and could barely see which are tested. Now both lines are `--backing-line`, which is 2 px times the look's control scale, and the ring's line is drawn in `--has-tests-line`.

- **The colour.** I chose 0.8 for `--has-tests-line` because under Graphite Vivid it stands 3.82 to 1 against the wash inside it, and the edge stands 3.83 to 1 against the card. Under the other palettes, the tests' green at 0.8 stands 3.3 to 3.9 to 1 against its wash, while their documentation colours stand 6.1 to 14.9 to 1 against the card. So there the edge stays the stronger mark: those palettes' purples and creams are lighter than Graphite Vivid's.
- **The ring's place.** The ring ends 7 px outside the card. At the overview its held line would reach the card, so the ring ends 9.2 px out there and keeps 2.2 px of map between itself and the card.

Read from the page by [capture.mjs](capture.mjs) ([measurements.txt](measurements.txt)). The camera stood at scale 1, 0.482, 0.279 and 0.162 (reading size, then four, seven and ten presses out). Contrast is WCAG's ratio of the line against what it stands on.

| Look (press) | Edge: width on screen, contrast | Tests' ring: width on screen, contrast | Ring's distance from the card | Least room to the next card or closed directory | Least room to the directory's outline |
| --- | --- | --- | --- | --- | --- |
| Reading (0) | 2.00 px, 3.83 | 2.00 px, 3.82 | 5.0 px | 9.72 px (9.7 map) | 5.72 px (5.7 map) |
| Connections (4) | 1.93 px, 3.83 | 1.93 px, 3.82 | 1.45 px | 4.69 px (9.7 map) | 2.76 px (5.7 map) |
| Overview (7) | 1.95 px, 3.83 | 1.95 px, 3.82 | 0.61 px | 1.48 px (5.3 map) | 0.98 px (3.5 map) |
| Overview, farthest (10) | 1.13 px, 3.83 | 1.13 px, 3.82 | 0.36 px | 0.86 px (5.3 map) | 0.57 px (3.5 map) |

The room to the outline is measured to the outline's box, so it is a lower bound only where a card stands at that box's edge; an outline's inner corner was not measured.

**Rings.** The lone rings are held as the tests' ring is above. A lone documented ring's wash stays inside its line, so that its purple stands on the map at 4.07 to 1 rather than at 3.04 over its own wash. A card with both:

| Look (press) | Its two rings | Least room to the next card | Least room to the outline |
| --- | --- | --- | --- |
| Reading (0) | 2 px lines at 2 to 4 and 6 to 8 px from the card: 2.00 px each on screen, 2.00 px apart; contrast 3.82 (tests) and 4.07 (documentation) | 7.72 px (7.7 map) | 4.72 px (4.7 map) |
| Connections (4) | 3 px lines at 1 to 4 and 7 to 10 px of map: 1.45 px each on screen, 1.45 px apart. At the look's farthest press, the sixth, this is 1.0 px each and 1.0 px apart (computed from the camera's scale, not photographed) | 1.79 px (3.7 map) | 1.31 px (2.7 map) |
| Overview (7 and 10) | No room for two rings that stay apart. Two 1 px lines with 1 px between them, inside the room a card has there (about 3.3 px on screen at the seventh press and 1.9 px at the tenth, between its edge and half the gap), would leave no room to the next card. So **the card with both wears the documentation's edge and the tests' ring**, as under Edge and ring: 1.95 px and 1.13 px each | as under Edge and ring | as under Edge and ring |

## Found along the way

- Moonlit Ink's documented colour and its selection's colour stand 6.5 apart (above). This is a palette's colour to choose, and the root is putting it to the owner.
