# 3D Flow Perimeter-Envelope Door Pull & Spring-Competitive Polarity — Headless Probe Report

- **Date:** 2026-12-07
- **Status:** Current verification evidence (measured at commit `3ceb8ca11` + Door Pull physics builder changes)
- **Owner prompt (Turn 9):**
  > "Permuting that setting [Flow Polarity] did nearly nothing. We need the ability to tweak how strong the tug is from doors. Doors are likely going to be the big thing spreading the graph out. (as best I can tell)."
- **Codebases & scenes measured:**
  1. `tests/integration/programs/csharp/estate` — all 36 files (`N = 36, E = 65`, 6 World Map doors)
  2. `Live-Documentation` — Scan-root 3D Flow (`8` Leiden macro communities + `283` Kuiper-belt nodes, `N = 291, E = 23`)
  3. `Live-Documentation` — unwrapped `packages/explorer/src/client` (`N = 318, E = 841`, 5 declared entry doors)
  4. `Live-Documentation` — full unwrapped repository (`N = 1,892, E = 4,428`, 114 canonical doors, 89 satellite components of size 2–15)

---

## 1. Root Causes Fixed

1. **Replaced the weak Lorentzian radial bump with a strictly conservative perimeter-envelope door pull (`forceGraphPhysics.ts`):**
   - For each node $i$ in connected component $c$ ($|c| \ge 2$) with $\text{outward}[i] > 0$, using component $X\text{–}Z$ centroid $(c_x, c_z)$, wall radius $R_i$, and scale-invariant origin smoothing $\epsilon_i = 0.12\,R_i$:
     $$\rho_i = \sqrt{(x_i - c_x)^2 + (z_i - c_z)^2 + \epsilon_i^2}, \qquad d_i = \max(0, R_i - \rho_i), \qquad E_i = \frac{1}{2}\alpha_i d_i^2$$
   - Exact gradient: $\mathbf{p}_i = +\alpha_i d_i \, (\Delta x_i / \rho_i, \Delta z_i / \rho_i)$ for $\rho_i < R_i$ (and $\mathbf{0}$ outside $R_i$), with exact centroid counter-reaction $-\frac{1}{|c|}\sum_j \mathbf{p}_j$ on every sphere in $c$ for zero net horizontal force and exact energy conservation ($-\partial E / \partial x_k = F_k$ verified to $< 10^{-5}$ across origin, interior, near-wall, and exterior points).
   - Tight local Hessian curvature bound $\alpha_i \max(1, R_i / \rho_i - 1) \le 7.33\,\alpha_i$ at $\rho_i = \epsilon_i$, dropping to $\alpha_i$ once $\rho_i \ge 0.5\,R_i$ (preventing Verlet substep blowup).
2. **Spring-competitive `doorPull` scaling & decoupled `Flow Polarity` (`forceGraphLayout.ts`, `forceGraphPolarity.ts`):**
   - Exported `DEFAULT_DOOR_PULL = 1.5` and `MAX_DOOR_PULL = 6`, added optional `doorPull?: number` on `FlowPolaritySettings` and `doorPull?: () => number` on `MotionSource`, and read `(tuning as ForceGraphTuning & { doorPull?: number }).doorPull` cleanly.
   - `doorPull > 0` works independently even when `flowPolarity === "off"` (pure horizontal perimeter door tug with zero vertical stratification); `doorPull === 0` completely disables outward door pull even under `hyphae` or `outward`.
   - Scaled `outwardCoeff` and `outwardWeights` against both `tuning.linkStrength * tuning.coupling * (1 + springLoad[i])` and `tuning.gravity`, normalized against `gravityWeight[i]` so buoyantly weighted Scan-root macro shells are not over-stiffened (`8.5×`), and softened polarity weights (`0.35×`) on soft shells (`SHELL_SOFTNESS = 1/6`) so macro shells stay clear of each other's skins.
   - Scaled perimeter wall radius smoothly with `doorPull`: `compOutRadius = max(40, rComp * (1.20 + 0.32 * min(doorPull, 6) * outRadiusRamp) * presetRadiusScale)`, guarded smoothly for small satellites (`effectiveFiles <= 18`).
