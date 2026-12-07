# 3D Spatial Perspective Lighting & Paper Palette Eyestrain Fix (2026-12-07)

**Status:** Current probe record (`2026-12-07`, Builder 2).
**Baseline commit:** `8111e3df5` (`day/2026-12-07`).

## Diagnosis

### 1. Why Paper 3D Caused Phase-Contrast Eyestrain
Inspecting the baseline Paper captures (`before-01-repo-flow-paper.jpg`, `before-02-repo-structure-paper.jpg`, `before-07-estate-sun-paper.jpg`) exposed four compounding causes:
- **Multiplicative Lambert blackout on dark ink spheres:** Paper's dark ink kinds (`#0b2b59` Implementation at linear luminance `0.025`, `#5b2800` Asset at `0.036`, `#672f82` Test at `0.068`) absorb >95% of Lambertian diffuse light. Even under high `AmbientLight` (`Math.PI`), shadowed undersides dropped to luminance `0.0157` (`bgLum = 0.8562`) with zero reflected light from the bright surrounding stage — reading like razor-cut phase-contrast microscope silhouettes.
- **Stage brighter than surrounding chrome:** `PAPER.scene.ground` (`#f1eee7`, lum `0.8562`) was brighter than the sidebar (`#efebe3`) and used cold clinical lights (`#cccccc` / `#ffffff`) with a single top-dead-center `(0, 1, 0)` directional light.
- **Paper 3D wires & faded labels:** Faint rest-state wires (`alpha = 0.14`) were double-faded by depth fog (`76%` color wash + `70%` alpha decay -> `alpha ~ 0.04`), nearly vanishing on light paper; faded context labels (`.force-graph-label[data-context="true"]`) sat at `opacity: 0.45` and washed out (`explorer/src · 34`).
- **Native `color-scheme` unset:** `getComputedStyle(document.documentElement).colorScheme` returned `"normal"`, leaving scrollbars and native `<select>` controls unstyled for Paper vs. dark palettes.

