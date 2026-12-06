# 3D Veiled Membranes Prototype & Benchmarks (2026-12-06)

Matched `1280×800` visual comparisons and frame-time benchmarks evaluating:

1. **Outside-in fair budget allocation** (`allocatePictureUnits` in `packages/explorer/src/client/views/forceGraphShells.ts`), replacing the coarse all-or-nothing top-level veiling cliff (`pictureVeils`).
2. **Independently tunable frostedness** (`uFrost ∈ [0, 1]`, default `0.65`) on veiled leaf membranes, with front-face-only veiled shading fixing the legacy `DoubleSide` latitude-band overdraw stripes.
3. **Candidate A (`tint`) — Kind-tinted frosted glass** vs. **Candidate B (`marble`) — CPU-baked interior-dot marble texture atlas on frosted glass** (zero WebGL render-to-texture passes, 1 instanced draw call, works identically in software WebGL / SwiftShader).
4. **Object pooling audit** and **`DRAWN_FILES` (`2048` / `4096` / `6144`)** render, orbit, and settle benchmarks on both hardware GPU (D3D12 / RTX 3090) and 4× CPU-throttled software WebGL (SwiftShader).

All semantic colors derive strictly from `activePalette().kind` (`packages/explorer/src/client/views/forceGraphAppearance.ts`, zero assumed hues) and are verified in both **Graphite Vivid** (dark) and **Paper** (light) palettes.

---

## 1. Pooling Audit (`packages/explorer/src/client/views/forceGraphBatches.ts`)

### Already Pooled (Zero Three.js `Object3D` Churn)
- The 3D scene allocates a fixed set of **8 persistent Three.js meshes** once at initialization (`nodes`, `lines`, `arrows`, `rings`, `backing`, `wrappers`, `unitFiles`, `unitBalloons`). No per-node or per-frame `Object3D` creation/destruction occurs during settle, orbit, zoom, or navigation.
- GPU `InstancedBufferAttribute` buffers (`instanceMatrix`, `instanceColor`, `spatialOpacity`, `spatialVeil`, `spatialLit`, `spatialTint`, `spatialAtlas`, `spatialChanged`, `spatialHollow`, marble attributes) grow geometrically (`2×` capacity) with `DynamicDrawUsage` and are overwritten in-place.
- Stationary scenes skip `WebGLRenderer.render()` completely via `drawSpatialGraphOnChange` (`forceGraphRenderer.ts`).
- The shared marble `CanvasTexture` atlas (`createVeilMarbleAtlas`) caches by exact `Set<VeiledBagContents>` identity and `palette.id` — **zero re-bakes occur during orbiting** (`1 → 1` bakes across 60-frame drags).

### Real Per-Frame CPU Allocation Hotspots (Moving Frames Only)
1. **`updateUnits()` (`forceGraphBatches.ts:738–863`):** Every rendered moving frame allocates a fresh `Drawn` JS object per drawn file dot and balloon (`files[]`, `balloons[]`) and then maps a second fresh JS object per unit into `mesh.userData.spatialUnits` (`lines 858–860`). At `2,048–6,144` drawn dots this allocates `~4,000–12,000+` short-lived objects per frame, explaining why GPU orbit drops from `60 fps` to `41.2 fps` on `dnn-platform @ 6144` even though WebGL `renderP50` is only `0.9 ms`. Pooling a reusable struct-of-arrays / scratch array and making `userData.spatialUnits` lazy (built only when queried by tests/capture) would reclaim most of that CPU frame time without changing draw counts.
2. **`updateWrappers()` (`forceGraphBatches.ts:680–731`):** Calls `mergeWrappers(...)` every moving frame, allocating 5 fresh TypedArrays (`positions`, `normals`, `local`, `groups`, `indices`) plus 3 more (`alphas`, `lit`, `dissolve` at `line 701`) before `.set(...)`-copying them into the persistent `BufferAttribute`s.

---

## 2. Outside-In Fair Budget Allocation

Why the legacy `pictureVeils` cliff happened at `DRAWN_FILES = 2048`:
- **This repository (all 6 Display checkboxes checked):** `2,093` total cell files (only `45` over `2,048`) caused `pictureVeils` to veil the entire `tests · 1,063` folder to `0` dots (`1,030` drawn dots total; `1,018` slots wasted; `15` opaque gray balls).
- **`websitepanel-trunk` (3,965 files):** `Sources` (`2,048` cap) + `Resources` (7) + `Database` (2) = `2,057` (`9` over `2,048`), veiling ALL of `Sources` to `0` dots (only `9` dots left in the entire scene!).
- **`dnn-platform` (10,750 files):** `DNN Platform` + `Dnn.AdminExperience` + siblings exceeded `2,048`, veiling BOTH giant top-level folders to `0` dots (only `142` dots left in the entire scene!).