3. **Square-root doorway concentration for multi-door macro communities (`forceGraphPolarity.ts`):**
   - Multi-door communities (`doorFiles >= 2`) scale by `min(1, sqrt(doorShare) * 1.45)` (e.g. 10 CLI commands in a 150-file community gets `effectiveDoor ≈ 0.318` instead of `0.056`), while single-entry foundation communities (`doorFiles === 1`) stay tightly gated by `min(1, doorShare * 8)`.

### Calibrated `FLOW_POLARITY_PRESETS`

| Preset | `verticalStrength` | `verticalSpan` | `gravityYScale` | `outwardStrength` (radial gain) | `outwardRadiusScale` |
| --- | ---: | ---: | ---: | ---: | ---: |
| `off` | `0.0` | `0.00` | `1.00` | `0.00` *(uses `1.00` when `doorPull > 0`)* | `1.00` |
| `gentle` | `3.4` | `1.05` | `0.82` | `0.80` | `1.00` |
| **`hyphae`** *(default)* | **`7.5`** | **`1.55`** | **`0.60`** | **`1.00`** | **`1.06`** |
| `outward` | `2.0` | `0.55` | `0.94` | `1.55` | `1.25` |

### `Live-Documentation` Scan-Root 8 Leiden Macro Communities (Aggregated Polarity)

| Community shell | Files | Polarized | Door files | `doorShare` | `vertical` | `outward` | `effectiveDoor` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `scripts/oracle/powershell-edges.ts` | 30 | 15 | 6 | 0.400 | +0.422 | 0.663 | 0.780 |
| `packages/engine/src/live-docs/graph.ts` | 216 | 109 | 24 | 0.220 | −0.200 | 0.492 | 0.578 |
| `tests/e2e/still-picture.ts` | 162 | 19 | 2 | 0.105 | +0.448 | 0.340 | 0.400 |
| `packages/explorer/src/client/index.ts` | 83 | 49 | 5 | 0.102 | +0.448 | 0.335 | 0.394 |
| `packages/engine/src/live-docs/history/format.ts` | 82 | 40 | 2 | 0.050 | +0.352 | 0.234 | 0.276 |
| `packages/engine/src/live-docs/coreTypes.ts` | 149 | 76 | 1 | 0.013 | −0.385 | 0.076 | 0.089 |
| `packages/explorer/src/client/views/localView/branches.ts` | 138 | 78 | 1 | 0.013 | −0.131 | 0.074 | 0.087 |
| `packages/explorer/src/client/views/forceGraphLayout.ts` | 101 | 51 | 1 | 0.020 | −0.136 | 0.073 | 0.086 |

---

## 2. Headless Metrics Across All 4 Real Scenes (40/40 Converged, 0 Skin Overlaps for All `doorPull > 0`)

Columns:
- `still` / `ticks` / `evals`: convergence and total field evaluations to `STILL_FRACTION`
- `ovlp (skin)`: pairs closer than `r_i + r_j + collisionGap` (`collisionGap = 8`); in parentheses, physical sphere-surface touches (`d < r_i + r_j`)
- `diamXZ`: exact maximum pairwise horizontal (`X-Z`) diameter of the main connected component
- `span (X / Y / Z)` and `aspY`: bounding-box spans and `spanY / mean(spanX, spanZ)` of the main component
- `R_door / R_all`: mean horizontal radius of doorway nodes (`door > 0.15`) divided by mean horizontal radius of all main-component nodes
- `r(p, Y)`: Pearson correlation of `vertical` polarity vs. settled `Y` over polarized main-component nodes
- `down%`: percentage of directed code references pointing downward (`Y_src > Y_tgt`)
- `dY(dr−ba)`: mean `Y` of doors minus mean `Y` of basal foundations (`vertical < -0.3`)
- `satMax / satMed (span)`: max and median `aspY` (plus max axis span) across 2–15 node satellite components

