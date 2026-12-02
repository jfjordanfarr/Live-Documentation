# Pictures of the theme trials

*Historical record: contact sheets taken on 2026-12-02 for the owner's question of that day, whether letting a palette choose its own colours for the two ends of a connection, as an editor theme chooses all its token colours, would give palettes that are really different ([Turn 1 of the day's record](../../2026-12-02.1.record.md#turn-1)). It describes what was drawn and how; the judgment of the pictures is in the record.*

## What is here

Seven folders, each one palette drawn on one sample by `npm run contact:sheet -- --bundle <bundle> --preset <preset> --palette <name> --out <dir>`, run through `node scripts/browser-lane.mjs`. The viewport is 1440 by 900. `sheet.png` is the tool's own sheet of every view; the stills beside it are the tool's pictures saved again as JPEG at quality 90, so that the set stays small.

| Folder | Palette | Sample | Built at |
| --- | --- | --- | --- |
| `repository/graphiteVivid` | Graphite vivid, the default | this repository | `c6c4404b8` |
| `repository/moonlitInk` | Moonlit ink, restored to its values before December 1 | this repository | `c6c4404b8` |
| `repository/auroraNight` | Aurora night, a trial | this repository | `3eab6f137` |
| `repository/rosewoodJade` | Rosewood jade, a trial | this repository | `c6c4404b8` |
| `tidepool/moonlitInk` | Moonlit ink | the tidepool sample | `c6c4404b8` |
| `tidepool/auroraNight` | Aurora night | the tidepool sample | the commit after `6db3e0772` |
| `tidepool/rosewoodJade` | Rosewood jade | the tidepool sample | `c6c4404b8` |

Each repository folder holds `sheet.png`, `2d-pinned.jpg` (the 2D Local Map with `packages/engine/src/live-docs/archetype.ts` pinned), `2d-directory-reading.jpg` (`scripts` opened, reading look), `3d-structure-docs.jpg` (3D Structure with assets and both kinds of documents shown), `3d-pinned.jpg`, `world-dark.jpg` and `world-light.jpg`. The tidepool sample has no board, so its folders hold no World Map pictures.

## Aurora night was drawn twice

Its first drawing (`c6c4404b8`) had pale-ice implementation spheres and aqua tests. The root judged that its 3D picture was Moonlit ink's again, since the many implementation spheres set a 3D picture's colour, and that in 2D an aqua ring beside a pink edge was louder than the wires. The two colours were exchanged (aqua implementation, pale-ice tests and test-backed ring) and both of its folders were drawn again; the first drawing's pictures are in git at `a7cce0f46`. Exchanging two identity colours leaves every measured distance between identities as it was.

**A wrong picture, corrected.** At `3eab6f137` the folder `tidepool/auroraNight` held pictures titled Aurora night and drawn in Graphite vivid: the root drew them from a tidepool bundle a day old, which did not know the palette's name and fell back to the default without a word. They were drawn again from a bundle built that hour, and `contact:sheet` now compares every colour the page holds with the palette asked for and stops the run when they differ.

## Size

About 7.2 MB in all: each repository folder about 1.25 MB, each tidepool folder about 0.73 MB.