### 2. Spatial Perspective Lighting Architecture (`forceGraphLighting.ts`)
Built as a pure, zero-hardcoded-hue module shared identically by **both** free spheres (`MeshLambertMaterial`) and analytic per-sample shell files (`ContainedSphereMaterial`):
1. **Architectural 3-light rig (`spatialLightRig`):** Replaces flat overhead-only lighting with an angled overhead `DirectionalLight` `(-0.38, 0.86, 0.48)`, a `HemisphereLight` (overhead sky + stage floor bounce), and tuned `AmbientLight`, derived strictly from `activePalette()` and the active World Map sky (`html[data-world-sky="dark"]` -> `"moon"`, else `"sun"`, live-observed via `MutationObserver` and exposed via `SpatialRenderer.setWorldSky`).
2. **Paper / light-ground stage bounce:** Calmed `PAPER.scene.ground` to `#ede9e0` (`lum 0.8166`, recessed calmly under `#efebe3` sidebar while clearing every OKLab, CVD, and WCAG >= 3:1 check with zero 2D palette changes), warmed `PAPER.scene.ambientLight` (`#ebe5d8`) and `directionalLight` (`#fffbf2`), and added energy-conserving dielectric Fresnel stage wrap, underside paper bounce, broad overhead softbox sheen, and hue-preserving dark-albedo lift so dark ink spheres sit *in* the warm paper stage rather than punching black holes through it.
3. **World Map sky doorway illumination:** Nodes carrying external World Map openings (`hasExternalDoorway`, matching 2D's `isSymbolDoorway` rule: `OPENING_KINDS` or non-empty `openings`, never bare shared contracts) carry `spatialDoorway` and receive an apical (`+Y`) sunlit golden cap (`palette.doorway.sun`) or cool silvery-blue moonlit cap (`palette.doorway.moon`) using hue-faithful crown blending so warm gold never clips to white over saturated blue spheres.
4. **Dark-palette cluster-emitted bounce illumination (`computeClusterLights`):** In dark palettes (`groundKey === "dark"`), up to **6 prominent settled clusters** are extracted in O(N) via deterministic spatial-grid binning + greedy consolidation across both free spheres (`nodes`) and interior shell clusters (`unitFiles` + veiled bags), recomputed **only when layout settles or appearance/data changes** (zero CPU work during camera orbits; optional explicit override via `renderer.setClusterLights(...)`). Evaluated per fragment with wrap diffuse `max(0.0, (dot(N, L) + 0.35) / 1.35)` and soft radius-scaled inverse-square falloff — **zero extra draw calls, zero shadow maps**.
5. **Unambiguous dimming guarantee:** Dimmed bodies (`opacity <= 0.35`) emit zero cluster bounce, and received bounce + doorway catchlight are multiplied by `smoothstep(0.35, 0.85, vSpatialOpacity)`, so hover/selection dimming always wins. Hollow unsupported spheres (`vHollow > 0.5`) remain unlit outlines.

---

## Performance & Luminance Measurements

Measured in headless Chromium on **ANGLE (D3D12 / NVIDIA GeForce RTX 3090)** over 45 forced camera-orbit frames per scene (`gl.finish()` synced), comparing baseline (`8111e3df5`) vs. final Pass 3:

| Scene | Draw Calls (Before -> After) | Programs | Triangles | CPU Avg ms (Before -> After) | Full GPU+CPU Avg ms (Before -> After) | `color-scheme` (Before -> After) |
| --- | --- | --- | --- | --- | --- | --- |
| Live-Docs 3D Flow root (Graphite Vivid, 4 cluster lights) | **5 -> 5** (+0) | 8 -> 8 | 169,584 | 0.138 -> 0.169 | 0.196 -> 0.231 (+0.035 ms) | `normal` -> `dark` |
| Live-Docs 3D Flow root (Paper, stage bounce) | **5 -> 5** (+0) | 8 -> 8 | 169,584 | 0.142 -> 0.138 | 0.182 -> 0.187 (+0.005 ms) | `normal` -> `light` |
| Live-Docs 3D Flow pinned (Graphite Vivid) | **6 -> 6** (+0) | 8 -> 8 | 12,664 | 0.231 -> 0.180 | 0.278 -> 0.240 (-0.038 ms) | `normal` -> `dark` |

**Paper 3D Luminance & Contrast Relief (Before -> After):**

| Scene | Stage `bgLum` | Darkest Foreground `fgMinLum` | Foreground Mean `fgMeanLum` | Stage-to-Mean Ratio | Context Label Opacity |
| --- | --- | --- | --- | --- | --- |
| Live-Docs Flow root (Paper) | `0.8562` -> `0.8166` | `0.0157` -> `0.0401` (2.6× lift) | `0.2863` -> `0.3779` | `2.69` -> `2.03` | — |
| Live-Docs Pinned (Paper) | `0.8562` -> `0.8166` | `0.0232` -> `0.1252` (5.4× lift) | `0.4488` -> `0.4697` | `1.82` -> `1.67` | `0.45` -> `0.76` |
| Live-Docs Structure (Paper) | `0.8562` -> `0.8166` | `0.0168` -> `0.1132` (6.7× lift) | `0.5817` -> `0.5773` | `1.43` -> `1.38` | — |
| Estate Whole Flow (Paper) | `0.8562` -> `0.8166` | `0.0188` -> `0.1223` (6.5× lift) | `0.4612` -> `0.5106` | `1.77` -> `1.55` | — |

---

## Visual Comparison & Cold-Eyed Critique

### 1. Paper Palette: Phase-Contrast Fix, Wires, Context Labels & Structure

| View | Before | After |
| --- | --- | --- |
| **Live-Docs 3D Flow Root (Paper)** | ![Before Flow Paper](before-01-repo-flow-paper.jpg) | ![After Flow Paper](after-01-repo-flow-paper.jpg) |
| **Live-Docs 3D Pinned (Paper)** | ![Before Pinned Paper](before-01b-repo-pinned-paper.jpg) | ![After Pinned Paper](after-01b-repo-pinned-paper.jpg) |
| **Live-Docs 3D Structure (Paper)** | ![Before Structure Paper](before-02-repo-structure-paper.jpg) | ![After Structure Paper](after-02-repo-structure-paper.jpg) |
| **Live-Docs Hover Dimming (Paper)** | ![Before Hover Paper](before-03-repo-hover-paper.jpg) | ![After Hover Paper](after-03-repo-hover-paper.jpg) |

**What improved:**
- Dark navy implementation spheres (`#0b2b59`) in `coreTypes.ts · 501`, `graph.ts · 392`, and `tests · 1,096` no longer read as harsh black cutouts against glaring white; they read as satin-glazed ceramic indigo beads lit by warm archival paper `#ede9e0`.
- An early tuning pass over-lifted `#b32a6c` Document spheres into pastel pink and made `#0b2b59` slightly dusty grey; replacing additive blow-out with energy-conserving Fresnel `mix` + darkness-weighted diffuse lift restored rich archival rose-magenta (`after-01b`) and deep sapphire-indigo (`after-01`).
- Faded 3D context label `explorer/src · 34` (`after-01b`) is clearly legible at `opacity: 0.76` while remaining distinctly calmer than focused/hovered labels.
- Hovering `change-over-time/README.md` (`after-03`) dims unrelated spheres and the shell cleanly into the paper without lingering sheen.

### 2. Dark Palettes: 3-Light Sculpting, Cluster Bounce & Dimming Guarantee

| View | Before | After |
| --- | --- | --- |
| **Live-Docs 3D Flow Root (Graphite Vivid)** | ![Before Flow Graphite](before-04-repo-flow-graphite.jpg) | ![After Flow Graphite](after-04-repo-flow-graphite.jpg) |
| **Live-Docs 3D Flow Root (Moonlit Ink)** | ![Before Flow Moonlit](before-06-repo-flow-moonlit.jpg) | ![After Flow Moonlit](after-06-repo-flow-moonlit.jpg) |
| **Live-Docs Hover Dimming (Graphite Vivid)** | ![Before Hover Graphite](before-05-repo-hover-graphite.jpg) | ![After Hover Graphite](after-05-repo-hover-graphite.jpg) |

**What improved:**
- On `Live-Documentation` Flow root (`after-04`, `after-06`), 4 settled cluster lights sit on the major clusters (`coreTypes.ts · 501`, `still-picture.ts · 234`, `graph.ts · 392`, `registry.ts · 66`, intensities `1.15 / 0.99 / 0.84 / 0.36`). Outer smaller clusters (`registry.ts · 66`, bottom-left & lower-right islands) catch soft directional bounce light on their facing sides while keeping cool shadowed backsides.
- Hovering `change-over-time/README.md` (`after-05`) gates off cluster bounce on all dimmed nodes (`opacity = 0.14`), preserving strict focus isolation.

### 3. World Map Sky Doorway Illumination: Sun vs. Moon on `estate` (9 Doorway Files of 36)

| Palette | Before (Sun / Moon identical) | After — Daytime Sun (`data-world-sky="light"`) | After — Nighttime Moon (`data-world-sky="dark"`) |
| --- | --- | --- | --- |
| **Paper** | ![Before Estate Paper](before-07-estate-sun-paper.jpg) | ![After Estate Sun Paper](after-07-estate-sun-paper.jpg) | ![After Estate Moon Paper](after-08-estate-moon-paper.jpg) |
| **Graphite Vivid** | ![Before Estate Graphite](before-09-estate-sun-graphite.jpg) | ![After Estate Sun Graphite](after-09-estate-sun-graphite.jpg) | ![After Estate Moon Graphite](after-10-estate-moon-graphite.jpg) |
| **Moonlit Ink** | ![Before Estate Moonlit](before-11-estate-sun-moonlit.jpg) | ![After Estate Sun Moonlit](after-11-estate-sun-moonlit.jpg) | ![After Estate Moon Moonlit](after-12-estate-moon-moonlit.jpg) |

**What improved:**
- All 9 external doorway files in `estate` (`PaymentsController.cs`, `PaymentHub.cs`, `PaymentService.cs`, SQL objects, etc.) wear a crisp apical (`+Y`) golden sunlit cap under daytime World Map sky and flip live to a cool silvery-blue moonlit cap under nighttime sky across all three palettes, while bare internal files and shared contracts (`Contracts/IPaymentHub.cs`) keep their pure kind hue.
- In Paper (`after-07`, `after-08`), previously near-invisible `0.14`-alpha rest wires are now legible calm graphite ink hairlines without jaggedness.

### Honest Remaining Rough Edges
- **Single-kind codebases & cluster bounce hue contrast:** On `Live-Documentation`, all 4 largest clusters are dominated by `Implementation` blue (`rgb ≈ [0.06..0.22, 0.31..0.43, 0.96]`), so cluster bounce shows primarily as directional brightness/rim orientation rather than contrasting multi-hue color bleed (multi-hue bleed is strongest where a large test/doc cluster sits beside an implementation cluster).
- **Doorway files inside collapsed directory/community shells:** Free spheres read `node.publicSymbolsExtended` automatically; files drawn inside collapsed shells (`SpatialWrapperUnit`) support an optional `doorway?: boolean` field in `forceGraphBatches.ts`, which `forceGraphView.ts` can pass on merge if doorway catchlights are also wanted on shell-interior dots.
- **Moonlight distinction on Moonlit Ink:** Moonlit Ink's `Implementation` color (`#a8d2ff`, pale ice-periwinkle) is already close in hue to `doorway.moon.beam` (`#dceaff`), so nighttime moonlit doorways read more subtly on Moonlit Ink (`after-12`) than golden daytime sunlit doorways (`after-11`) or Graphite Vivid / Paper doorways (`after-08`, `after-10`).
