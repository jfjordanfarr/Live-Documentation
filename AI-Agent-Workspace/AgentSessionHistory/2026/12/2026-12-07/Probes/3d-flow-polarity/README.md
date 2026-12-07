# 3D Flow Apical/Basal Polarity & Outward Doorway Pull — Probe Report

- **Date:** 2026-12-07
- **Status:** Current probe evidence (provisional pending owner visual review and integration)
- **Codebases tested:**
  1. `tests/integration/programs/csharp/estate` (36 files, 66 edges — multi-tier HTTP/SOAP doors → services → contracts & SQL tables/procedures)
  2. `Live-Documentation` (`packages/explorer/src/client` 307 files / 811 edges + Scan-root 8 Leiden macro communities & Kuiper belt)
  3. `~/.cache/live-documentation/real-repositories/runs/eshop-modernizing/scan.fpk` (1,291 files, 532 edges — `eShopLegacyMVCSolution/eShopPorted` ASP.NET Core MVC with HTTP route doors → services → models/utilities + Scan-root 5 macro communities)

---

## 1. Design Summary

All polarity signals derive strictly from canonical Live Documentation graph facts (`forceGraphPolarity.ts`) and apply **only in 3D Flow mode** (Structure mode and default zero-polarity calls to `SpatialField` remain bit-for-bit identical):

1. **Exterior Doorway Weight (`door ∈ [0, 1]`):**
   - Full apical weight (`1.0`) for true exterior World Map openings (`route`, `service-contract`, and non-SQL attached `openings`; supports both attached `sym.openings` and standalone legacy `sym.kind` in older `.fpk` scans).
   - Moderate exterior weight (`0.65`) for `address` openings.
   - Zero door weight (`0.0`) for `SQL_OBJECT_KINDS` (`table`, `view`, `procedure`, `sequence`, etc.) and unhosted `contracts`, keeping database objects cleanly at the **basal floor**.
2. **Code-Only Apical/Basal Axis (`vertical ∈ [-1, +1]` & `outward ∈ [0, 1]`):**
   - Computed solely over production code files (`isCodeArchetype`, excluding directory hubs, tests, related-docs, assets, unsupported files, and disconnected isolates so unit tests and Kuiper-belt isolates never pull foundation code upward or disturb the belt).
   - Combines 40 Jacobi iterations of directed SpringRank (`λ = 0.25`) with smooth local fan-in/fan-out floor anchoring (`localFlow`) so shared foundations (`types.ts`, `dbo.Payment.sql`, `CatalogItem.cs`) anchor basally even when top-layer controllers import them directly.
   - Macro/directory/island shells aggregate constituent file polarity blended with net-directional macro SpringRank over bundled inter-shell wires (`forward` = source uses target).
3. **Strictly Conservative Field Forces (`forceGraphPhysics.ts`):**
   - **Internal vertical gravity relaxation (`gravityYScale ∈ (0, 1]`):** relaxes internal component Y-gravity `(y_i − meanY)` while keeping inter-component translation gravity isotropic (zero disturbance to disconnected Kuiper-belt isolates).
   - **Weighted harmonic vertical layer potential:**
     $$U_{\text{vert}} = \frac{1}{2} \sum_c \sum_{i \in c} k_i \bigl((y_i - \bar{y}_c) - H \, v_i\bigr)^2, \quad k_i = k_{\text{vert}} \, w_i \, |v_i|$$
     Neutral nodes (`v_i = 0`) feel zero force; per-component net vertical force is identically zero; self-regulates at `±H` without the prolate cigar-buckling seen in linear buoyancy trials.
   - **Bounded smooth outward `X-Z` reverse-gravity:**
     $$U_{\text{out}} = \sum_c \sum_{i \in c} \frac{\alpha_i R^4}{2 (R^2 + r_{\text{xz}, i}^2)}, \quad \alpha_i = k_{\text{out}} \, w_i \, u_i$$
     Exact reverse-gravity near the core, `C^∞` smooth at `r = 0`, decays as `1/r³` outside `R`, exact zero net horizontal force per component.
   - **Scale coupling (`characteristicFieldRadius`):** combines sphere-packing radius with the 3D electrostatic charge-gravity equilibrium radius over connected nodes (`R_eq`), tracking baseline half-spans within `< 4%` from `N = 5` to `N = 307`.
   - Verified mathematically in `forceGraphPhysics.test.ts` via exact finite-difference energy-gradient checks (`−∂E/∂x_k == F_k`), zero-net-force checks, isolate invariance, and monotonic convergence to `still === true` (`53/53` tests pass).