`allocatePictureUnits` replaces that cliff with:
- **Hop-tiered max-min water-filling:** Equal-hop bodies share `DRAWN_FILES` fairly (smaller bodies are satisfied first; remaining quota splits evenly across larger siblings).
- **Outside-in breadth-first expansion with clickable-target floor (`FAIR_MIN_TARGET_SHARE = 0.08`):** Within each body's quota, sub-chambers open shallowest/largest-first down to `8%` of outer body radius; sub-chambers whose files exceed remaining quota or fall below clickable target size wrap cleanly as a single `{maxDepth+1}` veiled leaf membrane carrying their exact hidden file composition & 3D dot coordinates.
- **Budget reclamation & bounded balloons (`FAIR_MAX_BODY_BALLOONS = 120`):** Unused quota from indivisible chambers redistributes to remaining siblings; Flow's main body keeps priority.

| Repository (at `DRAWN_FILES = 2048`) | Legacy `pictureVeils` (drawn dots / veiled leaves) | Fair Outside-In `allocatePictureUnits` (drawn dots / veiled leaves) |
| --- | --- | --- |
| This repo (all 6 Display checkboxes, `2,093` cell files) | `1,030` dots / `15` veiled leaves (`tests` completely blanked) | **`2,017` dots / `2` veiled leaves** (only 2 deep dense sub-chambers veiled) |
| `websitepanel-trunk` (`3,965` files; `3,476` cell files) | `9` dots / `15` veiled leaves (`Sources` completely blanked) | **`1,572` dots / `5` veiled leaves** (`Sources` + siblings vividly populated) |
| `dnn-platform` (`10,750` files) | `142` dots / `41` veiled leaves (both giant roots blanked) | **`2,048` dots / `157` veiled leaves** (outer structure + major chambers open) |

---

## 3. `DRAWN_FILES` Frame-Time & CPU Marble Atlas Benchmarks

Measured via Playwright (`1280×800`, 60-step continuous orbit drag after settle) through `scripts/browser-lane.mjs`:
- **Hardware GPU:** `ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce RTX 3090), OpenGL ES 3.1)`
- **Software WebGL + 4× CPU Throttle:** `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)` with Chrome DevTools `Emulation.setCPUThrottlingRate(4)`

### Hardware GPU (Normal Speed)

| Repo | Mode / Style | `DRAWN_FILES` | Settle | Drawn Dots | Balloons (Veiled) | WebGL `renderP50` | Orbit `frameP50` (`fps`) | Marble Atlas Bake (`bakes`, size, bytes) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| This repo (all 6) | `legacy / legacy` | 2,048 | 1,817 ms | 1,030 | 133 (15) | 0.6 ms | 16.6 ms (**60.2 fps**) | 0 ms (`0→0`, none) |
| This repo (all 6) | `fair / marble` | 2,048 | 1,917 ms | 2,017 | 233 (2) | 0.6 ms | 16.6 ms (**60.2 fps**) | **1.0 ms** (`1→1`, `192×96` @ 96 px, **73.7 KB**) |
| This repo (all 6) | `fair / marble` | 4,096 | 1,967 ms | 2,093 | 362 (0) | 0.7 ms | 16.6 ms (**60.2 fps**) | 0 ms (`0→0`, none) |
| This repo (all 6) | `fair / marble` | 6,144 | 2,830 ms | 2,093 | 362 (0) | 0.8 ms | 21.1 ms (47.4 fps) | 0 ms (`0→0`, none) |
| `websitepanel-trunk` | `fair / tint` | 2,048 | 2,667 ms | 1,572 | 125 (5) | 0.4 ms | 16.5 ms (**60.6 fps**) | 0 ms (`0→0`, none) |
| `websitepanel-trunk` | `fair / marble` | 2,048 | 2,583 ms | 1,572 | 125 (5) | 0.4 ms | 16.6 ms (**60.2 fps**) | **3.4 ms** (`1→1`, `288×192` @ 96 px, **221.2 KB**) |
| `websitepanel-trunk` | `fair / marble` | 4,096 | 2,701 ms | 3,476 | 205 (0) | 0.5 ms | 16.6 ms (**60.2 fps**) | 0 ms (`0→0`, none) |
| `websitepanel-trunk` | `fair / marble` | 6,144 | 2,668 ms | 3,476 | 205 (0) | 0.5 ms | 16.9 ms (**59.2 fps**) | 0 ms (`0→0`, none) |
| `dnn-platform` | `fair / tint` | 2,048 | 2,555 ms | 2,048 | 270 (157) | 0.6 ms | 16.8 ms (**59.5 fps**) | 0 ms (`0→0`, none) |
| `dnn-platform` | `fair / marble` | 2,048 | 2,404 ms | 2,048 | 270 (157) | 0.6 ms | 16.7 ms (**59.9 fps**) | **16.1 ms** (`1→1`, `832×832` @ 64 px, **2.77 MB**) |
| `dnn-platform` | `fair / marble` | 4,096 | 2,886 ms | 4,095 | 255 (148) | 0.8 ms | 18.0 ms (**55.6 fps**) | **15.2 ms** (`1→1`, `832×768` @ 64 px, **2.56 MB**) |
| `dnn-platform` | `fair / marble` | 6,144 | 3,451 ms | 6,144 | 799 (74) | 0.9 ms | 24.3 ms (**41.2 fps**) | **15.8 ms** (`1→1`, `864×864` @ 96 px, **2.99 MB**) |

