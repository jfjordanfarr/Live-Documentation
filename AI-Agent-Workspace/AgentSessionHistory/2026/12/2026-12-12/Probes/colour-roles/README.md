# Which end offers the route?

Gateway uses the address that Hub offers. Look for the square on Hub, then the square against the address in `App.config`. A POST can carry data into a server while that server still offers the route. Following a packet would answer a different question.

| Palette | World Map | 2D | 3D |
| --- | --- | --- | --- |
| Graphite Vivid | [Day](graphiteVivid-light-estate.png) · [Night](graphiteVivid-dark-estate.png) | [Address](graphiteVivid-local.png) | [Path](graphiteVivid-space.png) |
| Rosewood Jade | [Day](rosewoodJade-light-estate.png) · [Night](rosewoodJade-dark-estate.png) | [Address](rosewoodJade-local.png) | [Path](rosewoodJade-space.png) |
| Paper | [Day](paper-light-estate.png) · [Night](paper-dark-estate.png) | [Address](paper-local.png) | [Path](paper-space.png) |

Only a file is known at the Gateway end. In 2D it has a single neutral dashed port on Internals. Compare the [two named rows](done-graphiteVivid-square.png) and [the same rows mirrored](done-graphiteVivid-mirror.png). The circle stays with `Post`, the square with `PaymentRequest`. Before, [both were circles](try-graphiteVivid-round.png). A row can offer one thing and use another, as in [the whole neighbourhood](done-paper-wide.png). A shape belongs to the port, never the whole row. The 3D line singles out the path. Light on a file indicates an opening to the outside. Neither substitutes for the two named ends.

## What survived a year of changes

- [December 3, 2025](../../../../../2025/12/2025-12-03/2025-12-03.md#L794) left the hues open and insisted on consistency. By [September 29](../../../../09/2026-09-29/2026-09-29.2.md#L1274) the two maps actually reversed roles at the boundary. The owner chose “Offers”. The fix was `5db91c78a`.
- [September 27](../../../../09/2026-09-27/2026-09-27.1.md#L1258) described pale blue cloud and pale orange on-premises grounds. [November 16](../../../../11/2026-11-16/2026-11-16.1.record.md#L757) preferred retaining category information even at the cost of a mild collision of meanings. [November 25](../../../../11/2026-11-25/2026-11-25.1.record.md#L531) is the counterexample. The blue and violet membranes became difficult to distinguish, and tapered lines made following the continuation harder.
- [December 2](../../../2026-12-02/2026-12-02.1.record.md#L327) gave each palette its own pair and asked for noticeably different experiences judged across all three views. Five offer in blues and use in greens. [Aurora Night](auroraNight-dark-colour.png) has violet and mint. [Rosewood Jade](rosewoodJade-dark-colour.png) has fuchsia and aqua. Paper also changes the surface the marks sit on. Earlier [palette history](../../../../11/2026-11-16/Probes/colour-pass/history.md) and [the measurements behind the key](../../../../../../../docs/design-system/visual-foundations.md) give the longer history.
- [December 5](../../../2026-12-05/2026-12-05.1.record.md#L355) asked for light from the outside at a real opening and a distinct treatment for libraries. In [greyscale](graphiteVivid-light-mono.png), the browser reads a folder through a circle and a square on the sides. Its libraries sit below. Assigning a square to Uses in the first trial conflicted with the square already at the supplier in Built on. Declared connections remain dashed.
- [Copying](../../../2026-12-02/2026-12-02.1.record.md#L262) and [selecting text when the area reacts to a click](../../../2026-12-02/2026-12-02.1.record.md#L444) both matter. The book opens the board text. Hover or focus a subject and copy to get the path or complete value. A text selection takes precedence.

## How much the ground matters

The first new board added a green local region and renamed cloud as build. That choice conflated location with activity and reused both default role hues. In the [comparison](cloud.png), the right side keeps the familiar cloud convention under GitHub and leaves the computer neutral. A chosen folder says nothing about where a system is deployed.

| Stroke and backgrounds | Cases | Below 3 to 1 | Lowest ratio |
| --- | ---: | ---: | ---: |
| [62% opacity, board and grey](translucent.json) | 56 | 28 | 2.10 |
| [Opaque, board and grey](neutral.json) | 56 | 0 | 3.39 |
| [Opaque, board, grey and cloud](cloud.json) | 84 | 0 | 3.39 |

The 28 failures were all in daylight. In dark Rosewood Jade the [old outlines](old-night.png) of the unscanned pieces also nearly disappeared. Compare [the revised drawing](rosewoodJade-dark-colour.png). A thin outline now uses the palette's edge for a drum.

[The browser script](compare.cjs) checks all seven sets of computed palette properties. It checks the door strokes and end stops on a declared line against the active palette, composites each end at the computed stroke opacity on each distinct ground, then compares relative luminances. These are colour pairs for exposed ends at rest. The counts say nothing about antialiasing, every intermediate gradient stop, overlap, dimmed context, text or human recognition. A greyscale picture cannot stand in for a reader with colour vision deficiency.

Run from the repository root with the current Explorer and estate sample served together. The captures use the 1,985-file scan and precede the last camera adjustments. The `neutral` variant removes the cloud kind on the fly. The translucent measurement used the earlier CSS. [The second script](marks.cjs) writes the matched 2D pictures with the supplied prefix beside itself.

```bash
study=AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-12/Probes/colour-roles
export TSX_TSCONFIG_PATH=./tsconfig.base.json
node scripts/browser-lane.mjs --label colours --max-seconds 295 -- node --import tsx "$study/compare.cjs" http://127.0.0.1:8766/ AI-Agent-Workspace/tmp/colour-check shipped
node scripts/browser-lane.mjs --label roles --max-seconds 150 -- node --import tsx "$study/marks.cjs" http://127.0.0.1:8766/ repeat
```
