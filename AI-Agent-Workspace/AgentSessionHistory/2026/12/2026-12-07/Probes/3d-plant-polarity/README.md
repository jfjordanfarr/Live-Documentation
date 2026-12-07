# 3D Flow Canonical Doors & Plant-Topology Polarity — Verification Report

- **Date:** 2026-12-07
- **Status:** Current verification evidence (measured against baseline commit `a8018f56e`)
- **Codebases & scenes measured:**
  1. `tests/integration/programs/csharp/estate` — all 36 files (`N = 36, E = 65`)
  2. `tests/integration/programs/csharp/estate` — 5 Leiden macro communities (`N = 5, E = 6`)
  3. `Live-Documentation` — Scan-root 8 Leiden macro communities (`N = 8, E = 23`)
  4. `Live-Documentation` — unwrapped `packages/explorer/src/client` (`N = 316, E = 831`)
  5. `Live-Documentation` — full unwrapped repository (`N = 1,890, E = 4,418`, 89 satellite components of size 2–15 + 959-file main component)

---

## 1. Root Causes Fixed

1. **Canonical non-tooling `entries` threaded into `ExplorerNodePayload` (`shared/types.ts`, `shared/graph.ts`):**
   - Added `ExplorerEntryPoint` (`reason: "declared" | "module" | "command" | "program"`, optional `command`) and optional `entries` on `ExplorerNodePayload`.
   - `explorerGraphOf` now threads canonical non-tooling entries (`114` total files / `49` non-test, non-fixture production files in `Live-Documentation`), excluding `tooling` configs and `opening` (already carried on `publicSymbolsExtended`), and omits the property when empty.
2. **Entry doorway weights & concentration-gated shell aggregation (`forceGraphPolarity.ts`):**
   - `exteriorDoorWeight(symbols, entries?)` classifies non-SQL external openings (`route`, `service-contract`) at `1.0`, canonical user/CLI/app entries (`command`, `program`, `declared`) at `0.85`, hosted `address` bindings at `0.65`, package `module` entries at `0.55`, and keeps `SQL_OBJECT_KINDS` at `0` (basal floor).
   - Pure library `module` entries (`0 < door < 0.65`) apply a gentle additive lift (`topoVertical + 0.55 * door`) rather than overriding deep basal sinks above their callers, while true entry/opening doors (`door >= 0.65`) lift strongly into the upper canopy.
   - `aggregateShellPolarities` scales shell doorway presence by doorway concentration (`min(1, doorShare * 10)`) so one stray script inside a 149-file foundation community (`coreTypes.ts`) no longer converts the basal core into an outward doorway shell.
3. **Exact conservative per-component scale, neutral-node isolation, and trunk/door spring coupling (`forceGraphPhysics.ts`, `forceGraphLayout.ts`):**
   - **Per-component characteristic radius & small-component stability:** `spatialFieldOf` computes `characteristicFieldRadius` independently per connected component (lowering the artificial `MIN_FIELD_RADIUS` floor from `160` to `40`), with smooth small-component ramps (`spanRamp` and isotropic `gravityYScale = 1` for tiny 2–4 file pairs/triplets) so 2–15 file satellite fixtures never inherit the giant main component's span or collapse into 1D vertical rain streaks.
   - **Neutral-node vertical isolation:** `SpatialField`'s harmonic vertical potential now averages $\bar{y}_{P_c}$ and distributes the zero-net-force reaction strictly over polarized nodes $P_c = \{ i \in c : \text{vertical}[i] \ne 0 \}$:
     $$U_{\text{vert}} = \frac{1}{2} \sum_c \sum_{i \in P_c} k_i \bigl((y_i - \bar{y}_{P_c}) - H_i v_i\bigr)^2$$
     For every neutral sphere $k \notin P_c$ (tests, docs, assets), $-\partial U_{\text{vert}} / \partial y_k \equiv 0$ identically; net vertical polarity force over $P_c$ remains identically zero, and exact finite-difference gradients $-\partial E / \partial x_k = F_k$ match to `< 1e-5`.
   - **Incident spring-load coupling (`verticalWeights`, `outwardWeights`):** scales per-sphere polarity stiffness by `1 + 2.0 * springLoad` vertically and `1 + 0.85 * springLoad` radially (fixed constants from `SpatialField` springs, strictly conservative), giving high-fan-in basal trunks (`coreTypes.ts`, `graph.ts`, `types.ts`) and high-fan-out doors (`index.ts`, `inspect.ts`) architectural authority against their dozens of incident springs instead of letting 1-edge leaves dominate the silhouette.