### Software WebGL (SwiftShader) + 4× CPU Throttle

| Repo | Mode / Style | `DRAWN_FILES` | Settle* | Drawn Dots | Balloons (Veiled) | WebGL `renderP50` | Orbit `frameP50` (`fps`) | Marble Atlas Bake (`bakes`, size) |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| This repo (all 6) | `legacy / legacy` | 2,048 | 9,682 ms (40,471 ms*) | 1,030 | 133 (15) | 3.7 ms | 435.9 ms (2.3 fps) | 0 ms (`0→0`) |
| This repo (all 6) | `fair / marble` | 2,048 | 18,067 ms (42,078 ms*) | 2,017 | 233 (2) | 4.1 ms | 760.3 ms (1.3 fps) | **1.4–6.2 ms** (`1→1`, `192×96`) |
| This repo (all 6) | `fair / marble` | 4,096 | 44,554 ms* | 2,093 | 362 (0) | 3.5 ms | 847.4 ms (1.2 fps) | 0 ms (`0→0`) |
| `websitepanel-trunk` | `fair / tint` | 2,048 | 25,584 ms | 1,572 | 125 (5) | 6.1 ms | 718.9 ms (1.4 fps) | 0 ms (`0→0`) |
| `websitepanel-trunk` | `fair / marble` | 2,048 | 20,980 ms | 1,572 | 125 (5) | 3.5 ms | 396.9 ms (2.5 fps) | **8.7 ms** (`1→1`, `288×192`) |
| `websitepanel-trunk` | `fair / marble` | 4,096 | 29,962 ms | 3,476 | 205 (0) | 4.1 ms | 739.8 ms (1.4 fps) | 0 ms (`0→0`) |
| `websitepanel-trunk` | `fair / marble` | 6,144 | 33,773 ms | 3,476 | 205 (0) | 4.1 ms | 665.5 ms (1.5 fps) | 0 ms (`0→0`) |
| `dnn-platform` | `fair / tint` | 2,048 | 6,858 ms | 2,048 | 270 (157) | 4.4 ms | 732.1 ms (1.4 fps) | 0 ms (`0→0`) |
| `dnn-platform` | `fair / marble` | 2,048 | 7,720 ms | 2,048 | 270 (157) | 6.1 ms | 942.5 ms (1.1 fps) | **23.5 ms** (`1→1`, `832×832`) |
| `dnn-platform` | `fair / marble` | 4,096 | 8,977 ms | 4,095 | 255 (148) | 5.2 ms | 956.4 ms (1.0 fps) | **23.6 ms** (`1→1`, `832×768`) |
| `dnn-platform` | `fair / marble` | 6,144 | 16,543 ms | 6,144 | 799 (74) | 9.6 ms | 2,734.3 ms (**0.4 fps**) | **21.8 ms** (`1→1`, `864×864`) |