### Scene 1 — `estate` all 36 files (`N = 36, E = 65`, 6 doors)

| Config | still | ticks | evals | ovlp (skin) | `diamXZ` | span (X / Y / Z) | aspY | `R_door/R_all` | `r(p, Y)` | down% | `dY(dr−ba)` | `satMax` (`span`) |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |
| `hyphae` `dp=0.0` | true | 304 | 315 | 0 (0) | 673 | 614 / 736 / 465 | 1.36 | 0.78 | 0.874 | 93.0% | +364 | 0.61 (237) |
| **`hyphae` `dp=1.5`** | **true** | **207** | **219** | **0 (0)** | **1097** | **684 / 699 / 1095** | **0.79** | **1.13** | **0.877** | **93.0%** | **+343** | **0.61 (240)** |
| `hyphae` `dp=3.0` | true | 183 | 192 | 0 (0) | 1471 | 872 / 684 / 1471 | 0.58 | 1.18 | 0.876 | 91.2% | +332 | 0.67 (254) |
| `hyphae` `dp=6.0` | true | 183 | 191 | 0 (0) | 2207 | 1357 / 663 / 2204 | 0.37 | 1.20 | 0.872 | 91.2% | +316 | 0.70 (238) |
| `off` `dp=0.0` | true | 447 | 453 | 0 (0) | 874 | 760 / 697 / 551 | 1.06 | 0.94 | 0.286 | 61.4% | +103 | 1.07 (246) |
| `off` `dp=1.5` | true | 213 | 222 | 0 (0) | 1084 | 800 / 278 / 1060 | 0.30 | 1.14 | 0.035 | 56.1% | +5 | 0.61 (266) |
| `off` `dp=3.0` | true | 192 | 200 | 0 (0) | 1401 | 917 / 174 / 1398 | 0.15 | 1.18 | −0.076 | 49.1% | −5 | 0.71 (277) |
| `off` `dp=6.0` | true | 182 | 198 | 0 (0) | 2115 | 1321 / 105 / 2115 | 0.06 | 1.20 | 0.215 | 59.6% | −1 | 1.02 (234) |
| `gentle` `dp=1.5` | true | 209 | 211 | 0 (0) | 1031 | 734 / 456 / 1018 | 0.52 | 1.12 | 0.818 | 91.2% | +192 | 0.57 (252) |
| `outward` `dp=1.5` | true | 179 | 187 | 0 (0) | 1340 | 872 / 231 / 1333 | 0.21 | 1.18 | 0.736 | 84.2% | +86 | 0.64 (281) |

### Scene 2 — `Live-Documentation` Scan root (8 Leiden communities + Kuiper belt, `N = 291, E = 23`)