---

## 2. Permutations Compared

| Preset | `verticalStrength` | `verticalSpan` | `gravityYScale` | `outwardStrength` | `outwardRadiusScale` | Intent |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| **`off`** (Baseline) | `0` | `0` | `1.00` | `0` | `1.00` | Existing isotropic Flow gravity |
| **`gentle`** (Perm 1) | `2.6` | `0.78` | `0.85` | `1.8` | `1.10` | Subtle apical/basal floor + light doorway push |
| **`hyphae`** (Perm 2, default) | `4.5` | `1.15` | `0.65` | `2.6` | `1.20` | Generous vertical room for biological / fungal-hyphae branching + clear doorway shell |
| **`outward`** (Perm 3) | `2.2` | `0.55` | `0.90` | `4.8` | `1.35` | Strong `X-Z` radial exteriority + subtle floor |

---

## 3. Headless Metrics Across All 6 Real Scenes (24/24 Converged, 0 Overlaps)

Columns: `ticks` / `evals` (substeps to `still === true`), `ovlp` (overlaps at rest), `aspectY` (`spanY / mean(spanX, spanZ)`), `dY(ap−ba)` (mean Y of top apical vs basal files), `dY(door)` (mean Y of World Map doors minus basal), `r(p,Y)` (Pearson correlation of polarity vs settled Y), `down%` (% of directed code references pointing downward `Y_src > Y_tgt`), `R_door/all` (mean `X-Z` radius of doors / mean all), `R_ent/bas` (mean `X-Z` radius of apical entries / basal floor), `stretch` (mean relative spring stretch).

### `estate` — all 36 files (`N = 36, E = 65`)
| Preset | still | ticks | evals | ovlp | span (X / Y / Z) | aspectY | dY(ap−ba) | dY(door) | r(p,Y) | down% | R_door/all | R_ent/bas | stretch |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `off` | true | 434 | 439 | 0 | 770 / 715 / 560 | 1.08 | +102 | +105 | 0.286 | 60.7% | 0.94 | 0.93 | 0.565 |
| `gentle` | true | 289 | 297 | 0 | 658 / 598 / 769 | 0.84 | +222 | +195 | 0.690 | 89.3% | 0.99 | 1.02 | 0.799 |
| **`hyphae`** | **true** | **249** | **251** | **0** | **649 / 842 / 801** | **1.16** | **+315** | **+286** | **0.724** | **92.9%** | **1.05** | **1.09** | **1.148** |
| `outward` | true | 225 | 231 | 0 | 670 / 457 / 1109 | 0.51 | +165 | +141 | 0.657 | 83.9% | 1.11 | 1.18 | 0.964 |

### `estate` — 5 Leiden macro communities (`N = 5, E = 6`)
| Preset | still | ticks | evals | ovlp | span (X / Y / Z) | aspectY | r(p,Y) | down% | R_door/all | stretch |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| `off` | true | 229 | 231 | 0 | 369 / 258 / 262 | 0.82 | 0.386 | 80.0% | 0.93 | 0.017 |
| `gentle` | true | 211 | 213 | 0 | 423 / 255 / 314 | 0.69 | 0.898 | 80.0% | 1.04 | 0.064 |
| **`hyphae`** | **true** | **186** | **188** | **0** | **452 / 305 / 305** | **0.81** | **0.899** | **80.0%** | **1.03** | **0.122** |
| `outward` | true | 218 | 220 | 0 | 533 / 177 / 340 | 0.41 | 0.840 | 80.0% | 0.98 | 0.178 |