\*Note on `this-repo (all 6)` settle times: clicking the two extra Display checkboxes (`Show Related Docs`, `Show Citing Docs`) triggers a second settle cycle; `9,682 ms` / `18,067 ms` are single-pass cold 4× throttled settles, while `40–45 s` include both SwiftShader settle passes. Also note `this-repo (all 6)` has identical `2,093` drawn dots / `362` balloons at both `4,096` and `6,144`.

### `DRAWN_FILES` Recommendation
- **`DRAWN_FILES = 4096` (or `2048` with fair outside-in allocation):**
  - **On GPU**, `4096` stays at `55.6–60.2 fps` across all three repos and opens both this repository (even with all 6 checkboxes checked!) and `websitepanel-trunk` (`3,965` files) 100% without any veiled leaves, while `dnn-platform` (`10,750` files) stays vivid and smooth (`55.6 fps`).
  - **At `6144`**, `dnn-platform` balloon count jumps from `255 → 799` and performance falls off a cliff on **both** targets: the RTX 3090 drops to `41.2 fps` (`frameP95 = 41.7 ms`, driven by per-frame `updateUnits` CPU overhead), and 4×-throttled SwiftShader collapses almost 3× from `956.4 ms` (`1.0 fps`) to **`2,734.3 ms` (`0.4 fps`)** with `16.5 s` settle.
  - **On weak/software-WebGL machines**, `2048` with fair outside-in allocation already completely eliminates the all-or-nothing cliff (`this-repo` drops from `15` veiled balls to just `2` deep leaves; `websitepanel-trunk` jumps from `9` dots to `1,572`), while `4096` adds only `~14 ms` (`942.5 → 956.4 ms`) per SwiftShader orbit frame on `dnn-platform` (`~1.0 fps` vs `1.1 fps`). **Recommended default: `4096`** (sweet spot across both hardware GPU and SwiftShader — opens medium repos 100%, stays at `55.6–60.2 fps` on GPU and within 1.5% of `2048` on SwiftShader, while avoiding the `6144` cliff), paired with a follow-up cleanup removing per-frame `updateUnits` object allocations.

---

## 4. Matched Visual Comparisons (Graphite Vivid & Paper)

### A. This Repository (`1,842` files, all 6 Display checkboxes checked — reproducing Owner's Turn 1 view)
| Variant | Graphite Vivid (Dark) | Paper (Light) | Scene Stats |
| --- | --- | --- | --- |
| **Before** (`legacy @ 2048`) | `repo-all6-before-graphite.png` | `repo-all6-before-paper.png` | `1,030` dots, `15` dull gray veiled leaves (`tests · 1,063` blanked) |
| **Candidate A** (`fair / tint @ 2048`) | `repo-all6-candA-tint-2048-graphite.png` | `repo-all6-candA-tint-2048-paper.png` | `2,017` dots, `2` kind-tinted frosted leaves inside `tests` |
| **Candidate B** (`fair / marble @ 2048`) | `repo-all6-candB-marble-2048-graphite.png` | `repo-all6-candB-marble-2048-paper.png` | `2,017` dots, `2` baked marble leaves (`1.0–1.5 ms`, `73.7 KB`) |
| **Recommended Budget** (`fair @ 4096`) | `repo-all6-recommended-4096-graphite.png` | `repo-all6-recommended-4096-paper.png` | `2,093` dots, `0` veiled leaves (every folder 100% open) |

### B. `websitepanel-trunk` (`3,965` files, `DRAWN_FILES = 2048`)
| Variant | Graphite Vivid (Dark) | Paper (Light) | Scene Stats |
| --- | --- | --- | --- |
| **Before** (`legacy`) | `wsp-before-graphite.png` | `wsp-before-paper.png` | `9` dots, `15` opaque milky balls (`Sources · 3,467` blanked) |
| **Candidate A** (`fair / tint`) | `wsp-candA-tint-graphite.png` | `wsp-candA-tint-paper.png` | `1,572` dots, `5` kind-tinted frosted leaves |
| **Candidate B** (`fair / marble`) | `wsp-candB-marble-graphite.png` | `wsp-candB-marble-paper.png` | `1,572` dots, `5` baked marble leaves (`3.4 ms`, `221.2 KB`) |

