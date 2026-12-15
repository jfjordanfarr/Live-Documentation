# Tandem 3D Flow ↔ 2D Isolate Fold/Untangle Motion Trial

Interactive standalone visual comparison testing four matched membrane choreographies across the 3D Flow (**Flow Tunnel**) ↔ 2D Isolate (**Directory Contour**) fold/untangle transition on one shared clock (`t ∈ [0, 1]`, `1.4 s` = `5.60 Glances` at `1×`, `5.6 s` at `0.25×`).

- **Zero production edits:** Standalone probe reusing real Explorer math (`perspectiveGeometry.ts`, `branch-motion.ts`, `palette.ts`) and real captured geometry from `dist/explorer` (`samples/estate` and this repository).
- **Zero resting-layout bias (`0.00 px` endpoint error):** Every variant lands on exact settled 3D Flow coordinates at `t = 0` (`5/5` real popped 3D spheres on `estate`, `9/9` on `history`) and exact canonical 2D Isolate card/contour/wire coordinates at `t = 1`.
- **Interactive offline trial:** Built into gitignored ``dist/Transitions/Start.html`` (`357.5 KB`, 100% offline, CSP-safe, zero external network requests, zero inline handlers, zero emoji).
- **Round 3 walkthrough videos & 11-frame dense sheets:** Rendered into gitignored ``dist/Transitions/round3/`` (`25 fps` VP8 WebM at `1366×640`):
  - ``dist/Transitions/round3/estate-dark-2x2-and-focus.webm`` (`20.0 s`)
  - ``dist/Transitions/round3/estate-paper-2x2-and-focus.webm`` (`19.6 s`)
  - ``dist/Transitions/round3/history-multi-folder-dark-and-paper.webm`` (`20.0 s`)
  - 11-frame dense contact sheets (`t = 0.0..1.0` step `0.1`): `sheet-estate-2x2-dark.jpg`, `sheet-estate-2x2-paper.jpg`, `sheet-estate-focus-D-paper.jpg`, `sheet-history-2x2-dark.jpg`, `sheet-history-focus-D-dark.jpg`.

## The Four Matched Choreographies

| Variant | Grouping Behavior (`Flow Tunnel` → `Directory Contour`) | Blackout (`1 G = 250 ms`) | Resting `t = 1` State |
| --- | --- | ---: | --- |
| **A · Dissolve** (`HEAD` baseline) | 3D Flow Tunnel fades out by `t = 0.16`; 2D Directory Contours stay invisible until `t = 0.78`. | **`3.67 G` (`917 ms`)** | Exact canonical 2D Isolate |
| **B · Fission** | Same-folder sibling MST weld (`t ∈ [0.06, 0.30]`) prevents sibling splits while cross-folder necks pinch smoothly (`t ∈ [0.22, 0.46]`) with strictly monotonic `1 → ... → 4` fission, hand off identically at `t = 0.46` to directory-scoped `sdPolygon` morphs, then crossfade cleanly onto crisp native `membrane-outline.ts` contours. | **`0.00 G` (`0 ms`)** | Exact canonical 2D Isolate (spotless) |
| **C · Soft wash** | Flow Tunnel rim dissolves softly into ONE sleek, non-stacking offscreen Gaussian connectivity mist while crisp 2D Directory Contours emerge leaf-first hugging their live unfolding cards tightly (zero dangling empty parallelograms); wash recedes cleanly to `0.00` by `t = 0.94`. | **`0.00 G` (`0 ms`)** | Exact canonical 2D Isolate (spotless) |
| **D · Hybrid** | Variant **B**'s strictly monotonic pinch-and-split fission **plus** an unlabeled, non-stacking offscreen severed-bridge wash routed along the live `gatherWire` cross-folder channels — vivid through split and unfold (`t ∈ [0.28, 0.88]`), then receding gracefully to `0.00` by `t = 0.96`. | **`0.00 G` (`0 ms`)** | Exact canonical 2D Isolate (spotless) |

### Settled Quorum Fork on Variant `D` at Rest (`t = 1.00`)

During Round 1 pre-flight review, Historian suggested letting Variant `D`'s faint severed-bridge wash linger gently at `t = 1.00` so `D` stays distinct from `B` at rest. Testing that live in Round 2 on both sparse `estate` (5 files) and dense 9-file `history/` (`12` cross-folder links) showed that straight-chord resting washes slashed diagonally across intermediate cards, and even after routing the wash strictly along the inter-folder wire gutters, the permanent glow added unnecessary bloom behind crisp color-coded `Offers → Uses` routed wires (`06-history-focus-D-dark-t100.jpg` in Round 2). Both Builder and Root verified by eye that receding `D`'s routed bridge wash cleanly to `0.00` by `t = 0.96` gives the best of both worlds: unmistakable mid-flight split-trace continuity (`t ∈ [0.30, 0.85]`) landing on `B`'s spotless resting 2D Isolate.