### `eshop-modernizing` — main connected component (`N = 45, E = 100`)
| Preset | still | ticks | evals | ovlp | span (X / Y / Z) | aspectY | dY(ap−ba) | dY(door) | r(p,Y) | down% | R_door/all | R_ent/bas | stretch |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `off` | true | 215 | 218 | 0 | 752 / 773 / 820 | 0.98 | −18 | −102 | −0.101 | 48.0% | 0.80 | 0.71 | 0.650 |
| `gentle` | true | 195 | 201 | 0 | 944 / 640 / 927 | 0.68 | +225 | +237 | 0.722 | 80.0% | 1.13 | 1.15 | 0.841 |
| **`hyphae`** | **true** | **173** | **187** | **0** | **988 / 831 / 929** | **0.87** | **+327** | **+357** | **0.759** | **82.0%** | **1.19** | **1.21** | **1.158** |
| `outward` | true | 187 | 193 | 0 | 1233 / 496 / 1083 | 0.43 | +164 | +161 | 0.679 | 75.0% | 1.30 | 1.37 | 0.865 |

### `eshop-modernizing` — 5 Leiden macro communities (`N = 5, E = 4`)
| Preset | still | ticks | evals | ovlp | span (X / Y / Z) | aspectY | r(p,Y) | down% | R_door/all | stretch |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| `off` | true | 224 | 226 | 0 | 327 / 284 / 282 | 0.93 | −0.127 | 50.0% | 0.82 | 0.005 |
| `gentle` | true | 300 | 302 | 0 | 359 / 210 / 309 | 0.63 | 0.564 | 100.0% | 1.09 | 0.064 |
| **`hyphae`** | **true** | **430** | **432** | **0** | **464 / 249 / 270** | **0.68** | **0.714** | **100.0%** | **1.13** | **0.116** |
| `outward` | true | 345 | 347 | 0 | 535 / 102 / 412 | 0.21 | 0.708 | 100.0% | 1.07 | 0.165 |

### `Live-Documentation` — `packages/explorer/src/client` (`N = 307, E = 811`)
| Preset | still | ticks | evals | ovlp | span (X / Y / Z) | aspectY | dY(ap−ba) | r(p,Y) | down% | R_ent/bas | stretch |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `off` | true | 284 | 580 | 0 | 1737 / 2269 / 2110 | 1.18 | −109 | −0.095 | 51.4% | 0.65 | 3.073 |
| `gentle` | true | 328 | 666 | 0 | 1941 / 2368 / 2172 | 1.15 | +432 | 0.467 | 59.9% | 0.83 | 3.139 |
| **`hyphae`** | **true** | **310** | **633** | **0** | **1618 / 2639 / 2151** | **1.40** | **+594** | **0.522** | **62.9%** | **1.14** | **3.339** |
| `outward` | true | 453 | 916 | 0 | 2181 / 2149 / 2412 | 0.94 | +355 | 0.411 | 57.5% | 1.27 | 3.134 |

### `Live-Documentation` — 8 Leiden macro communities (`N = 8, E = 22`)
| Preset | still | ticks | evals | ovlp | span (X / Y / Z) | aspectY | r(p,Y) | down% | stretch |
| --- | --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| `off` | true | 224 | 226 | 0 | 393 / 309 / 449 | 0.73 | 0.224 | 100.0% | 0.079 |
| `gentle` | true | 243 | 245 | 0 | 398 / 287 / 465 | 0.66 | 0.427 | 100.0% | 0.091 |
| **`hyphae`** | **true** | **296** | **298** | **0** | **383 / 313 / 460** | **0.74** | **0.814** | **100.0%** | **0.118** |
| `outward` | true | 242 | 244 | 0 | 426 / 299 / 464 | 0.67 | 0.297 | 100.0% | 0.091 |

Live Chromium settling substeps also dropped sharply on full Scan-root scenes: `Live-Documentation` Scan-root dropped from `863` (`off`) to `465` (`hyphae`, −46%); `eshop-modernizing` Scan-root dropped from `658` (`off`) to `545` (`hyphae`, −17%). Zero console or page errors across all 31 captured views.

---