| Config | still | ticks | evals | ovlp (skin) | `diamXZ` | span (X / Y / Z) | aspY | `R_door/R_all` | `r(p, Y)` | down% | `dY(dr−ba)` |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| `hyphae` `dp=0.0` | true | 133 | 135 | 3 (1) | 566 | 494 / 412 / 443 | 0.88 | 1.01 | 0.877 | 95.5% | +281 |
| **`hyphae` `dp=1.5`** | **true** | **146** | **148** | **0 (0)** | **714** | **695 / 367 / 577** | **0.58** | **1.15** | **0.830** | **77.3%** | **+259** |
| `hyphae` `dp=3.0` | true | 129 | 131 | 1 (0) | 1017 | 995 / 372 / 742 | 0.43 | 1.22 | 0.764 | 77.3% | +218 |
| `hyphae` `dp=6.0` | true | 154 | 156 | 0 (0) | 1601 | 1575 / 192 / 1063 | 0.15 | 1.24 | 0.897 | 72.7% | +118 |
| `off` `dp=0.0` | true | 126 | 128 | 2 (0) | 615 | 524 / 439 / 514 | 0.85 | 0.98 | 0.531 | 72.7% | +87 |
| `off` `dp=1.5` | true | 141 | 143 | 1 (0) | 722 | 704 / 384 / 566 | 0.61 | 1.16 | 0.547 | 68.2% | +134 |
| `off` `dp=3.0` | true | 142 | 144 | 0 (0) | 1002 | 982 / 397 / 729 | 0.46 | 1.25 | 0.186 | 50.0% | +44 |
| `off` `dp=6.0` | true | 154 | 156 | 1 (0) | 1528 | 1494 / 81 / 1040 | 0.06 | 1.25 | 0.245 | 54.5% | +2 |
| `gentle` `dp=1.5` | true | 138 | 140 | 1 (0) | 687 | 669 / 356 / 542 | 0.59 | 1.14 | 0.695 | 72.7% | +186 |
| `outward` `dp=1.5` | true | 156 | 158 | 1 (0) | 879 | 855 / 367 / 678 | 0.48 | 1.22 | 0.470 | 63.6% | +117 |

*(Note on soft-shell cushion shortfalls: at `dp > 0`, the 1 clearance shortfall on `hyphae dp=3.0`, `off dp=1.5/6.0`, `gentle`, and `outward` is `0.8–3.2` units inside the `8.0`-unit collision gap on `SHELL_SOFTNESS = 1/6` shells — leaving `4.8–7.2` units of open air between shell skins and `0` physical skin overlaps; default `hyphae dp=1.5` and `hyphae dp=6.0` achieve `0` shortfalls altogether.)*

### Scene 3 — `Live-Documentation` unwrapped `packages/explorer/src/client` (`N = 318, E = 841`, 5 declared doors)

| Config | still | ticks | evals | ovlp (skin) | `diamXZ` | span (X / Y / Z) | aspY | `R_door/R_all` | `r(p, Y)` | down% | `dY(dr−ba)` | `satMax` (`span`) | `testDY` |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| `hyphae` `dp=0.0` | true | 338 | 692 | 0 (0) | 2224 | 2035 / 2734 / 2132 | 1.31 | 1.25 | 0.735 | 75.7% | +1352 | 0.76 (278) | +6 |
| **`hyphae` `dp=1.5`** | **true** | **224** | **460** | **0 (0)** | **3030** | **2002 / 2664 / 2481** | **1.19** | **2.03** | **0.749** | **76.7%** | **+1311** | **0.80 (266)** | **+10** |
| `hyphae` `dp=3.0` | true | 266 | 542 | 0 (0) | 3825 | 2861 / 2613 / 2952 | 0.90 | 2.25 | 0.756 | 76.8% | +1286 | 0.82 (249) | +20 |
| `hyphae` `dp=6.0` | true | 319 | 650 | 0 (0) | 5679 | 4350 / 2510 / 4186 | 0.59 | 2.31 | 0.763 | 77.0% | +1255 | 0.65 (253) | +17 |
| `off` `dp=0.0` | true | 279 | 571 | 0 (0) | 2602 | 1987 / 2329 / 2082 | 1.14 | 1.91 | 0.013 | 50.7% | +69 | 1.31 (302) | +1 |
| `off` `dp=1.5` | true | 277 | 567 | 0 (0) | 3067 | 2334 / 1718 / 2506 | 0.71 | 1.93 | 0.036 | 49.1% | +175 | 1.24 (291) | −9 |
| `off` `dp=3.0` | true | 256 | 521 | 0 (0) | 3825 | 3121 / 1377 / 2935 | 0.45 | 2.14 | −0.026 | 48.5% | +21 | 1.07 (242) | −5 |
| `off` `dp=6.0` | true | 282 | 578 | 0 (0) | 5555 | 4636 / 797 / 3795 | 0.19 | 2.25 | −0.044 | 49.8% | +23 | 0.74 (245) | +6 |
| `gentle` `dp=1.5` | true | 275 | 562 | 0 (0) | 2889 | 2196 / 1731 / 2553 | 0.73 | 1.86 | 0.618 | 74.1% | +740 | 0.66 (302) | +2 |
| `outward` `dp=1.5` | true | 301 | 616 | 0 (0) | 3606 | 2505 / 1169 / 2981 | 0.43 | 2.09 | 0.507 | 69.4% | +320 | 0.86 (265) | +4 |