---

## 2. Calibrated Presets (`FLOW_POLARITY_PRESETS`)

| Preset | `verticalStrength` | `verticalSpan` | `gravityYScale` | `outwardStrength` | `outwardRadiusScale` |
| --- | ---: | ---: | ---: | ---: | ---: |
| `off` | `0` | `0` | `1.00` | `0` | `1.00` |
| `gentle` | `3.0` | `0.92` | `0.84` | `2.4` | `1.15` |
| **`hyphae`** (default) | **`5.2`** | **`1.32`** | **`0.68`** | **`4.4`** | **`1.28`** |
| `outward` | `2.4` | `0.72` | `0.88` | `6.2` | `1.40` |

*(Baseline `a8018f56e` had `hyphae` at `5.0 / 1.95 / 0.55 / 8.0 / 1.35`, global `R_nat`, and unisolated neutral reaction.)*

---

## 3. Quantitative Comparison Across All 5 Real Scenes (Before vs. After)

Columns: `still`, `ticks`, `ovlp` (clearance shortfalls), `aspY` (`spanY / mean(spanX, spanZ)` of main component), `r(p,Y)` (Pearson correlation of polarity vs. settled Y), `down%` (% of directed code references pointing downward `Y_src > Y_tgt`), `dY(dr−ba)` (mean Y of doors minus basal foundations), `R_dr` (mean X-Z radius of doors / mean all), `sat maxAsp / medAsp / maxDY` (satellite components of 2–15 files), `testDY` (`mean (med)` of `y_test − mean(y_targets)` for unit tests).

### Scene 1 — `estate` all 36 files (`N = 36, E = 65`, 6 doors)

| State / Preset | still | ticks | ovlp | main span (X/Y/Z) | aspY | r(p,Y) | down% | dY(dr−ba) | R_dr | sat maxAsp |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline `off` | true | 447 | 0 | 760 / 697 / 551 | 1.06 | 0.286 | 61.4% | +85 | 0.94 | 1.07 |
| Baseline `hyphae` | true | 252 | 0 | 630 / 834 / 796 | 1.17 | 0.724 | 93.0% | +277 | 1.05 | 1.82 |
| **After `gentle`** | **true** | **362** | **0** | **687 / 447 / 704** | **0.64** | **0.816** | **93.0%** | **+188** | **0.91** | **0.57** |
| **After `hyphae`** | **true** | **265** | **0** | **639 / 614 / 772** | **0.87** | **0.846** | **93.0%** | **+279** | **1.01** | **0.68** |
| **After `outward`** | **true** | **283** | **0** | **739 / 335 / 986** | **0.39** | **0.775** | **93.0%** | **+137** | **1.07** | **0.58** |

**`estate` key file Y-percentiles (`hyphae`, 0% = basal bottom, 100% = apical top):**

| File | Role | Before (`hyphae`) | After (`hyphae`) |
| --- | --- | ---: | ---: |
| `Gateway/Controllers/PaymentsController.cs` | HTTP route door (`door=1.0`) | 75.9% | **86.2%** |
| `Hub/PaymentHub.cs` | Hosted SOAP door (`door=1.0`) | 58.6% | **62.1%** |
| `Contracts/IPaymentHub.cs` | Shared contract (`door=0`) | 44.8% | **37.9%** |
| `Database/SqlServer/dbo.usp_PostPayment.sql` | SQL procedure (`door=0`) | 6.9% | **10.3%** |
| `Database/Oracle/CENTRAL.ACCOUNT.sql` | Oracle SQL table (`door=0`) | 0.0% | **3.4%** |
| `Database/SqlServer/dbo.Payment.sql` | SQL Server table (`door=0`) | 3.4% | **0.0%** |

### Scene 2 — `estate` 5 Leiden macro communities (`N = 5, E = 6`, 4 doorway communities)