## 4. Visual Findings (Chromium WebGL Captures)

All 31 JPEGs (q90, 2.64 MB total) live in this directory and were inspected directly:

1. **`estate` (full 36-file multi-tier payment chain)**
   - Side views: [estate-off-side.jpg](./estate-off-side.jpg) | [estate-gentle-side.jpg](./estate-gentle-side.jpg) | [estate-hyphae-side.jpg](./estate-hyphae-side.jpg) | [estate-outward-side.jpg](./estate-outward-side.jpg)
   - 3/4 views: [estate-off-3q.jpg](./estate-off-3q.jpg) | [estate-hyphae-3q.jpg](./estate-hyphae-3q.jpg) | [estate-outward-3q.jpg](./estate-outward-3q.jpg)
   - **Visual judgment:** `off` is a tilted diagonal scatter with SQL foundations off at awkward corners. `gentle` establishes a clean upper canopy and two hanging SQL root branches with gentle proportions (`aspectY = 0.84`). `hyphae` produces the strongest biological arch-and-hyphae silhouette (`estate-hyphae-3q.jpg` shows HTTP/SOAP doors rising across the upper rim while both `CENTRAL.ACCOUNT.sql` and `dbo.Payment.sql`/`dbo.usp_PostPayment.sql` descend cleanly underneath). **Candid critique:** in the straight side-view `estate-hyphae-side.jpg`, the right-hand 5-node SOAP→SQL chain stretches fairly taut (`stretch = 1.148`), slightly tighter laterally than `gentle`. `outward` visibly pancakes the main component (`aspectY = 0.51`).

2. **`Live-Documentation` — `packages/explorer/src/client` (closed shell & unwrapped file cloud)**
   - Closed shell 1-hop neighborhood: [repo-client-off-side.jpg](./repo-client-off-side.jpg) | [repo-client-gentle-side.jpg](./repo-client-gentle-side.jpg) | [repo-client-hyphae-side.jpg](./repo-client-hyphae-side.jpg) | [repo-client-outward-side.jpg](./repo-client-outward-side.jpg)
   - Unwrapped code core (matched camera distance `~1885`): [repo-client-files-off-side.jpg](./repo-client-files-off-side.jpg) | [repo-client-files-gentle-side.jpg](./repo-client-files-gentle-side.jpg) | [repo-client-files-hyphae-side.jpg](./repo-client-files-hyphae-side.jpg) | [repo-client-files-outward-side.jpg](./repo-client-files-outward-side.jpg) | [repo-client-files-off-3q.jpg](./repo-client-files-off-3q.jpg) | [repo-client-files-hyphae-3q.jpg](./repo-client-files-hyphae-3q.jpg)
   - **Visual judgment:** In the closed-shell view (`repo-client-off-side.jpg`), `engine/src · 22`, `generator/src · 2`, `explorer · 8`, and `layout-lab · 19` are occluded behind `client · 307` while `e2e · 102` drops to the bottom. Under `hyphae` (`repo-client-hyphae-side.jpg`), all three consumers (`e2e · 102`, `integration/live-docs · 3`, `layout-lab · 19`) fan cleanly across the upper hemisphere while all three dependencies (`generator/src · 2`, `engine/src · 22`, `explorer · 8`) hang straight down beneath `client · 307`. In the unwrapped 300-file core, `off` puts ringed high-fan-in shared dependencies at the upper-right (inverted); `hyphae` drops every ringed foundation sphere smoothly to the basal floor along distinct root tendrils while thin UI/orchestrator tips rise apically (`dY = +594` vs `−109`). `outward` splays wide horizontally (`aspectY = 0.94`).

3. **`Live-Documentation` — Scan-root 3D Flow (8 Leiden macro communities + Kuiper belt)**
   - [repo-root-off-side.jpg](./repo-root-off-side.jpg) | [repo-root-hyphae-side.jpg](./repo-root-hyphae-side.jpg) | [repo-root-hyphae-3q.jpg](./repo-root-hyphae-3q.jpg)
   - **Visual judgment:** In `off`, `coreTypes.ts · 501` sits at the very top while consumer communities sit below it. In `hyphae`, all four net-consumer communities (`registry.ts`, `index.ts`, `still-picture.ts`, `history/format.ts`) occupy the upper tier and all four foundation communities (`graph.ts`, `coreTypes.ts`, `branches.ts`, `forceGraphLayout.ts`) occupy the lower tier (`r(p,Y) = 0.814`), while the surrounding Kuiper belt remains completely undisturbed and settling substeps drop 46%.

