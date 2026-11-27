# A card's backing marks: Edge and ring, and Rings beside it

Historical: pictures of 2026-11-27, taken by the card-marks builder for [Turn 4 of the day's record](../../2026-11-27.1.record.md#turn-4), where the owner chose the root's form C and asked to see B beside it. They show the product as built in this work, on this repository's own bundle and the history sample, at 1600 × 1000 (the history at 1400 × 900), one device pixel to a CSS pixel. Each choice is the one a viewer's saved tuning holds (Tuning → 2D Layout → Backing Marks). The script is [capture.mjs](capture.mjs), run through the browser lane after `npm run build` and `npm run e2e:bundles`; what it measured is in [measurements.txt](measurements.txt). The grid's crop is the one of [the root's sheets](../../Probes/glows-and-zero-hops/README.md).

What was built:

- **Edge and ring**, the default. The ring outside the card is the tests' alone, with its wash and glow. The card's own edge is the documentation's alone: 2 px of `hasDocs.mark` over the card's border, with no halo, wash or glow. A card with both wears both.
- **Rings (a trial).** A card with one kind of backing wears that kind's ring, wash, glow and border, as each was drawn until today. A card with both wears two rings of 2 px, the tests' 3 to 5 px out and the documentation's 7 to 9 px out, with one glow round the whole. The root's sketch put them 5 to 7 and 11 to 13 px out; at the folder grid's least gap between stacked cards, 23.7 px, two such cards' outer rings then overlapped by 2.3 px. Ending them 9 px out leaves 5.7 px of map between them. It also keeps them inside the 12 px a directory's outline keeps round its cards. The grid's gaps were not changed.

## The folder grid of `packages/explorer/src/client`

Thirty cards: 8 with both kinds of backing, 4 test-backed only, 6 documented only, 12 with neither.

| Picture | What I see, judged uncharitably |
| --- | --- |
| [Side by side at reading size](compare-reading.png) ([edge](grid-reading-edge.png), [rings](grid-reading-rings.png)) | **Edge and ring:** the purple edge is the strongest line on a documented card. Six cards lose a glow they had, so the grid is calmer. A newcomer who has not read the legend may take the purple edge for a selection, but the subject's edge is silver (below), and no other card wears it. **Rings:** a card with both is the loudest thing in the grid, as the owner hoped, and both colours read. The green inner ring sits 3 px off the card and can pass for the card's own border. The two stacked pairs (`graph-helpers.ts` over `palette.ts`, `errors.ts` over `markdown.ts`) keep 5.7 px between their purple rings, but their glows meet in the gap, so the column reads as one long purple frame broken by a thin dark line. |
| [Side by side, four presses out](compare-zoomed.png) (the connections look) | **Edge and ring:** the edge is held at the look's scale and stays about 1.9 px on screen, crisp and purple. The test ring is now 3.9 px off the card, a green haze. **Rings:** the two rings of a card with both are 1 px each with 1 px between them, so they read as one two-tone frame, green inside and purple outside. Uncharitably, the green is a thin line under the purple glow, so a card with both (`graph-helpers.ts`, `palette.ts`, `types.ts`) is hard to tell from a card that is only documented (`dom.ts`, `tsconfig.json`): both read as purple frames, and the card with both is no longer clearly the heaviest. A lone documented card's ring is now 0.5 px and shows mostly as its purple glow. |
| [Side by side, ten presses out](compare-farthest.png) (the overview's farthest press) | **Edge and ring:** the edge is 1.1 px on screen, still an edge in its colour on every documented card. The test ring has shrunk to a faint green rim 1.3 px out. It can still be seen but is easily missed, since the ring is not held. **Rings:** everything has shrunk to rims about 1 px wide. A card with both is barely told from a card with one, so the "epic" frame does not survive this far out. |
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
| [Edge and ring](legend-edge.png) | Test-backed is a small card with a grey edge inside a green ring. Documented is a small card with a purple edge and no ring, so it looks smaller than the test sample, as the card does on the map. The words are unchanged. The tooltips now say "this green ring" and "marked in this purple", which are true under both choices. |
| [Rings](legend-rings.png) | As before today: each sample is a card in its colour inside a ring of its colour. No third row says "both": under Rings a card with both wears both samples' rings, which the two rows teach. |

## The history

| Picture | What I see |
| --- | --- |
| [Today's step of the history sample](history-today.png) | The brief asked for a step whose changed card is documented. The product cannot show one: a past moment draws no backing (no tests and no documentation, which are today's facts; `controller.ts` gives a moment's cards an empty `docBacking`), and at today's step, the last, the changed file `src/engine/model.ts` is not documented. Here `main.ts` is documented, test-backed and the subject, and it is drawn as above. |
| [Forced: `main.ts` drawn as changed](history-forced-documented-changed.png) | **Not the product's state:** the capture added the class a changed card wears, `is-history-changed`, to `main.ts` at today's step, to show the three marks together. From outside in: the gold change rim and its glow, the selection's silver, then the purple edge, with the green ring's glow beyond the gold. Nothing collides and each colour holds its place. The gold is the loudest, as the history's event should be. |

## Found along the way

- The lone documented ring under Rings is not held, so four presses out it is 0.5 px on screen and reads only by its glow. This is how both lone halos have been drawn until today, so it is not new.
- Moonlit Ink's documented colour and its selection's colour stand 6.5 apart (above). This is a palette's colour to choose, and it is the root's and the owner's decision.