## 60 fps Cards & Glances Perceptual Quanta Audit ([metrics.json](metrics.json))

Measured across all **85 ticks (`16.67 ms` / 60 fps)** over the full `1,400 ms` (`5.60 Glances`) fold, anchored in **1 Reading Card (`1 C`)** (`141.9 px` on `estate`, `94.8 px` on `history`) and **1 Glance (`1 G = 250 ms`)**:

| Perceptual Quantum (`60 fps`, `85` ticks) | `A · Dissolve` | `B · Fission` | `C · Soft wash` | `D · Hybrid` |
| --- | ---: | ---: | ---: | ---: |
| Endpoint drift at `t = 0` / `t = 1` (`estate` & `history`) | `0.00 / 0.00 px` | **`0.00 / 0.00 px`** | **`0.00 / 0.00 px`** | **`0.00 / 0.00 px`** |
| Contour blackout (`estate` & `history`) | **`3.67 G`** (`917 ms`) | **`0.00 G`** (`0 ms`) | **`0.00 G`** (`0 ms`) | **`0.00 G`** (`0 ms`) |
| Monotonic fission (`estate` `leafDirs = 4`) | n/a | **`true`** (`1 → 3 → 4`, max `4`) | n/a | **`true`** (`1 → 3 → 4`, max `4`) |
| Monotonic fission (`history` `leafDirs = 4`) | n/a | **`true`** (`1 → 2 → 4`, max `4`) | n/a | **`true`** (`1 → 2 → 4`, max `4`) |
| Max single-frame `C¹` alpha step (`estate` / `history`) | `0.1607` / `0.1607` | **`0.0010`** / **`0.0010`** | `0.0568` / `0.0568` | **`0.0010`** / **`0.0010`** |
| Max single-frame contour-area jump (`history`) | `63.42%` | **`8.61%`** | `37.19%` | **`8.61%`** |
| Travelling pill overlap frames (`estate` & `history`) | `0 / 85` | **`0 / 85`** | **`0 / 85`** | **`0 / 85`** |
| Max pill drift from own sphere (`estate` / `history`) | `22.4` / `38.7 px` | **`22.4` / `38.7 px`** | **`22.4` / `38.7 px`** | **`22.4` / `38.7 px`** |
| Peak focal / twin speed (`estate`, `1 C = 141.9 px`) | `0.74` / `1.08 C/G` | **`0.74` / `1.08 C/G`** | **`0.74` / `1.08 C/G`** | **`0.74` / `1.08 C/G`** |
| Console / page errors & external network requests | `0` / `0` | **`0` / `0`** | **`0` / `0`** | **`0` / `0`** |

Mean simultaneous 4-quad render cost: **`25.80 ms`** (`~6.5 ms`/quad) on `estate` and **`34.87 ms`** (`~8.7 ms`/quad) on `history` — well inside a single 60 fps (`16.67 ms`) single-stage frame budget.

## Keeper Stills (Round 3)

### 1. Estate · `2×2` Dark at `t = 0.46` (Exact Fission Split)
`A` is mid-blackout (hollow dot); `B` shows high-contrast luminous silver-pearl splitting pods with `Portal/Models` welded as one unified peanut pod (`monotonicFission: true`, `4/4` leaf dirs); `C` uses a sleek, restrained cyan-slate mist; `D` adds a delicate routed teal-amber severed-bridge trail while the sunlit Doorway halo keeps `Gateway/Controllers/PaymentsController.cs` unmistakably distinct from its `Portal` twin.

![](01-estate-2x2-dark-t046.jpg)

### 2. Estate · `2×2` Paper at `t = 0.58` (Post-Split Unfold)
Warm architectural stone contours (`#989286 → #bdb5a6`) hug each leaf folder tightly on `B` and `D`, `C`'s emerging 2D contours now hug their live spheres tightly (zero early dangling slanted parallelograms), and `A` remains completely bare.

![](02-estate-2x2-paper-t058.jpg)

### 3. Estate · Full-Viewport Focus `D · Hybrid` (`Paper`, `t = 0.68`)
Mid-unfold close-up: scroll-unfolding cards sit squarely inside their morphing organic leaf contours while the routed severed-bridge wash traces the exact cross-folder wire gutters.