4. **`eshop-modernizing` — `eShopPorted` (MVC file cloud, pinned model, & Scan-root)**
   - Unwrapped MVC core (matched camera distance `~1150`): [eshop-ported-files-off-side.jpg](./eshop-ported-files-off-side.jpg) | [eshop-ported-files-hyphae-side.jpg](./eshop-ported-files-hyphae-side.jpg) | [eshop-ported-files-outward-side.jpg](./eshop-ported-files-outward-side.jpg) | [eshop-ported-files-off-3q.jpg](./eshop-ported-files-off-3q.jpg) | [eshop-ported-files-hyphae-3q.jpg](./eshop-ported-files-hyphae-3q.jpg)
   - Closed shell & pinned `CatalogItem.cs`: [eshop-ported-off-side.jpg](./eshop-ported-off-side.jpg) | [eshop-ported-hyphae-side.jpg](./eshop-ported-hyphae-side.jpg) | [eshop-pin-off-side.jpg](./eshop-pin-off-side.jpg) | [eshop-pin-hyphae-side.jpg](./eshop-pin-hyphae-side.jpg)
   - Scan-root: [eshop-root-off-side.jpg](./eshop-root-off-side.jpg) | [eshop-root-hyphae-side.jpg](./eshop-root-hyphae-side.jpg)
   - **Visual judgment:** This is the sharpest contrast of all. In `eshop-ported-files-off-side.jpg`, the MVC app is a flat crumpled cluster with `Serializing.cs` sticking out sideways. In `eshop-ported-files-hyphae-side.jpg` and `eshop-ported-files-hyphae-3q.jpg`, it opens into a clear vertical coral/hyphae organism: the 3 HTTP route door controllers (`BrandsController.cs`, `FilesController.cs`, `PicController.cs`) and `Program.cs`/`Startup.cs` sprout apically and outward (`R_door/all = 1.19`, `dY(door) = +357` vs `−102`), services form the central trunk, and data models (`CatalogItem.cs`, `CatalogBrand.cs`) plus `Serializing.cs` anchor underneath. `outward` collapses the vertical depth into a flat saucer (`aspectY = 0.43`). In `eshop-pin-hyphae-side.jpg`, `eShopPorted · 9` rises directly above its pinned basal model `CatalogItem.cs` (vs horizontal side-by-side in `off`).

---

## 5. Recommendation

- **Winning default:** **`hyphae`** clearly beats `off` (inverted/occluded) and `outward` (pancaked) across all 3 codebases both quantitatively and visually.
- **Keep exploratory lever open for owner eye (`hyphae` vs `gentle`):** Because `gentle` produces slightly softer spring tension on small chains like `estate` (`stretch = 0.799` vs `1.148`) while `hyphae` gives noticeably stronger biological verticality on medium/large graphs (`repo-client`, `eshop`, macro shells), keeping `flowPolarity` (`"hyphae" | "gentle" | "outward" | "off"`) available as an exploratory Flow setting aligns with the owner's 2026-12-07 Turn 2 guidance ("When settings permutations derive the best choice by a mile, the choice can be retired").
- **Wiring status:** `flowPolarity` is wired through `types.ts`, `layout-presets.ts` (URL snapshot + `localStorage` persistence), `forceGraphPolarity.ts`, `forceGraphPhysics.ts`, `forceGraphLayout.ts`, and `forceGraphView.ts` with `"hyphae"` as default. If Root wishes to add a visible Tuning panel dropdown for live owner switching, the 4 non-owned files to wire are `template.html`, `panels/tuning.ts`, `panels/tuning-levers.ts`, and `persistence/local-storage.ts`.
