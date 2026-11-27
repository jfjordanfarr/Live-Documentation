# A sphere's backing marks in 3D, a trial

Historical: pictures of 2026-11-27, taken by the 3D backing marks builder for [Turn 8 of the day's record](../../2026-11-27.1.record.md#turn-8), where the owner asked for "something visually understandable as 'the 3D version of what happened to that node in 2D'", on condition that "clicking on nodes which have this 'x-backed' treatment doesn't cause those unselected node types to appear on the screen". The owner's later ruling the same evening is shown too: a file's backing marks are drawn whatever the sidebar's switches say, in both maps.

They show the product as built in this work, on this repository's own bundle and the history sample, at 1440 × 900, one device pixel to a CSS pixel, with defaults unless said. Each Backing Marks choice and palette is the one a viewer's saved tuning holds. The script is [capture.ts](capture.ts), run through the browser lane after `npm run build` and `npm run e2e:bundles`. What each sphere wore, read from the buffers the page submitted, is in [measurements.txt](measurements.txt). Its count "with a mark by the facts" counts only marks drawn or enabled, so it leaves out a documented-only sphere too small to carry its rim.

What was built:

- **Edge and ring**, the default. A documented sphere wears a rim on its silhouette in `hasDocs.mark`: the twin of the card's own edge. A test-backed sphere wears a ring outside it, turned to the viewer, in `hasTests.mark` at 0.8 as the card's ring line is: the twin of the ring outside the card. Between the sphere and the ring there is 1.5 lines of room with the tests' wash, and outside the ring a soft glow of 4 px.
- **Rings.** One ring for each kind, the tests' inside and the documentation's outside, and no rim. A documented-only sphere wears the documentation's ring.
- **Where no mark is drawn.** At a moment of the history before today. With Group Wrappers Off, no ring of backing is drawn, and the documented keep their rim. On a sphere under 5 px in radius on screen. On the cells inside a bubble.
- **The line, in the first build.** 2 px on a sphere 8 px in radius or more. Below that it is a quarter of the radius, so 1.25 px at the 5 px cut-off. It is never under 1 px. The same evening this gave way to the proportional rule ([below](#a-mark-never-outweighs-what-it-marks-as-built-and-proportional)). Only that section's pairs show the proportional rule; every other picture here shows the first build.
- **The rest.** The marks fade with their sphere's opacity. They are drawn by a batch that takes no pointer. The key names them in the shapes drawn, and the change of perspective carries them on its tokens.

## The twin: `palette.ts`, test-backed and documented, as the subject

| Picture | What I see, judged uncharitably |
| --- | --- |
| [Edge and ring, 2D beside 3D](sheet-edge.png) ([2D](subject-2d-edge.png), [3D](subject-3d-edge.png)) | **The twin is recognisable.** In 2D, from outside in: the green ring with its wash, the selection's silver, then the purple edge. In 3D, from outside in: the green ring with its glow, dark room, then a purple line on the blue sphere's edge. The order of the colours is the same, and that is what carries across. Uncharitably: in 3D the purple rim is thin against a vivid blue, and at 22 px it reads as "a purple outline" only once you look. The green ring is the louder mark, as in 2D. The subject has no selection look of its own in 3D besides its name, so the 2D card's silver has no twin. The sphere sits at the default zero hops, beside the bubbles. |
| [Rings, 2D beside 3D](sheet-rings.png) ([2D](subject-2d-rings.png), [3D](subject-3d-rings.png)) | Two concentric rings, green inside and purple outside, read at once as "two rings", as on the card. It is the heaviest look on the map. It reads more like a target or a planet's rings than a frame, so a newcomer could take it for a selection. |
| [Edge and ring under Moonlit Ink](sheet-edge-moonlitInk.png), [Rings under Moonlit Ink](sheet-rings-moonlitInk.png) | Moonlit Ink's tests are lavender and its documentation cream. **Under Edge and ring the twin holds, and so does the 2D picture's fault.** In 2D the cream edge and the selection's silver read as one white frame, as the 2D builder found. In 3D the cream rim reads as a white outline on the pale sphere, and a newcomer might take that for a highlight, or for the history's change rim, which is a near-white gold. Under Rings, the lavender inner ring and the cream outer ring make a calm, legible pair in both maps; I think that is why the owner likes Rings in this palette. |
| [The 3D key, Edge and ring](legend-3d-edge.png), [Rings](legend-3d-rings.png) | Two rows join the kinds' row, in the 2D key's words: "Test-backed" is a grey dot in a ring of the tests' colour, and "Documented" is a dot edged in the documentation's colour, or under Rings a dot in its ring. The rows are shown when a sphere in the picture wears the mark by the facts. The key does not look at size, so with every documented sphere under 5 px the Documented row stands with no rim on screen ([the client folder at zero hops](client-zero-hops.png) shows this). |

## Many marked files standing free: the folder `packages/explorer/src/client`

| Picture | What I see |
| --- | --- |
| [At zero hops](client-zero-hops.png) | The folder is one bubble, and its 276 files are cells. **The cells wear no mark**, because this trial does not draw marks on cells. I did not try marking them in code: most cells here are 2 to 5 px across, under the cut-off, and a mark on each would have needed the rings' batch to draw inside the bubbles. Untried, so this stays open. |
| [After one press on its bubble](client-popped.png) ([close](client-popped-close.png)) | 33 spheres stand free, and 16 of them wear marks that can be seen (measurements). The marks single the backed files out of the unbacked ones well: a file with no ring and no rim reads as plainer. Uncharitably, with this many marked spheres the picture becomes a field of green halos, busier than the 2D grid. Purple rims on spheres of 5 to 7 px look like purple dots with a blue heart. A green ring near the green test cells could pass for a test file at a glance; it is the same green, as in 2D. |
| [`types.ts` pinned, at one hop](state-pinned-whole.png) | 57 of 88 spheres wear a mark: in this repository most files of the client are both tested and documented. When almost everything is marked, the mark stops singling anything out, and the eye goes to the few unmarked spheres instead. That is the strongest argument against Edge and ring as a default in 3D for this repository. It holds for the 2D grid too, but the grid shows fewer cards at once. |

## A mark never outweighs what it marks: as built and proportional

The root's second round, the same evening. Uncharitably, the root saw the first build's rim take 44% of a 6 px sphere. On a 7 px sphere its ring and glow reached 15 px, more than twice the sphere. The marks also popped in at a single size while zooming. Most spheres of a real picture are 5 to 9 px in radius, so the small end is the common case. The alternative, **proportional**:

- the line is a sixth of the radius, from 1 px to 2 px, so 2 px from 12 px of radius;
- the gap stays 1.5 lines, and the glow reaches 2 lines;
- the marks come in linearly between 5 and 6.5 px of radius.

The rim's share of the disc is then at most 31% wherever it stands at full strength. This is a unit test, which the first build's rule fails (44% at 6.5 px).

Each pair below was taken by two builds of the page with the same camera, the same wheel steps and the same crops (`matched:built` and `matched:proportional` in [capture.ts](capture.ts)). The two sides measured the same radii and positions to the hundredth ([measurements.txt](measurements.txt)). Pictures are at 1× unless said. The single pictures of each side are in [matched/](matched/).

| Pair | What I see |
| --- | --- |
| [The sizes, about 5, 6, 7, 8.5 and 12.5 px, magnified four times](matched-sizes.png) | **At 5.2 px**, as built draws a 1.3 px rim and ring, purple swallowing the dot. Proportional draws nothing visible: its strength there is 0.12, so the dot is plain blue. **At 6.3 px**, as built is "purple with a blue heart". Proportional is a blue dot with a thin purple edge and a thin green ring, faint because it has just come in. **At 7.1 px**, proportional's 1.2 px rim is a clear edge and the dot is clearly blue; as built is still mostly purple. **At 8.6 px**, the two differ only in weight: as built's 2 px rim against proportional's 1.4 px. **At 12.5 px** both are 2 px and the same. |
| [`types.ts` pinned, close](matched-pinned-close-edge.png) ([whole](matched-pinned-whole.png), at 0.6 times) | **The 1× question: can a 1 to 1.4 px purple rim on a 6 to 8 px blue sphere still be seen?** Yes, though not instantly. On the right, most small spheres show a purple edge on a blue body, and they are told from the unmarked ones (e.g. the plain blue dots near `forceGraphLayout.ts`). The edge is thinner and lighter than on the left, and at a glance the green ring carries more of the "backed" signal than the rim does. The field of halos is calmer: the rings stand closer and thinner, and the blue bodies read first, as the kinds' colours should. Neither side solves the deeper fault I reported, that 61 of 100 spheres are marked here. |
| [The client folder popped, close](matched-client-close.png) | The large spheres (`palette.ts` 15 px, `types.ts` 20 px) look the same on both sides. The difference is on the 5 to 8 px spheres at the bottom and the right. As built they are purple-ringed beads; proportional, blue beads with a purple line. |
| [`types.ts` pinned, close, under Rings](matched-pinned-close-rings.png) | Under Rings the gain is largest. As built, the two rings of a 6 px sphere and their glow reach 17.5 px from its centre, and the picture is a field of purple targets. Proportional's two 1 px rings stand 1.5 px apart and with their glow reach 13 px, so each sphere reads as a small dot in a thin double ring rather than a target. The purple outer ring is still the loudest thing on screen. |

**What I left in the code: proportional.** It is not worse to my eye at 1×. The rim on 6 to 8 px spheres is thinner and fainter but still seen. The kinds' colours read first at the sizes most spheres have. The pop at the cut-off is gone. Under Rings it is clearly better. What it costs is that a documented-only sphere of 6 to 7 px now says so in a 1 px purple line, which an inattentive eye can miss where the old build could not be missed. The test-backed ring, wider and further out, does not have that cost.

The section below shows the first build, kept as it was taken. Its numbers are the first build's.

## Size: where the marks stop (the first build)

[The sizes, magnified four times](sizes.png): the subject zoomed out step by step, at 12.5, 8.6, 5.9 and 4.9 px in radius.

- At 12.5 px and at 8.6 px, the rim and the ring are both 2 px and crisp.
- At 5.9 px, the line is 1.47 px. The purple takes about as much of the sphere as the blue does, so the sphere reads as "purple with a blue heart". This is the edge of what is readable.
- At 4.9 px, nothing is drawn: the sphere is plain blue.

**I stop at 5 px in radius, a sphere 10 px across**, because a line of a pixel there already takes a fifth of the radius. The kind's colour is the sphere's first fact, and under that size it would be the lesser part of the dot. The ring at that size would also stand further out than the sphere is wide. The owner may want the cut-off higher, at 7 or 8 px, given how the 5.9 px picture looks. The marks appear and vanish at a single size, with no fade, and that can be seen while zooming.

## Show Tests off

| Picture | What I see |
| --- | --- |
| [2D beside 3D, Show Tests off](tests-off.png) ([2D whole](tests-off-2d.png), [3D whole](tests-off-3d.png)) | **The two maps agree**, after the owner's ruling the same evening ("those rings are exactly what should make the user _want_ to enable 'Show Tests'"). With Show Tests off, the card wears its green ring and names no test, and the sphere wears its green ring. Until that ruling, the 2D ring was drawn only while Show Tests was on, and the trial was going to report the two maps disagreeing. A ring with no test in sight invites the question "which tests?", and the answer is to switch Show Tests on, which is what the owner wants it to invite. A press on the marked sphere brings no test file on screen (`force-graph-backing-marks.spec.ts`). |

## Group Wrappers Off: an open question

| Picture | What I see |
| --- | --- |
| [Edge and ring](wrappers-off-edge.png) ([close](wrappers-off-edge-close.png)), [Rings](wrappers-off-rings.png) ([close](wrappers-off-rings-close.png)) | With the wrappers Off, the picture is `palette.ts` alone. It wears the sign of more, a thick ring in its own kind's blue at 1.35 to 1.6 radii, and inside it the purple rim. No ring of backing is drawn, under either choice. The two do not collide, because the rim is on the sphere and the sign of more stands well outside it. A tests' ring would stand 3 to 5 px out, inside the sign of more: two rings of two meanings, the one a door ("press to see more") and the other a fact. **I did not draw it there.** The owner rules: keep the tests' ring off with the wrappers Off, or give one of the two rings another shape. [The key](legend-wrappers-off-edge.png) shows "Documented" and "More connected", and no "Test-backed". |

## History

| Picture | What I see |
| --- | --- |
| [Today's step, Dim](history-today-dim.png) | Under the default, Dim, the files the step did not change are dimmed, and their marks dim with them: `main.ts`'s ring and rim are faint, as its sphere is. Nothing outshines the changed `model.ts`. |
| [Today's step, Glow](history-today-glow.png) | `model.ts`, changed, wears the history's gold rim. `main.ts` wears its purple rim and green ring, and `ghost.ts` its rim. **Not shown in a picture:** a file both changed at today's step and documented. The sample has none, as the 2D builder found. The rule is that the history's rim wins the edge and the ring stays; it is held by `forceGraphBackingMarks.test.ts`. |
| [A past moment, the first step](history-past.png) | No sphere wears a backing mark, as no 2D card does at a moment: backing is today's fact. |

## The selection, a pin, a hover

[The three, side by side](states.png), at one hop, at this repository's scale.

- **The subject, `palette.ts`.** It is about 9 px in radius at one hop. Its marks are drawn as on any sphere. In these pictures the selection shows no ring or rim of its own in 3D, only its name standing at rest, so neither mark is mistaken for it and neither hides it.
- **`palette.ts` hovered.** The hover fades every sphere it does not join. Their marks fade with them, and the hovered file's marks stay at full strength. The action strip stands over the sphere. The ring does not read as part of the strip.
- **`types.ts` pinned.** A pinned sphere has no look of its own either, and its marks are as on any sphere.
- **Does a ring read as something to press?** On a sphere alone (the sizes) the ring with its glow reads like a focus halo, and a newcomer could take it for "selected" or "clickable". A press on the ring takes whatever stands there, never the sphere it rings (`force-graph-backing-marks.spec.ts`). The ring is therefore never a door. It can still look like one: a halo is a common sign of selection.

## The change of perspective

[2D to 3D](transition-to-3d.png) (frames at [150 ms](to-3d-150.png), [500 ms](to-3d-500.png), [900 ms](to-3d-900.png), [1250 ms](to-3d-1250.png), [settled](to-3d-end.png)) and [3D to 2D](transition-to-2d.png) (frames at [150 ms](to-2d-150.png), [700 ms](to-2d-700.png), [1250 ms](to-2d-1250.png)).

- **Today, 2D to 3D.** At the start, the card's copy keeps its green ring and purple edge while it shrinks toward its title and fades. The travelling token then appears in the sphere's colour, and since this work it wears the sphere's purple rim and green ring ([900 ms](to-3d-900.png)), so the marks pass from card to token.
- **At the end.** The 3D picture appears with the same marks on the sphere.
- **3D to 2D.** It runs the same in reverse. The token wears its marks from the first frame ([150 ms](to-2d-150.png)), and the card grows back with its own.
- **What is not carried.** The marks change shape on the way: the 2D ring is a rounded rectangle and the token's is a circle, so there is a moment where both are drawn at once. Only free spheres' tokens carry marks, not the cells inside bubbles.

## Found along the way

- The worktree this was built in has no `node_modules` of its own: it resolves packages from the main checkout's. So `npm run e2e:bundles` builds every Explorer bundle and then fails at the scanning page, which reads `node_modules/web-tree-sitter/web-tree-sitter.wasm` by a path from the repository's root. The browser suite's bundles were current. Only the page-scan spec's page could not be built.