![](03-estate-focus-D-paper-t068.jpg)

### 4. Estate · Full-Viewport Focus `D · Hybrid` (`Paper`, `t = 1.00`)
Exact `0.00 px` spotless canonical 2D Isolate with 100% untruncated card titles, full doorway badges (`Post · POST api/payments`, `Get · GET api/payments/{paymentId}`), and the severed-bridge wash cleanly receded to `0.00`.

![](04-estate-focus-D-paper-t100.jpg)

### 5. Live-Documentation `history/` · `2×2` Dark at `t = 0.53` (9 Multi-Kind Files / 4 Folders)
The exact mid-flight instant where Round 2 had `change-over-time.md` stamping across `history.test.ts` and fracturing into `6` loops: Round 3 renders all 9 multi-kind spheres & staggered labels with **`0 / 85` overlaps**, exact **`4` unified leaf contours**, and a sleek non-puffy `C` wash.

![](05-history-2x2-dark-t053.jpg)

### 6. Live-Documentation `history/` · Full-Viewport Focus `D · Hybrid` (Dark, `t = 1.00`)
Exact `0.00 px` spotless canonical 2D Isolate with zero resting bloom, untruncated `architecture`, and disambiguated `engine/history` vs `generator/history` labels.

![](06-history-focus-D-dark-t100.jpg)

## Multi-Round Revision Log (Round 1 → Round 2 → Round 3)

1. **Round 1 → Round 2 (9 visual & fidelity catches):** Fixed `mixHex()` returning `rgb(...)` into `rgbaOf()` (`NaN → black`), stripped `shell:` prefixes to double-click real 3D Flow folders (`5/5` on `estate`, `9/9` on `history`), pulled canonical multi-kind `archetype` from `explorer-data.json`, removed interior donut holes and overlapping double SDF contours (`T_SPLIT = 0.46` single-pass handoff), replaced `fillText(..., maxWidth)` barcode squishing with `truncateText()` + DOM-zoomed typography, glued `gatherWire` across `move > 0`, scroll-unfolded cards out of sphere centers, added sunlit Doorway halos, and moved `C` & `D` washes onto a cached non-stacking offscreen buffer (`D` routed along live `gatherWire` polylines).
2. **Round 2 → Round 3 (5 visual + 60 fps Perceptual Quanta catches):**
   - Added same-folder sibling MST capsules welded prior to neck pinch (`t ∈ [0.06, 0.30]`) + positive-offset capsule pinching (`pinchOffset`) + `< 260 px²` Nyquist sub-cell droplet rejection — eliminating both same-folder sibling splits (`5`/`6`) and 60 fps diagonal Nyquist beading (`14` droplets) so both `estate` and `history` pass **`monotonicFission: true` (`1 → ... → 4`)**.
   - Lifted Dark mid-fission `ΔL*` luminance contrast (holding `#b4bcc8` silver-pearl vivid through fission before transitioning down to `#3d3d45`) and fixed complementary `dirSdfAlpha + nativeLeafAlpha` visibility (`maxSingleFrameAlphaStep: 0.2018 → 0.0010`).
   - Upgraded travelling pill placement to alternating horizontal stagger + exact pill-vs-pill AND pill-vs-sphere collision clearance + Bouma crowding yield (`labelOverlapFrames: 0 / 85`, `maxPillAnchorDistPx <= 38.7 px`) and widened folder label allowance so `architecture` fits untruncated.
   - Upgraded `C · Soft wash` with card-hugging emerging `Directory Contour`s (`projectCardHuggingDirOutline`) and a tighter, calmer Flow-bond mist.
   - Receded `D · Hybrid`'s routed severed-bridge wash cleanly to `0.00` by `t = 0.96` so `D` lands on `B`'s spotless resting 2D Isolate.

## Reproducing

Run strictly inside `scripts/browser-lane.mjs` after `npm run build` / `npm run live-documentation:visualize`:

```bash
node scripts/browser-lane.mjs --label track3-capture --max-seconds 120 -- npx tsx AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/tandem-fold-trial/capture.mts
npx tsx AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/tandem-fold-trial/build.mts
node scripts/browser-lane.mjs --label track3-round3 --max-seconds 240 -- npx tsx AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/tandem-fold-trial/record.mts round3 --keepers AI-Agent-Workspace/AgentSessionHistory/2026/12/2026-12-15/Probes/tandem-fold-trial
```