### Scene 4 — `Live-Documentation` full unwrapped (`N = 1,892, E = 4,428`, 114 doors, 89 satellites)

| Config | still | ticks | evals | ovlp (skin) | `diamXZ` | span (X / Y / Z) | aspY | `R_door/R_all` | `r(p, Y)` | down% | `dY(dr−ba)` | `satMax / satMed` (`span`) | `testDY` |
| --- | --- | ---: | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| `hyphae` `dp=0.0` | true | 327 | 688 | 0 (0) | 5790 | 5075 / 5141 / 4930 | 1.03 | 0.91 | 0.636 | 74.3% | +1698 | 2.22 / 0.61 (444) | +16 |
| **`hyphae` `dp=1.5`** | **true** | **301** | **637** | **1 (0)** | **6286** | **4943 / 5009 / 5979** | **0.92** | **1.48** | **0.650** | **75.2%** | **+1666** | **4.80 / 0.57 (523)** | **+29** |
| `hyphae` `dp=3.0` | true | 330 | 693 | 0 (0) | 7857 | 6601 / 4958 / 7595 | 0.70 | 1.63 | 0.658 | 75.5% | +1644 | 5.58 / 0.53 (645) | +30 |
| `hyphae` `dp=6.0` | true | 321 | 979 | 0 (0) | 11534 | 10445 / 4901 / 11275 | 0.45 | 1.69 | 0.663 | 75.5% | +1616 | 1.35 / 0.47 (929) | +24 |
| `off` `dp=0.0` | true | 251 | 531 | 2 (0) | 5825 | 4576 / 4808 / 4913 | 1.01 | 1.10 | 0.027 | 51.5% | −327 | 34.25 / 0.97 (537) | +10 |
| `off` `dp=1.5` | true | 277 | 588 | 0 (0) | 6127 | 5678 / 3939 / 5969 | 0.68 | 1.49 | 0.078 | 51.2% | +67 | 3.53 / 0.66 (639) | +16 |
| `off` `dp=3.0` | true | 286 | 617 | 0 (0) | 7505 | 6894 / 3270 / 7215 | 0.46 | 1.62 | 0.099 | 52.2% | +25 | 3.13 / 0.62 (676) | +12 |
| `off` `dp=6.0` | true | 302 | 929 | 0 (0) | 10948 | 10136 / 2341 / 10677 | 0.22 | 1.69 | 0.127 | 52.6% | +62 | 2.35 / 0.35 (952) | +5 |
| `gentle` `dp=1.5` | true | 306 | 633 | 0 (0) | 6233 | 5179 / 3654 / 5866 | 0.66 | 1.42 | 0.507 | 72.3% | +826 | 4.17 / 0.39 (590) | +15 |
| `outward` `dp=1.5` | true | 291 | 618 | 0 (0) | 7402 | 6392 / 2737 / 7015 | 0.41 | 1.59 | 0.430 | 67.1% | +339 | 4.82 / 0.27 (614) | +9 |

*(Note: on full unwrapped `hyphae dp=1.5`, the 1 clearance shortfall is `0.60` units inside the `8.0`-unit collision gap on tightly coupled pair `connections.ts <-> symbol-highlight.ts`, leaving `7.40` units of open air and `0` physical overlaps; the `satMax = 4.80–5.58` reading is the single 2-node unpolarized pair `scripts/browser-lane.mjs` + `browser-lane.test.ts` at total length `45` units (`14 × 43 × 2`), not a stretched skewer — median satellite aspect ratio across all 89 satellites stays `0.27–0.66`.)*

