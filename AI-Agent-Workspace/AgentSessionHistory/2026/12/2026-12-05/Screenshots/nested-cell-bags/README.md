# 3D Nested Directory Cell Bags Inside Veiled Shells (2026-12-05)

Matched **before / after** visual verification at `1280×800` in **Graphite Vivid** and **Paper** across two large real open-source repositories where top-level directory shells exceed the `DRAWN_FILES = 2048` budget (`dnn-platform` at 10,750 files and `websitepanel-trunk` at 3,965 files), plus this repository (`1,840` files) as a regression baseline.

## Design Constants (`packages/explorer/src/client/views/forceGraphShells.ts`)

- `VEILED_BAG_DEPTH = 4` — descend up to four directory levels (`0..3`) inside a veiled body or veiled child directory.
- `VEILED_MIN_RADIUS_SHARE = 0.1` — visible-size floor (`10%` of outer body radius), skipping subdirectories too small to read from outside.
- `VEILED_MAX_BAGS = 40` — cap per veiled body (and across veiled subtrees of one body), bounding WebGL balloon draw cost while prioritizing shallower and larger chambers first.
- `VEILED_MIN_COVERED_SHARE = 0.25` — only replace a milky veil when admitted child bags cover at least `25%` of that container's files, keeping flat and mostly-flat folders as honest milky spheres.
- Any bag holding admitted child bags renders translucent (`veiled: false`) so it never occludes its interior; leaf bags where recursion stops render milky (`veiled: true`). Zero extra file dots are drawn.

## Before vs. After Comparisons

| Repository & Palette | Before (blank veiled ball) | After (nested cell bags) | Measured WebGL Balloons & Settle Time |
| --- | --- | --- | --- |
| `dnn-platform` (10,750 files), Graphite Vivid | `dnn-platform-before-graphite.png` | `dnn-platform-after-graphite.png` | `DNN Platform · 5,936`: 1 milky ball → **35 bags** (15 translucent, 20 veiled, depth 0..3); `Dnn.AdminExperience · 2,588`: 1 milky ball → **40 bags** (19 translucent, 21 veiled, depth 0..2); 0 extra file dots; settled in 3.6 s vs 3.7 s before |
| `dnn-platform` (10,750 files), Paper | `dnn-platform-before-paper.png` | `dnn-platform-after-paper.png` | Same 85 scene balloons (44 translucent, 41 veiled); crisp container rims and soft veiled inner chambers on light ground; settled in 3.3 s vs 3.6 s before |
| `websitepanel-trunk` (3,965 files), Graphite Vivid | `websitepanel-before-graphite.png` | `websitepanel-after-graphite.png` | `Sources · 3,467`: 1 giant featureless ball → **19 bags** (4 translucent, 15 veiled, depth 0..3), clearly revealing `WebsitePanel.WebPortal` → `DesktopModules` → `WebsitePanel` (5 sub-chambers) & `Ecommerce` plus outer server/provider/tool bags; settled in 3.5 s vs 3.5 s before |
| This repository (1,840 files), Graphite Vivid & Paper | `repo-3d-before-graphite.png`, `repo-3d-before-paper.png` | `repo-3d-after-graphite.png`, `repo-3d-after-paper.png` | Identical 287 translucent balloons and 1,811 file dots (`tests · 1,029`, `packages · 591`, `scripts · 182`); zero regressions |

## Visual Inspection Notes

- **No opaque occlusion:** Every intermediate container chamber (`Website`, `Library`, `Providers`, `ClientSide`, `WebsitePanel.WebPortal`, `DesktopModules`, etc.) renders with a clear glass center and crisp Fresnel rim, cleanly exposing its nested leaf chambers on both dark and light palettes.
- **Honest proportions and bounds:** Every nested bag uses the exact packed coordinates and radius from `bubbleOf`, so siblings stand apart without overlap or clipping through their parent membrane.
- **Healthy draw cost:** Total balloons on the 10,750-file `dnn-platform` scene rose from 12 to 85 (far below this repository's 287 unveiled balloons) with zero extra file dots and unchanged settle time (~3.5 s).
