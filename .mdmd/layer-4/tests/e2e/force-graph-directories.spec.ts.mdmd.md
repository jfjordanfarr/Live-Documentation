# `tests/e2e/force-graph-directories.spec.ts`

## Metadata
- Layer: 4
- Archetype: test
- Code Path: `tests/e2e/force-graph-directories.spec.ts`
- File Bytes: 23361
- Generated At: 2026-12-08T06:50:54.228Z

## Authored
### Purpose
Checks the 3D Local Map's structure layout, its hubs, camera framing and independent release against the spatial view's native rendered objects.

### Notes
The first test switches from the connections layout to the structure layout by its button and reads the first picture with hubs: the files within a quarter of the scene's extent of where they stood and the root hub among them, not a cold start; then, settled, one containment link per node but the root, every one drawn, no reference drawn at rest, the reference facts unchanged, uniform hub volume independent of its members, read from the rendered spheres, a hovered file's references drawn and put away, and Back returning to the connections layout. Every line shown, in the connections layout, on hover in the structure layout and among a pinned file's retained neighbours, must have a length and run from one end's sphere to the other's: the spec had checked only visibility and passed while every reference revealed in the structure layout sat undrawn at the origin (2026-10-16). The named action target verifies native sphere picking for directory hover and inspection without retention, followed by the visible Open action; the tray and representation controls then carry the same directory through 2D, where the layout buttons are hidden, and release it without removing graph objects. Framing assertions guard the off-origin fit defect found while inspecting [the October 14 implementation](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-13/2026-10-13.1.record.md#turn-11--pin-management-approved-ancestor-disclosure-and-directory-hubs). Preset and wheel checks hold the explicitly framed directory even when another file remains selected. These checks read Three's actual meshes and use the public interface rather than an application test API. Rewritten for [the two layouts](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-14/2026-10-14.1.record.md#turn-4).

The volume comparison explicitly selects perspective node sizing through the public control. Independent zoom resistance, introduced October 24, scales each sphere by its own depth, so compensated world-space volumes do not sum across depths. The underlying symbol-volume contract is unchanged. Since November 8, 2026 the camera/packing-lever journey runs both the bare-sphere Off/two-hop fixture (including its reference-surface assertions) and fresh Skin/one-hop defaults. Both require the selected file and independently framed directory and retain the same focus/zoom assertions; the fresh scope does not manufacture reference wires it does not contain.

Since 2026-10-31 (discovery, [Turn 4 of the October 31 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/10/2026-10-31/2026-10-31.1.record.md#turn-4)) the structure check opens the root, so that both layouts hold the whole estate; its reference-on-demand premise holds because the references at rest are drawn among the pinned files, not an open directory's. The hub check keeps the start's picture, waits for the picture to come back in after the directory's release, and finds the hub again after its inspection grew the picture and the reader's close receded it.

Since 2026-11-06 (the breakpoint round's gate, [the closing work notes after Turn 26](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-05/2026-11-05.1.record.md#turn-26--november-6)) the first test reads the structure layout's first picture once the scan root's hub is among its hubs rather than at the first hub: the hubs enter over frames in the reveal's order, the root's not the first of them, and that gate had read the picture one frame before it entered and found no root.

Since 2026-11-19 ([Turn 22 of the November 18 record](../../../../AI-Agent-Workspace/AgentSessionHistory/2026/11/2026-11-18/2026-11-18.1.record.md#turn-22)) the cases that look for a hoverable file or hub wait for the pointer to rest on it (`restsOn`), and the references drawn for the hovered file are read once the frame after the rest has drawn them.

## Generated
<!-- LIVE-DOC:BEGIN Public Symbols -->
### Public Symbols
_No public symbols detected_
<!-- LIVE-DOC:END Public Symbols -->

<!-- LIVE-DOC:BEGIN Dependencies -->
### Dependencies
- `@playwright/test` - `Page`, `expect`, `test`
- [`compressed-url-state.DEFAULT_SNAPSHOT`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-default_snapshot)
- [`compressed-url-state.compressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-compresssnapshot)
- [`compressed-url-state.decompressSnapshot`](../../packages/explorer/src/client/persistence/compressed-url-state.ts.mdmd.md#symbol-decompresssnapshot)
- [`types.SpatialLayout`](../../packages/explorer/src/client/types.ts.mdmd.md#symbol-spatiallayout) (type-only)
- [`force-graph-observation.observeGraph`](./force-graph-observation.ts.mdmd.md#symbol-observegraph)
- [`force-graph-observation.renderedLinks`](./force-graph-observation.ts.mdmd.md#symbol-renderedlinks)
- [`force-graph-observation.renderedNodes`](./force-graph-observation.ts.mdmd.md#symbol-renderednodes)
- [`pointer-frames.restsOn`](./pointer-frames.ts.mdmd.md#symbol-restson)
- [`still-picture.localMapSettled`](./still-picture.ts.mdmd.md#symbol-localmapsettled)
<!-- LIVE-DOC:END Dependencies -->