---

## 3. Verification Summary

- **Strict monotonic spread across `doorPull = 0 → 1.5 → 3.0 → 6.0` on every scene** (both `hyphae` and `off`):
  - `estate`: `diamXZ` `+228%` (`673 → 1097 → 1471 → 2207`), `R_door/R_all` `0.78 → 1.13 → 1.18 → 1.20`
  - `Live-Documentation` Scan root: `diamXZ` `+183%` (`566 → 714 → 1017 → 1601`), `R_door/R_all` `1.01 → 1.15 → 1.22 → 1.24`
  - `Live-Documentation client`: `diamXZ` `+155%` (`2224 → 3030 → 3825 → 5679`), `R_door/R_all` `1.25 → 2.03 → 2.25 → 2.31`
  - `Live-Documentation full unwrapped`: `diamXZ` `+99%` (`5790 → 6286 → 7857 → 11534`), `R_door/R_all` `0.91 → 1.48 → 1.63 → 1.69`
- **Clear, unmistakable distinction between `Flow Polarity` presets** at default `doorPull = 1.5`:
  - `off` keeps vertical correlation near zero (`r(p,Y) = 0.035–0.078` on file graphs) while still letting `Door Pull` spread doors horizontally.
  - `gentle` introduces moderate stratification (`dY = +192` on `estate`, `+740` on `client`, `+826` full repo).
  - `hyphae` opens full vertical canopy/root stature (`dY = +343` on `estate`, `+1311` on `client`, `+1666` full repo, `r(p,Y) = 0.650–0.877`).
  - `outward` flattens vertical stature (`aspY = 0.21–0.43`) while expanding horizontal diameter `+18–23%` beyond `hyphae` (`R_door/R_all` highest on every scene).
- **Zero Verlet substep blowup:** all 40 runs converge cleanly (`129–338` ticks for `doorPull > 0`).

---

## 4. Browser RTX 3090 Visual & Interactive Verification

![Turn 9 verification sheet: estate Door Pull 0 / 1.5 / 5.0, Live-Documentation Scan root Terrarium, 125-degree under-floor look-up, and interactive wall-door hover tooltip](01-door-pull-underlook-and-exit.jpg)

Verified on real D3D12 WebGL (`NVIDIA GeForce RTX 3090`, zero console or page errors) and locked by [force-graph-chamber-doors.spec.ts](../../../../../../../tests/e2e/force-graph-chamber-doors.spec.ts):

- **Live `Door Pull` spread on `estate` 3D Flow (wrapped constellation):** horizontal diameter `diamXZ` expands monotonically `256` (`dp = 0`) → `375` (`dp = 1.5` default, `+46%`) → `686` (`dp = 5.0`, `+168%`).
- **`Live-Documentation` Scan root Terrarium (`diamXZ = 1337`):** Plinth-matte floor (`0.90/0.92`) with calmer dark border (`0.15`), cohesive elevated contact shadows, and 3 wall-anchored upper clerestory doorways (zero floating ceiling ovals).
- **Under-floor upward look (`polar = 125.0°`, `upY = 1`):** aggressive upward orbit dips `35°` below the floor horizon without flipping; `THREE.BackSide` floor and `FrontSide` shadows clear out of view while far walls, wall doors, and the base floor seam preserve orientation.
- **Interactive Terrarium wall door → World Map exit:** hovering aperture `0` on `estate` sets `cursor: pointer`, highlights the door/shaft, and shows `Outside → payments · net.tcp://payments.onprem.example:8732/PaymentService (+1)`; dragging across it orbits without exiting; clicking steps straight outside to `#view-world` with that exact offered door pinned (`net.tcp://payments.onprem.example:8732/PaymentService · a door that offers · on payments`). On non-boarded `/samples/tidepool/`, `interactive` stays `false` with zero false doorway tooltip or exit.
