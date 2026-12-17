# World Map `L0–L3` LOD Scale Stress Test (`50–200` Pieces)

Measured 2026-12-17 against `main` (`e59b9d6d7`) using synthetic enterprise boards packed via `dist/cli/live-documentation.cjs pack --read-only` (`Board-50.html`: 4 zones, 89 edges; `Board-100.html`: 4 zones, 162 edges; `Board-200.html`: 8 zones, 304 edges; 24-edge hub on `payments-api-001`).

## Baseline measurements (`e59b9d6d7`)

| Board / State | LOD | SVG elements | Visible names | Label overlaps | Visible doors | Load / wheel / pan |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `Board-50` rest | `L1` | `2,507` | `50` | `12` | `218` | `1,121 ms` load |
| `Board-100` rest | `L0` | `4,718` | `0` | `0` | `0` | `1,599 ms` load |
| `Board-200` rest | `L0` | `9,080` | `0` | `0` | `0` | `3,496 ms` load |
| `Board-200` zoom `L0` | `L0` | `9,080` | `0` | `0` | `0` | `406–500 ms`/tick (`415` `gbcr`, `327` `qsa`) |
| `Board-200` zoom `L1` | `L1` | `9,080` | `200` | `76` | `768` | `1,501 ms`/tick (`415` `gbcr`, `327` `qsa`) |
| `Board-200` zoom `L2` | `L2` | `9,080` | `200` | `21` | `768` | `2,015–2,183 ms`/tick (`415` `gbcr`, `327` `qsa`) |
| `Board-200` pan `L2` | `L2` | `9,080` | `200` | `21` | `768` | `167–215 ms`/step (`0` `gbcr`, `0` `qsa`) |
| `Board-200` zoom `L3` | `L3` | `9,080` | `200` | `0` | `768` | `0` console errors |

### Performance root cause

Disabling `.w-shadow` `feGaussianBlur` alone did **not** reduce the `~2.1 s` wheel-zoom freeze (`2,151 → 2,263 ms`). Counting DOM reads revealed **`415` `getBoundingClientRect()` and `327` `querySelectorAll()` calls on every single wheel tick** — even at `L0` where all `200` piece names are `display: none`. At `L1`/`L2`, `settleLabels()` (`packages/explorer/src/client/views/worldMap/controller.ts:1745–1840`) also ran unindexed `O(labels × slots × (roads × 15 + outlines))` (`~7–15 million` point-in-box and polygon checks per tick across `304` roads and `200` outlines).

### Blind visual critique summary (`c23f36f9`, 8 lossless PNGs, `2.89 MB`)

- **1D diagonal runway (`layout.ts`):** 4 zones (`~6:1`) and 8 zones (`~12–15:1`) lined up in a single row, wasting `70–85%` of the viewport at `100–200` pieces.
- **Label crowding & zone-header inversion:** At `L0`, bold black region headers sat cleanly outside the lower-right rim. At `L1`/`L2`, all `50–200` names rendered with zero collision culling (`notify-worker-018talog-api-006`, `shipping-rules-097s-cache-065`), and region headers dropped inside the wire tangle below piece labels.
- **Door ports (`L1–L3`):** Hundreds of faded ports on dimmed unselected buildings added speckled noise at `L1`. At deep `L3` (`200-end`), `payments-api-001`'s 13 ports shingled over each other while leaving `~15%` empty on each side of the wall, and a thin flat `library` slab's 7 sheared parallelograms were `~2×` taller than the slab's vertical wall, jutting above and below. *(Also noted: wires terminate at the floor silhouette while ports sit halfway up vertical walls; queued separately as a visual-routing follow-up.)*
- **Capture-script notes (not product bugs):** `200-dark.png` stayed light because the first capture script pressed `d` (saving dark to `localStorage`), reloaded, and clicked `Dark board` again (toggling back to light). `+ Add another folder` is intentionally hidden in `--read-only` snapshot mode. `1 file, 0 references` and dashed wireframes on `199/200` pieces reflected the 1-file synthetic scan; the post-fix script scans real folders for `75%` of pieces (`150/200`) and leaves `25%` declared-only.

