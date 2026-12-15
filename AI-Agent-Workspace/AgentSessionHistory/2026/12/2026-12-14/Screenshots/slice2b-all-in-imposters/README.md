# Slice 2B All-In Bottom-Up Electron-Density Imposters Showcase

_December 14, 2026 · Integrated `day/2026-12-14` build combining **Slice 2A** (`C`-default weighted 3D Flow membranes), **Slice 2B-1** (outer concave SDF skins + zero-copy `RGBAFloat` `DataTexture` + concave `hullExit` + retired `"cloud"`/`"cloud-rim"`), and **Slice 2B-2** (bottom-up concave SDF inner chambers + 3D spatially localized kind-density veiled leaves + retired `SphereGeometry` balloons & 2D `marbleAtlas`)._

## Keeper Screenshots (`0` WebGL errors, `0.00 px` wire-to-skin gaps across all scenes)

1. **[`slice2b2-repo-hub-dark.png`](slice2b2-repo-hub-dark.png)** — `packages/engine/src/live-docs/history` popped (`Show Tests` off, `Graphite Vivid`): live `history` membrane alongside collapsed `explorer/src · 16`, `generator/src/history · 5`, `engine/src · 6`, and `live-documentation · 3` (`4` nested concave SDF inner chambers, `916` tris, `11` draw calls, `0.00 px` wire gap). Zero convex hulls or spherical balloons remain.

   ![`packages/engine/src/live-docs/history` popped on Graphite Vivid](slice2b2-repo-hub-dark.png)

2. **[`slice2b2-repo-hub-paper.png`](slice2b2-repo-hub-paper.png)** — Identical view on `Paper` light ground (`11` draw calls, `0.00 px` wire gap): crisp warm-ink Fresnel glass-within-glass across live membranes, outer collapsed skins, and inner nested chambers.

   ![`packages/engine/src/live-docs/history` popped on Paper](slice2b2-repo-hub-paper.png)

3. **[`slice2b2-scanroot-flow-dark.png`](slice2b2-scanroot-flow-dark.png)** — `Live-Documentation` Scan-root 3D Flow (`97` outer concave SDF communities + `111` nested concave SDF inner chambers = **`140,024` total triangles**, `43%` fewer than Slice 2B-1's `247k` with legacy `SphereGeometry` balloons, `10` draw calls, `0.00 px` wire gap).

   ![Live-Documentation Scan-root 3D Flow on Graphite Vivid](slice2b2-scanroot-flow-dark.png)

4. **[`slice2b2-veiled-mixed-dark.png`](slice2b2-veiled-mixed-dark.png)** — Real **10,854-file `DNN Platform`** in 3D Structure (`6` outer concave SDF skins + `266` nested concave SDF chambers including **`31` veiled mixed-kind leaves** + `4,004` live file spheres = **`96,578` total triangles in `10` draw calls**): spatially localized blue implementation lobes beside green test lobes inside frosted concave veiled leaves with full 3D orbit parallax.

   ![10,854-file DNN Platform in 3D Structure on Graphite Vivid](slice2b2-veiled-mixed-dark.png)

5. **[`slice2b2-veiled-mixed-paper.png`](slice2b2-veiled-mixed-paper.png)** — Identical **10,854-file `DNN Platform`** view on `Paper` light ground (`10` draw calls): slate-navy code lobes beside plum-violet test lobes re-tinted via live palette uniforms in `0 ms` with zero SDF re-bake.

   ![10,854-file DNN Platform in 3D Structure on Paper](slice2b2-veiled-mixed-paper.png)