| State / Preset | still | ticks | ovlp | span (X/Y/Z) | aspY | r(p,Y) | down% | R_dr |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: |
| Baseline `off` | true | 225 | 0 | 234 / 238 / 288 | 0.91 | −0.557 | 33.3% | 1.05 |
| Baseline `hyphae` | true | 229 | 0 | 414 / 266 / 246 | 0.81 | 0.904 | 83.3% | 1.04 |
| **After `gentle`** | **true** | **205** | **0** | **287 / 159 / 290** | **0.55** | **0.982** | **100.0%** | **1.00** |
| **After `hyphae`** | **true** | **193** | **0** | **295 / 219 / 290** | **0.75** | **0.987** | **100.0%** | **1.01** |
| **After `outward`** | **true** | **462** | **0** | **405 / 144 / 268** | **0.43** | **0.841** | **83.3%** | **1.08** |

### Scene 3 — `Live-Documentation` Scan-root 8 Leiden macro communities (`N = 8, E = 23`)

| State / Preset | still | ticks | ovlp | span (X/Y/Z) | aspY | r(p,Y) | down% |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: |
| Baseline `off` | true | 158 | 0 | 320 / 385 / 394 | 1.08 | −0.248 | 31.8% |
| Baseline `hyphae` (0 canonical doors) | true | 387 | 0 | 360 / 358 / 455 | 0.88 | 0.457 | 68.2% |
| **After `gentle`** | **true** | **295** | 1 | **382 / 318 / 465** | **0.75** | **0.315** | **45.5%** |
| **After `hyphae`** | **true** | **287** | **0** | **441 / 323 / 445** | **0.73** | **0.886** | **72.7%** |
| **After `outward`** | **true** | **264** | 1 | **418 / 302 / 488** | **0.67** | **0.157** | **36.4%** |

*(Note: `gentle`/`outward` single soft-shell clearance shortfall is `~2.6` inside the `8.0`-unit collision gap, still `> 5` units clear of surfaces; `hyphae` has `0` shortfalls and lifts `r(p,Y)` from `0.457` to `0.886`.)*

### Scene 4 — `Live-Documentation` unwrapped `packages/explorer/src/client` (`N = 316, E = 831`, 5 declared doors)

| State / Preset | still | ticks | ovlp | main span (X/Y/Z) | aspY | r(p,Y) | down% | dY(dr−ba) | R_dr | testDY mean (med) |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |
| Baseline `off` | true | 294 | 0 | 1891 / 2350 / 2121 | 1.17 | −0.115 | 50.9% | −92 | 1.95 | 0 (−2) |
| Baseline `hyphae` (0 doors) | true | 320 | 0 | 1567 / 2720 / 2239 | 1.43 | 0.515 | 61.1% | n/a | n/a | +21 (+13) |
| **After `gentle`** | **true** | **313** | **0** | **2194 / 1956 / 2334** | **0.86** | **0.591** | **65.0%** | **+889** | **1.45** | **−4 (−17)** |
| **After `hyphae`** | **true** | **345** | **0** | **2246 / 2501 / 2118** | **1.15** | **0.673** | **72.1%** | **+1298** | **1.56** | **0 (−3)** |
| **After `outward`** | **true** | **392** | **0** | **2433 / 1757 / 2954** | **0.65** | **0.541** | **62.2%** | **+654** | **1.78** | **0 (−6)** |

**`client` key file Y-percentiles (`hyphae`, 0% = bottom, 100% = top):**

| File | Entry / Role | Before (`hyphae`) | After (`hyphae`) |
| --- | --- | ---: | ---: |
| `packages/explorer/src/client/scanner-entry.ts` | `declared` (`door=0.85`) | 94.9% | **97.3%** |
| `packages/explorer/src/client/index.ts` | `declared` (`door=0.85`) | 76.4% | **88.9%** |
| `packages/explorer/src/client/views/forceGraphView.ts` | mid/upper view orchestrator | 53.5% | **68.0%** |
| `packages/explorer/src/client/types.ts` | 56-caller basal foundation (`v=−0.81`) | 62.3% *(inverted!)* | **27.6%** |

### Scene 5 — `Live-Documentation` full unwrapped repository (`N = 1,890, E = 4,418`, 114 doors, 89 satellites)