## Post-fix measurements (2026-12-17, `day/2026-12-17`)

Applied `bestRegionGridColumns` (`4×2` for `8` zones; `1–3` stacked unchanged), per-draw DOM/silhouette/road-sample caches, `64 px` / `128 px` spatial-hash grids (`SpatialPointGrid`, `SpatialBoxGrid`), off-viewport `fixedNodes` skip (`lastK`/`lastLod`), cached `applyHover` / `quietRoads` / `panelAvoid` / `pieceBox` + `wheel` canceling `restTimer`, `clampDoorPortRadiusPx` across dense `L1–L3` with `0.10..0.90` wall inset (`count >= 6`) and corner-margin clamp, dense `L1–L3` priority label culling (`8×4 px` pad, including placed subtitles), dense `L0` `13 px` / `L1–L2` `12 px` zone headers with focus-time `dim-soft` dimming, lifted dark solid `faceLight`/`faceDark`/`faceEdge` with softer `.imagined` strokes and calmer dense resting roads, and light-mode dense zone-slab hairline borders.

| Board / State | LOD | On-viewport names | On-viewport overlaps | Off-viewport overlaps | Load / tick / rAF |
| --- | --- | ---: | ---: | ---: | --- |
| `Board-50` rest | `L2` | `48` (`2` culled) | **`0`** | `0` | `949 ms` load (was `1,121 ms`, `12` overlaps) |
| `Board-100` rest | `L1` | `68` (`32` culled) | **`0`** | `0` | `999 ms` load (was `1,599 ms`) |
| `Board-200` rest | `L0` | `0` | **`0`** | `0` | `1,309 ms` load (was `3,496 ms`); piece width `16 → 29 px` |
| `Board-200` `W03` (`L1 → L2`) | `L2` | `125` (`6` culled) | **`0`** | `7` | **`34 ms`** (`373 gbcr`, **`0 qsa`**; was `1,471 ms` / `1,701 gbcr` / `209 qsa`) |
| `Board-200` intentional hover | `L2` | — | **`0`** | — | **`14 ms`** (`470 gbcr`, **`1 qsa`**, panel visible) |
| `Board-200` zoom/pan `rAF` | `L0→L3` | — | **`0`** (all LODs) | — | `p50: 17 ms`, `p95: 217 ms`, **`max: 300 ms`** (was `2,283 ms` baseline) |

### Post-fix visual sign-off & remaining scale backlog

- **Designer Astra (`01a281de`):** **`SHIP TO FULL GATE`** (`0` `BLOCK`s; full verdict in [world-lod-and-hover-signoff.md](../../Research/3d-real-hillclimb/world-lod-and-hover-signoff.md)). Ruled for the next wave: **(1)** split each projected Bézier at its first outward crossing of the owning piece's silhouette to draw the short front-wall segment between `blocks` and `doors` (preserving dash phase and clipping against nearer silhouettes — primary-source check confirmed `roadCurve` already anchors to the mid-wall 3D port while `controller.ts:889` painted `roads` behind `blocks`); **(2)** bundle inter-zone roads at `L0` by ordered zone pair and relationship type with sublinear width, exact counts on inspection, and density-gated expansion (rather than expanding all roads automatically at `L1`).
- **Blind Neon LOD verifier (`80445e53`, Rec. 709 measured):** confirmed balanced `4×2` diamond + `1 px` hairline borders (`PASS`), non-inverted dark figure-ground (`PASS`, solid `L=73–111` above slabs `L=43–47`, wireframes mean `L=59–60`, median roads `L=69–72`), and `0` jammed `0–3 px` horizontal pairs across `050-rest` (`min 14 px`), `100-rest` (`min 6 px`), and `200-L3`. Three immediate follow-ups were applied and spot-checked (`8e28c20c`) on the final build (`100-rest` `L1` zone headers `#4b5563` `L=83.9` vs. piece ink `L=19.4`; `200-dark` zone-slab borders `L=93.0–98.8 < 110.9`; `200-L2` `0` overlaps across `50+` names & `15` subtitles; `200-L2-focused` `dimZones=4`, `CLOUD-3` `L=190.2` / `~0.28`, labels `~0.185`, `0` dimmed subtitles/ports; `200-L1-focused` `dimZones=0` honestly because `payments-api-001` reaches all `8` zones and auto-framing zoomed out to `L0`). Dense 10-port wall collapsing and thin-slab port collapse at `L2` (`piecePx < 90`, where `10` stroked ports physically exceed a `25 px` wall) remain queued alongside `L0` macro bundling.

