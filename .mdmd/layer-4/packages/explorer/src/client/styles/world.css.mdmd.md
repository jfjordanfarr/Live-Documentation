# `packages/explorer/src/client/styles/world.css`

## Metadata
- Layer: 4
- Archetype: implementation
- Code Path: `packages/explorer/src/client/styles/world.css`
- File Bytes: 17898
- Generated At: 2026-12-08T20:42:23.188Z

## Authored
### Purpose
The World Map's look: the board's two themes as custom properties, the white board and the dark one; the faces, bench, regions, grid and shadows; the roads with their flowing dashes and the dotted lines of what stands on what; the warm tunnel and its portals; the strands; the doors in blue and green; the spokes and stations of the built-on layer; the labels, with a halo that keeps them readable over anything and a fixed size at every zoom; the dimming of what is not under the pointer; and the panels: crumbs, tools, help, the walkthrough, the evidence panel and the note for a bundle without a board.

### Notes
- Written on 2026-09-28 with the view ([Turn 46](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-27.1.SUMMARIZED.md#turn-46)); the colours were aligned to blue offers and green uses on 2026-09-29 ([Turn 13 of the September 29 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/09/Summarized/2026-09-29.2.SUMMARIZED.md#turn-13)), and the road's flow stops under `prefers-reduced-motion`. Every stroke that should not scale with the world uses `vector-effect: non-scaling-stroke`, and every label is placed by a `data-fixed` transform the controller writes, which is why the text rules here set none. The `.world-root` box and the nav icon are the page template's.
- Since 2026-10-10 ([Turn 14 of the October 9 session](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-09/2026-10-09.1.record.md#turn-14)): a declared door nothing uses shares the ghost's dash and its stub is blue, the side that offers; the hollow faces of an imagined thing keep a slightly heavier stroke; the crumbs' count of what is wanting is warm, and the help's list of it is a plain list.
- Since 2026-10-30 ([Turn 3](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-30/2026-10-30.1.record.md#turn-3)): the pinned evidence panel is at most half the view's height, `box-sizing: border-box` so the cap holds for the whole panel, and scrolls inside; the October 23 review found it up to `min(70vh, 560px)` tall over the map it explains. Its names, `.f`, read at the panel's 12 px in its own sans-serif, and the tier and source lines at 12 px too, where the names had been 11 px monospace. `world-map-estate.spec.ts` measures both on Portal's panel at 1280×800.
- Since 2026-11-12 ([the round's evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-12/Screenshots/world-map-repairs/README.md)): the board's tools are icon buttons in groups parted by rules, a pressed toggle filled; the pinned panel's head, holding the close icon, is sticky; a piece's files fold in `details.files`; and a piece's keyboard stop draws its ring only on `:focus-visible`, taking no pointer.
- Since 2026-11-18 ([the round's evidence](../../../../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/Screenshots/world-map-keyboard/README.md)) the view's own element takes focus from a press, so that the board's letters work there, and wears no outline: it is never a Tab stop, and what the keyboard is on inside it wears the ring. The reset tool, now a toggle, is filled while a reset stands that it can take back, by the same rule as the other toggles.

## Generated
<!-- LIVE-DOC:BEGIN Description -->
### Description
The World Map: a board seen at an angle, pieces floating above it, wires door to door.
<!-- LIVE-DOC:END Description -->

<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
_No dependencies documented yet_
<!-- LIVE-DOC:END Dependencies -->
