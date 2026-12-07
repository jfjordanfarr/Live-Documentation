# `tests/e2e/scanner-rows-hold.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/scanner-rows-hold.spec.ts`
- File Bytes: 10698
- Generated At: 2026-12-07T05:04:57.559Z

## Authored
### Purpose
Holds that nothing a person can press on the scanning page's leave-out screen moves under their pointer while the dropped folder is still being listed. On a made folder shaped like the owner's, with every folder listing slowed so that the walk goes on for many parts, the cases check that:

- a press aimed at a named folder's row while the counts grow lands on that folder, by mouse (a part drawn while the hand travels to the row, another while the button is held down) and by keyboard (parts drawn while the button has focus, then Enter);
- with the hand away from the lists, no button of the Left Out and Will Be Read columns moves from one part of the walk to the next;
- at the walk's end, with the hand resting on Will Be Read, its rows stay where they are, and take their order by size, largest first, only once the hand has left.

### Notes
Written on 2026-12-04 ([the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-04/2026-12-04.1.record.md#turn-1)) for the fault root found on the built page the evening before: the folder rows re-sorted as their counts grew, so a press could land on a different folder than the one aimed at. All three cases failed on the page as it stood at `2b6ea2b3e`: the mouse's press was lost with the button it began on (each part drew the lists afresh), 65 buttons moved between parts, and the order was by size under the hand. The parts are seen by the totals line changing, which every part rewrites; where each button stands is read a frame after each part, by its accessible name. The measurements are in the scanning-page journey probe's section of 2026-12-04 (`AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/scanning-page-journey/README.md`).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- `node:fs` - `fs`
- [`scanner-drop.SCANNER_HTML`](./scanner-drop.ts.mdmd.md#symbol-scanner_html)
- [`scanner-drop.dropFolder`](./scanner-drop.ts.mdmd.md#symbol-dropfolder)
- [`scanner-drop.openSlowed`](./scanner-drop.ts.mdmd.md#symbol-openslowed)
- [`scanner-sample.makeScaleShapedSample`](./scanner-sample.ts.mdmd.md#symbol-makescaleshapedsample)
<!-- LIVE-DOC:END Dependencies -->