## Front-wall occlusion, macro bundling, and `L1–L3` refinement (2026-12-17, above `1cc3ae95f`)

Implemented both rulings from Designer Astra plus the follow-up occlusion and hierarchy fixes (full review log in [world-lod-bundles-and-3d-labels-signoff.md](../../Research/3d-real-hillclimb/world-lod-bundles-and-3d-labels-signoff.md)):

- **Front-wall roads & door occlusion:** `splitFrontWallRoadSegments` (`w-layer-roads-front` between pieces and doors, phase-locked via `dashPhaseOffsetPx`) and `nearerOccludingPieces` / `doorHostFor` (reusing nested `evenodd` `world-excl-*` `<clipPath>`s bounded to `this.bench ± 2,000`) clip both front-wall roads and `.w-door-group` / `.w-wall-capsule` against nearer opaque silhouettes (`0` rear-port bleed on `payments-core-041` in `200-L3-hub.png`).
- **Macro bundling & figure-ground:** `Board-200` `L0` and crowded `L1` aggregate `304` roads into `52` directed `(fromZone, toZone, kind)` bundles (`32` lone/intra-zone individual roads remaining) with isolated `.w-layer-bundles` group opacity (`0.36` light / `0.22` dark) and perimeter-spaced `zoneBundleEndpoints()`. Clicking an exposed bundle (`CLOUD-3 → ON-PREM-8 · 7 declared connections`) lifts the layer to `1`, expands all `7` individual roads (`visRoads: 39`), and dims the other `51` bundles. On `200-dark`, cube tops hold luminance `111` vs. green ribbons `76.7` / blue `72.9` (`p50 L = 0.073`, `p95 = 0.088` vs. `0.160`).
- **Dense `L1` hierarchy & outer zone headers:** Removed the `cover > 0` bypass, capped resting dense `L1` labels at `6` per top-level region (`18×12 px` pad; `Board-200` `L1` `44` visible names, `41` in viewport, `156` culled, `0` overlaps), placed dense top-level headers on open outer NE/SW rims (`zoneHeaderAnchor()`), hid dense `L3` `text.w-zone`, guarded barely-peeking edge pieces, and culled edge-clipped `tier >= 2` piece labels.
- **Dense-wall port capsules & `L3` spacing:** `wallPortPitchPx` drives purely geometric `shouldCollapseWallPorts` across `L0–L3` (`MIN_WALL_PORT_PITCH_PX = 9.0`, `MIN_WALL_PORT_HEIGHT_PX = 6.0`, including focused dense walls) and `clampDoorPortRadiusPx` (`2.16–3.00 px` clean gaps between visible ports on `payments-api-001`'s 11-port `L3` wall). `13 px` capsules (`rx = 3.5` on thin slabs, `var(--w-muted)` mixed-role border `#4b5563`) act as hard label obstacles (`0/39` collisions on `050-rest`, `0/26` on `200-L2`).
- **Performance & sign-off:** Screenshot-free `Board-200` `L0 → L3` `rAF` stayed at **`p50: 17 ms`, `p95: 150 ms`, `max: 267 ms`** even with `144` exclusion clip paths (`qsa = 0` across all 10 hot-path methods, vs. `2,283 ms` baseline). Designer Astra R3: **`COMMIT & MOVE ON`** (`5/6 PASS`, `1 MINOR`, `0 BLOCK`); blind verifier `d04168de`: **`PASS`** on `200-L3-hub`, `050-rest`, `200-L2`, and `200-dark`.
