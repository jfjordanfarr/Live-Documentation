# Pictures of the Paper trial

*Historical record: contact sheets taken on 2026-12-02 for the owner's words of that day, that every palette read as "cool/cyber/synthwave", that none gave "a consistent feel all the way through the three different major views", and that colours might be chosen for "what certain colors are already affiliated with in real life" ([Turn 3 of the day's record](../../2026-12-02.1.record.md#turn-3)). It describes what was drawn and how, and what the builder saw; the root's judgment is in the record.*

## What is here

Four folders, each one palette drawn on one sample by `npm run contact:sheet -- --bundle <bundle> --preset <preset> --palette <name> --out <dir>`, run through `node scripts/browser-lane.mjs`, from bundles built of the source committed at `d9259dfa9` (`npm run build`, `npm run live-docs:visualize`, `npm run e2e:bundles`). The viewport is 1440 by 900. `sheet.png` is the tool's own sheet of every view; the stills beside it are the tool's pictures saved again as JPEG at quality 90 (ImageMagick `convert -quality 90`).

| Folder | Palette | Sample |
| --- | --- | --- |
| `repository/paper` | Paper, the trial | this repository |
| `repository/graphiteVivid` | Graphite vivid, the default, for comparison | this repository |
| `tidepool/paper` | Paper | the tidepool sample |
| `tidepool/graphiteVivid` | Graphite vivid | the tidepool sample |

`shell/` holds two pictures the contact sheet does not take, both in Paper, taken by a scratch Playwright script through the same lane at the same viewport: `history-paper.jpg` (the `history` sample with its history open at a step, under the default Glow emphasis) and `search-paper.jpg` (this repository, "pool" typed in the search, over the World Map).

The stills: `2d-pinned.jpg` (the 2D Local Map with `packages/engine/src/live-docs/archetype.ts`, or `src/pool.ts` on tidepool, pinned), `2d-directory-reading.jpg` (`scripts`, or the root, opened in the reading look), `3d-structure-docs.jpg` (3D Structure with assets and both kinds of documents shown), `3d-pinned.jpg`, `world-light.jpg` and `world-dark.jpg`. The tidepool sample has no board, so its folders hold no World Map pictures.

## The existing palettes draw as before

Graphite vivid on this repository and Today on tidepool were drawn before the stylesheet mends and after them, and compared pixel by pixel (`compare -metric AE`). Every 2D still, both keys, the reader and Knowledge Sources are identical (0 pixels). The 3D pictures and the World differ: on tidepool, whose content did not change between the two drawings, 3D Structure differed by 35,235 pixels and 3D at its start by 34, so the 3D layout itself is not the same from one drawing to the next; on this repository the bundle's content also changed between the two (scratch files under `AI-Agent-Workspace` were counted), which moved its 3D picture and the World's counts.

## What the builder saw

- **2D Local Map.** It reads as a printed diagram: white cards on warm paper, black names, the wires azure and forest green at their resting strength, the pins flat dots of the same two colours. The pins were pale pastel dots with a fuzzy aura before the light-ground rule (view-shared.css), weaker than the wires that end on them; now they are the strongest small marks. Nothing glows. The test-backed ring (violet) with the documented edge (rose) inside it makes a double frame round most cards of tidepool, the heaviest thing on its map. The map's edge fades are a grey shadow band, lighter than they were in ink, still plainly a band.
- **Closed directories.** Pencil-shaded folders with their cells at half strength: the ink and violet cells read as dusty blue-grey and dusty mauve, quiet, legible.
- **3D.** Not drab: the many implementation spheres are blue-black ink and set the picture's tone, with violet tests, sepia assets and rose documents clearly apart; the directory shells are cream glass outlined in grey, like an illustrated plate. The wires are thin grey, weaker than on the dark grounds, because their opacities were set for white on black. The spheres are lit and shaded, so 3D reads as a rendered model on paper, not as flat print.
- **World Map.** The light board is this palette's own paper with ink lines and the two door colours; it and the 2D map now look like one product. The dark board is Today's, its roles lightened, a dark plate inside a paper shell.
- **The shell.** Sidebar, toolbar, reader, search results, the history's step panel and scrubber, Knowledge Sources: ink words on paper and white, borders a warm grey, the pressed and focused things framed in ink. The history's Glow emphasis draws a changed card's ring in dark gold with a faint gold blur, which on paper reads as a tinted edge rather than a light.
- **Khaki, army, neon.** Nothing reads as khaki or olive: the paper is warm grey-white, the gold is kept at hue 70, and the sepia and rust are brown-red, not green-brown. Nothing reads as neon.

## What is left on paper

- **Glows still drawn as tinted blurs.** The pinned row's and pinned file's glow (`styles/reading.css`, one of the two glows the owner asked for), the test-backed ring's offset glow (`styles/view-shared.css`, a violet soft shadow under the ring), the documented ring's glow under Backing Marks → Rings, and the history's Glow emphasis (`styles/local.css`). On paper each reads as a tinted soft shadow, not as light; none is needed to read anything.
- **Strengths set for light on night.** A closed directory's cells at rest are drawn at half strength, and the 3D wires at 0.16 to 0.5; on paper both come out paler than on a dark ground.
- **Native controls.** No palette sets `color-scheme`, so scrollbars and a select's open list are the browser's light ones under every palette: right for Paper, wrong for the six dark ones, as they were before this trial.
- **3D, for its own builder.** The 3D files were not touched. What Paper's table gives 3D: the paper ground, blue-black ink wires, cream shells (`scene.skin`, `scene.cloud`), white label chips with ink words, an ink hover rim. What 3D would need to be paper rather than a rendered model on paper: wires whose opacities are chosen for ink on a light ground, and spheres shaded flatter.

## Paper's folders drawn again the same day

The two `paper` folders were drawn again by the root from the day's branch at `a7d45e45a`, after the map's edge shadows were made shorter and lighter on a light ground (at night's strength they lay as a dark band across the cards at the map's edges; the first drawing's pictures are in git at `60ff55535`). The two `graphiteVivid` folders and the `shell` pictures are as first drawn.
