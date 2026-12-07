# `tests/e2e/cut-sign-landing.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/cut-sign-landing.spec.ts`
- File Bytes: 5898
- Generated At: 2026-12-07T05:04:56.697Z

## Authored
### Purpose
The browser's proof that a count at the 2D frame's edge (Tuning's Cut Counted, on by default) keeps its promise on the road a visitor takes. On the estate sample, the first picture and then a file chosen in the search with Enter: each count must equal the watched step's cards drawn past its edge, and a press on each must bring at least one of those cards wholly into the frame, the count falling by at least as many as came in. It reads the picture as drawn, never the controller's own measurement, so that a count said from boxes where cards no longer stand fails here.

### Notes
Written on 2026-12-03, after blind testers pinned a dbatools file from the search, pressed "‹ 15" at the left edge and were shown an empty map ([the strangers' record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Probes/strangers-on-code-like-theirs/README.md)). Run against the build before its mend, it failed: the counts said left 2 and top 5 where the drawn cards past the edges were left 2, top 1, right 1 and bottom 1, and the top press panned the camera 346 px down with none of the counted cards whole in view afterwards. The cause and the mend, with matched stills, are in [the edge-count record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-03/Screenshots/edge-count-landing/README.md).

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`still-picture.localMapStill`](./still-picture.ts.mdmd.md#symbol-localmapstill)
<!-- LIVE-DOC:END Dependencies -->