| State / Preset | still | ticks | ovlp | main(959) span | aspY | r(p,Y) | down% | dY(dr−ba) | R_dr | sat maxAsp / medAsp / maxDY | testDY mean (med) |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| Baseline `off` | true | 254 | 2 | 4581 / 4792 / 4907 | 1.01 | 0.023 | 51.6% | −217 | 1.10 | 38.19 / 1.01 / 535 | +27 (+9) |
| Baseline `gentle` | true | 315 | 0 | 4781 / 5391 / 5419 | 1.06 | 0.342 | 59.3% | n/a | n/a | **2760.75 / 9.74 / 1601** | +75 (+29) |
| Baseline `hyphae` | true | 335 | 0 | 4786 / 6959 / 5487 | 1.35 | 0.479 | 65.0% | n/a | n/a | **5222.47 / 26.61 / 2957** | +112 (+45) |
| Baseline `outward` | true | 364 | 1 | 5294 / 4821 / 6363 | 0.83 | 0.304 | 57.3% | n/a | n/a | **2721.18 / 4.68 / 1143** | +64 (+23) |
| **After `gentle`** | **true** | **368** | **0** | **5290 / 3970 / 5384** | **0.74** | **0.470** | **70.1%** | **+1041** | **1.07** | **3.15 / 0.47 / 371** | **+45 (+4)** |
| **After `hyphae`** | **true** | **361** | **0** | **5527 / 4660 / 5567** | **0.84** | **0.574** | **73.2%** | **+1660** | **1.17** | **2.54 / 0.66 / 378** | **+15 (+5)** |
| **After `outward`** | **true** | **338** | **0** | **5829 / 3517 / 5903** | **0.60** | **0.439** | **67.1%** | **+754** | **1.33** | **2.25 / 0.32 / 277** | **+41 (+6)** |

**Full-repository key file Y-percentiles (`hyphae`, 0% = basal trunk bottom, 100% = apical canopy top):**

| File | Canonical Door / Role | Before (`hyphae`) | After (`hyphae`) |
| --- | --- | ---: | ---: |
| `packages/explorer/src/client/scanner-entry.ts` | `declared` (`door=0.85`) | 80.4% | **96.2%** |
| `scripts/live-docs/link.ts` | `command` (`door=0.85`) | 73.1% | **87.5%** |
| `packages/explorer/src/client/index.ts` | `declared` (`door=0.85`) | 68.0% | **87.3%** |
| `scripts/live-docs/history.ts` | `command` (`door=0.85`) | 69.0% | **86.1%** |
| `scripts/live-docs/visualize-static.ts` | `command` (`door=0.85`) | 71.4% | **86.0%** |
| `scripts/live-docs/inspect.ts` | `command` (`door=0.85`) | 57.0% | **78.8%** |
| `scripts/live-docs/generate.ts` | `command` (`door=0.85`) | 46.9% | **76.6%** |
| `packages/generator/src/generator.ts` | `module` (`door=0.55`) | 54.1% | **65.3%** |
| `packages/explorer/src/client/types.ts` | basal foundation (`v=−0.81`) | 71.6% *(above CLI!)* | **33.2%** |
| `packages/explorer/src/shared/types.ts` | basal foundation (`v=−0.91`) | 64.0% *(above CLI!)* | **23.6%** |
| `packages/engine/src/live-docs/graph.ts` | basal foundation (`v=−0.85`) | 41.8% | **13.8%** |
| `packages/engine/src/live-docs/coreTypes.ts` | deepest trunk (`v=−0.94`) | 14.6% | **5.6%** |

---

## 4. Key Takeaways

- **Satellite skewers eliminated:** Median satellite aspect ratio across the 89 small components (2–15 files) in the 1,890-file scan dropped from **`26.61`** (`max 5,222.47`, vertical span up to `2,957`) down to **`0.66`** (`max 2.54` on a 2-node pair of height `112`, `maxDY = 378`).
- **Neutral unit tests isolated:** Median vertical offset of the 473 main-component unit tests relative to their tested files dropped from **`+45`** to **`+5`** (0.1% of the 4,660-unit span; `0` mean / `−3` median on `packages/explorer/src/client`).
- **Canonical doors crown the plant & trunks anchor the base:** Every major CLI command (`generate.ts`, `inspect.ts`, `link.ts`, `history.ts`, `visualize-static.ts`) and Explorer entry (`index.ts`, `scanner-entry.ts`) now rises to the **77th–96th percentile** and outward (`R_dr = 1.17` full repo, `1.56` client), while every foundational trunk (`coreTypes.ts`, `graph.ts`, `shared/types.ts`, `client/types.ts`) anchors cleanly at the **6th–33rd percentile** (`0.0%–3.4%` for SQL tables on `estate`).