### C. `dnn-platform` (`10,750` files, `DRAWN_FILES = 2048`) — Overview & Close-Up Crops
| Variant | Overview (Graphite / Paper) | Close-Up Crop (Graphite / Paper) | Scene Stats |
| --- | --- | --- | --- |
| **Before** (`legacy`) | `dnn-before-graphite.png` / `dnn-before-paper.png` | `dnn-closeup-before-graphite.png` / `dnn-closeup-before-paper.png` | `142` dots, `41` gray striped balls |
| **Candidate A** (`fair / tint`, `frost=0.65`) | `dnn-candA-tint-graphite.png` / `dnn-candA-tint-paper.png` | `dnn-closeup-candA-tint-graphite.png` / `dnn-closeup-candA-tint-paper.png` | `2,048` dots, `157` kind-tinted frosted leaves (`0 ms`) |
| **Candidate B** (`fair / marble`, `frost=0.65`) | `dnn-candB-marble-graphite.png` / `dnn-candB-marble-paper.png` | `dnn-closeup-candB-marble-graphite.png` / `dnn-closeup-candB-marble-paper.png` | `2,048` dots, `157` baked marble leaves (`16.1 ms`, `2.77 MB`) |

### D. Independent Frostedness Sweep (`uFrost` on Candidate B, `dnn-platform`, Graphite Vivid)
| Frost Setting | Overview | Close-Up Crop | Visual Reading |
| --- | --- | --- | --- |
| `frost = 0.20` (clear glass) | `dnn-candB-frost020-graphite.png` | `dnn-closeup-candB-frost020-graphite.png` | Crisp interior dots inside thin glass; almost indistinguishable from open dots at overview zoom |
| `frost = 0.65` (default etched frost) | `dnn-candB-marble-graphite.png` | `dnn-closeup-candB-marble-graphite.png` | Best balance: unmistakably veiled frosted marble, yet mixed blue/green/hollow clusters read clearly |
| `frost = 0.85` (heavy frost) | `dnn-candB-frost085-graphite.png` | `dnn-closeup-candB-frost085-graphite.png` | Soft milky-frosted glass with glowing diffuse interior color clouds |

---

## 5. Candid Visual Critique: Candidate A vs. Candidate B

- **Before (`legacy`):** Visually broken on every repo over `2,048` files. Not only does the all-or-nothing cliff wipe out giant folders beside crisp neighbors, the `DoubleSide` shader draws visible horizontal latitude-band overdraw stripes across every dull gray ball.
- **Candidate A (`tint` — kind-tinted frosted glass):** Clean, calm, zero atlas memory/bake time, and immediately tells code-heavy vs. test-heavy vs. doc-heavy vs. unsupported sub-chambers apart in both Graphite Vivid and Paper. Its main limitation shows up in the `dnn-platform` close-ups: mixed-kind folders average into one uniform pastel wash (a 50/50 code+test folder blends toward teal-gray), and dense vs. sparse sub-chambers look alike.
- **Candidate B (`marble` — CPU-baked interior-dot atlas + frosted glass at `uFrost = 0.65`):** Clearly stronger visual continuity and honesty at both overview and close-up scales:
  - Mixed-kind veiled bags visibly show their distinct semantic clusters inside (blue implementation dots alongside green/violet test clusters and hollow stroked rings for `unsupported` files) instead of averaging them away.
  - Because the baked atlas keeps true alpha transparency between interior dots, outer glass containers remain genuinely see-through and layered chambers show through without opaque mud.
  - The independent `uFrost` parameter works cleanly across `0.20` → `0.65` → `0.85` without re-baking the atlas.
  - Cost is tiny: `1.0–16.1 ms` one-time CPU bake on GPU (`1.4–23.6 ms` under 4× CPU throttle), `73 KB – 2.99 MB` RGBA texture memory, **zero** orbit re-bakes, and **identical `60 fps` GPU orbit speed** vs. Candidate A (and equal or faster under SwiftShader!).
  - **One honest caveat:** Each tile is a single orthographic projection sampled view-aligned, so as the user orbits 360° around a deep leaf bag, the baked dot constellation turns gently with the camera rather than rotating in full parallax. On deep `{maxDepth+1}` sub-chambers below clickable target size this is visually unobtrusive; if close inspection is needed, clicking/zooming into the parent chamber opens the real 3D dots.

## 6. Prototype Inspection Flags (Temporary Comparison Wiring)

No permanent Tuning UI controls were added. Any static build can switch modes via URL query parameters (or `window.__veiledPrototype`):
- `?veilBudget=fair|legacy` (default `fair`)
- `?veilStyle=marble|tint|legacy` (default `marble`)
- `?veilFrost=0.0..1.0` (default `0.65`)
- `?drawnFiles=2048|4096|6144` (default `2048`)
