# Slice 1 — Production 3D Electron-Density Membranes & Opening-Scaled Chamber Ambient Light

Captured 2026-12-14 from the integrated `npm run e2e:bundles` build at commit `5d0329417` on branch `day/2026-12-14` (RTX 3090 D3D12 hardware WebGL, `1280×800`, `0` console/page errors, `0` redraws at rest).

## What changed

- **Single-draw-call `"Spatial membranes"` SDF engine** (`packages/explorer/src/client/views/forceGraphMembranes.ts`, `forceGraphRenderer.ts`, `forceGraphBatches.ts`, `forceGraphView.ts`): sparse AABB-pruned tight non-cubic per-group smooth-max SDF + outward-wound indexed Surface Nets + 3 non-shrinking Taubin smooth passes + exact analytic SDF gradient normals with AABB/squared-distance early reject (`1.67×` cold speedup on 468-node stress test).
  - **3D Flow:** wraps each visible connected component (`>= 2` free file spheres) along its actual reference wires (`Linked`, unlabeled — zero `"Cluster N"` labels, independent per-group grids so disconnected clusters never fuse across air).
  - **3D Structure (S1):** wraps each open directory holding `>= 2` direct visible free files (`parentDirectory === dir`, excluding collapsed single-file `loneNames` child folders) around `[hub, ...directFiles]` along its containment spokes without muddy concentric double-skins.
  - **Zero-rebuild dimming & palette coherence:** per-vertex `aGroup` indexes `uniform float uGroupAlpha[24]` for `0 ms` hover/selection/History dimming; all colours derive strictly from `activePalette().scene` across all dark palettes and `Paper` light ground; hidden when `GroupWrappers === "off"`; leaves collapsed `Spatial wrappers` bubbles intact.
- **Opening-scaled chamber ambient light** (`packages/explorer/src/client/views/forceGraphChamber.ts`): counts distinct visible doorways `n` before `clusterDoorwayLoci`'s 12-aperture cap, computes `openingLight = n / (n + 3)`, and lifts interior floor/walls cleanly (`darkAmbient = uWallLitColor * 1.55 + uApertureWashColor * 0.018` on dark grounds so rooms stay sleek obsidian-charcoal; warm architectural daylight on `Paper`), with **0 extra draw calls** (`<= 4` total).

## Captures

| File | Scene | Mode / Palette | What to look for |
|---|---|---|---|
| [c-rosetta-flow-dark.png](c-rosetta-flow-dark.png) | C Rosetta `Whole` | 3D Flow · `Graphite Vivid` | Organic `processor.c` waist connecting left and right clusters (`11.3 ms` build, 1 draw call), glowing golden doorway windows against obsidian-charcoal chamber. |
| [estate-whole-flow-dark.png](estate-whole-flow-dark.png) | Estate `Whole` | 3D Flow · `Graphite Vivid` | Two disconnected components rendered cleanly in 1 draw call with zero false bridge (`34.0 ms` build); 2 unlinked purple documents sit outside any membrane. |
| [gateway-flow-dark.png](gateway-flow-dark.png) | Estate `Gateway` popped | 3D Flow · `Graphite Vivid` | Two independent Flow membranes (`Gateway` + `Estate.sln` pair, `9.7 ms` build) coexisting cleanly beside collapsed `Contracts · 5` wrapper (`0` rest draws). |
| [gateway-flow-paper.png](gateway-flow-paper.png) | Estate `Gateway` popped | 3D Flow · `Paper` | Warm-ink Fresnel silhouette over translucent vellum glass on light `Paper` ground with sharp hairline seams and soft floor shadows. |
| [gateway-structure-dark.png](gateway-structure-dark.png) | Estate `Gateway` | 3D Structure · `Graphite Vivid` | S1 direct open-directory membranes (`Gateway` + `Scan root`, `8.0 ms` build) — `Controllers/PaymentsController.cs` (collapsed single-file `loneNames` child folder) stays cleanly outside `Gateway`'s membrane; collapsed child shells remain intact. |
| [zero-openings-dark.png](zero-openings-dark.png) | `link-targets` | 3D Flow · `Graphite Vivid` | 0-opening closed room (`openingCount = 0`, `openingLight = 0.000`, 2 chamber draw calls) for side-by-side ambient contrast against sunlit multi-opening rooms. |
