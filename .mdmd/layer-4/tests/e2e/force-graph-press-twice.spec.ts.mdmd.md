# `tests/e2e/force-graph-press-twice.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/force-graph-press-twice.spec.ts`
- File Bytes: 9830
- Generated At: 2026-12-07T05:04:56.939Z

## Authored
### Purpose
Holds that a second press on a 3D sphere takes back exactly what the first did, read from the address and from what the page drew: from `palette.ts` selected and not pinned, press and press return to it selected and not pinned with the same picture; from nothing asked about, press and press on the nearest seed return to the Connections start; from `palette.ts` selected and pinned, a press takes back the pin and keeps the subject and the picture, and a second pins it again; and a press on a file discovered and not pinned lets the discovery go and keeps the subject and the pins. And that a pinned sphere says so: a pinned file's name carries the pin's glyph after its words, in the selection's colour, the subject's name only while the subject is pinned, and a second press takes the glyph away with the pin.

### Notes
- Written 2026-11-27 after the owner, on a link that selected `palette.ts` without pinning it: "Clicking to pin makes no visible change, and clicking again to unpin makes it all disappear" ([Turn 10 of the day's record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/2026-11-27.1.record.md#turn-10)). Before the mend the second press dropped the subject with the pin and drew the start's 142 spheres ([the root's probe](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-27/Probes/documents-in-3d/README.md)), so the first case fails on the page as it stood.
- A press is aimed as a person aims, at the sphere's centre on screen, once the map's one picker (`spatialPick`) says that is the sphere a press there takes.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.UrlStateSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-urlstatesnapshot) (type-only)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`force-graph-observation.cameToRest`](./force-graph-observation.ts.mdmd.md#symbol-cametorest)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
- [`search-bar.currentSnapshot`](./search-bar.ts.mdmd.md#symbol-currentsnapshot)
<!-- LIVE-DOC:END Dependencies -->
