# 3D World-Primitive Chamber, Upright OrbitControls & Zero-Z-Fighting Wires (2026-12-07)

**Status:** Current probe record (`2026-12-07`, Builder B).
**Base commit:** `a8018f56e` (`day/2026-12-07`).

## Summary of Changes

1. **World-Primitive Architectural Chamber (`forceGraphChamber.ts`, `<= 4` draw calls, zero shadow maps, zero hardcoded hues):**
   - Grounds the 3D Local Map inside the same shape primitive chosen on the World Map (`"cube"` square cuboid, `"tile"` wide low slab, `"drum"` 48-segment smooth cylinder) using a single `THREE.BackSide` open-top shell mesh so front walls vanish automatically as you orbit, exposing the interior without camera clipping or popping.
   - Adds height-aware analytical Gaussian contact shadows on the floor (`<= 256` instanced discs, clipped cleanly to the cuboid/drum footprint, tight near the floor and softer at high elevation).
   - Projects grouped exterior doorway apertures (`<= 12` deterministic clusters) and Fresnel-feathered volumetric light shafts strictly when doorway nodes exist (`0` apertures / `0` shafts when a graph has zero external doorways).
   - Exposes `renderer.setChamberStyle(style)`, `renderer.setChamberShape(shape)`, and `scene.userData.spatialChamber = { setStyle, setShape, getState }` for live switching with zero per-orbit CPU rebuild cost.
   - Every chamber renderable is a non-pickable `THREE.Mesh` tagged `userData.spatialBatch = { kind: "chamber", entries: [] }` so pixel-exact sphere (`contained-sphere-reference.ts`) and wire (`force-graph-observation.ts`) test oracles isolate cleanly.

2. **Upright World-Map-Matched `OrbitControls` (`forceGraphRenderer.ts`, `forceGraphCamera.ts`):**
   - Replaces `TrackballControls` with Three.js `OrbitControls` matched directly to `worldMap/projection.ts`: `minPolarAngle = 0.01` (`~TOP_DOWN`), `maxPolarAngle = Math.PI / 2 - MIN_ELEVATION` (`82°` polar = `8°` above floor), `screenSpacePanning = true`, `enableZoom = true` (wheel zoom remains intercepted in capture phase by `forceGraphView.ts`'s `wheelZoomCamera`, while middle-button mouse dolly and two-finger touch pinch continue working; middle-button drag lifts `zoomSpeed` to `14` while held and restores `1` on release so touch pinch stays 1:1), `enableDamping = true`, `dampingFactor = 0.12`.
   - Initial resting pose sits at World Map's `REST_ELEVATION` (`30°` above floor, `60°` polar) and `35°` azimuth (`spatialRestCameraPosition`), framing a crisp two-wall + floor architectural corner on fresh 3D visits.
   - Verified via live drag test: aggressive upward drag clamps cleanly at `82.00°` polar (`upY = 1`), aggressive downward drag clamps cleanly at `0.57°` polar (`upY = 1`, zero inversion).

3. **Zero-Z-Fighting Transparent Wires (`forceGraphBatches.ts`):**
   - Eliminates semi-transparent wire z-fighting by setting `depthWrite: false, depthTest: true` on `lineSource` (removing `gl_FragDepthEXT` writes) and drawing `lines` (`renderOrder = 9`) immediately after solid `nodes` / `unitFiles` / `arrows` (`renderOrder = 8`) and before `rings` / `backing` / `unitBalloons` (`11`) and `wrappers` (`12`). Solid spheres cleanly occlude wires behind them, foreground wires blend smoothly over spheres, and dense crossing wire clusters show zero z-fighting shimmer.

4. **Doorway Eligibility Fix (`forceGraphLighting.ts`):**
   - Updates `hasExternalDoorway(node, { roomShape })` so SQL database objects (`SQL_OBJECT_KINDS`: tables, views, procedures, functions, sequences, SQL types) remain unlit on the basal floor in default/cube/tile rooms and light up as doorways only inside database `"drum"` rooms.
   - Recognizes canonical non-tooling `entries` (`reason` in `"command" | "declared" | "module" | "program"`) alongside non-SQL `openings` (`route`, `service-contract`, `address`).

---

## Performance & Orbit Measurements

Measured in headless Chromium on **ANGLE (Microsoft Corporation, D3D12 (NVIDIA GeForce RTX 3090), OpenGL ES 3.1)** over 45 forced camera-orbit frames (`gl.finish()` synced):

| Scene | Chamber Style | Draw Calls (`off -> active`) | Triangles | CPU Avg ms | GPU+CPU Avg ms (`delta`) | Chamber State |
| --- | --- | --- | --- | --- | --- | --- |
| `estate` 3D Flow (Graphite Vivid) | `off` | 2 | 9,894 | 0.067 | 0.080 | 0 dc, 0 doors, 0 shadows |
| `estate` 3D Flow (Graphite Vivid) | `drafting` | 6 (+4) | 10,128 | 0.140 | 0.164 (+0.084 ms) | 4 dc, 4 doors, 36 shadows |
| `estate` 3D Flow (Graphite Vivid) | `plinth` | 6 (+4) | 10,128 | 0.082 | 0.100 (+0.020 ms) | 4 dc, 4 doors, 36 shadows |
| `estate` 3D Flow (Graphite Vivid) | `open-horizon` | 6 (+4) | 10,128 | 0.204 | 0.247 (+0.167 ms) | 4 dc, 4 doors, 36 shadows |
| `estate` 3D Flow (Graphite Vivid) | `terrarium` | 6 (+4) | 10,128 | 0.316 | 0.409 (+0.329 ms) | 4 dc, 4 doors, 36 shadows |
| `Live-Documentation` Scan root (Leiden, Graphite) | `off` | 5 | 168,140 | 0.051 | 0.067 | 0 dc |
| `Live-Documentation` Scan root (Leiden, Graphite) | `terrarium` | 9 (+4) | 168,558 | 0.211 | 0.247 (+0.180 ms) | 4 dc, 2 doors, 166 shadows |
| `explorer/src/client` unwrapped (307 files, Graphite) | `off` | 4 | 231,890 | 0.069 | 0.096 | 0 dc |
| `explorer/src/client` unwrapped (307 files, Graphite) | `terrarium` | 6 (+2) | 232,412 | 0.067 | 0.102 (+0.006 ms) | 2 dc, 0 doors, 256 shadows |

**Dense-Cluster Wire Z-Fighting Audit (`explorer/src/client`, 307 unwrapped files, 4 steps at `Δazimuth = 2°`):**
- Pipeline state: `depthWrite: false`, `depthTest: true`, `nodes.renderOrder = 8`, `links.renderOrder = 9`.
- Center-crop mean luminance across 4 orbit steps (`0°`, `2°`, `4°`, `6°`): `[39.821, 39.916, 39.970, 40.018]` (`maxLumaDrift = 0.197 / 255`), zero depth shimmer.

**OrbitControls Uprightness Verification (`estate`):**
- Resting: `upY = 1`, `polar = 60.88°`.
- Aggressive upward drag (toward floor): clamps strictly at `polar = 82.00°` (`8°` above floor, `upY = 1`).
- Aggressive downward drag (toward zenith): clamps strictly at `polar = 0.57°` (`0.01 rad`, `upY = 1`, never inverts).

---

## Visual Comparison Sheets & Cold-Eyed Critique

### 1. Four Chamber Variations on `estate` 3D Flow (Graphite Vivid & Paper, Sun & Moon)

![Estate Chamber Variations — Graphite Vivid](01-estate-variations-graphite.jpg)

![Estate Chamber Variations — Paper](02-estate-variations-paper.jpg)

**Cold-eyed comparison of the four variations:**
- **`"terrarium"` (selected `DEFAULT_CHAMBER_STYLE`):** Cleanest, calmest, and least opinionated. Every cue — wall shade fold, solar-projected floor shadow shift, and parallel light shafts — obeys the single World Map sky vector `(-0.38, 0.86, 0.48)`. Works coherently on both Graphite Vivid and Paper and switches cleanly between golden daytime Sun and cool silvery-blue nighttime Moon without adding floor grid clutter or floating mid-air frames.
- **`"plinth"`:** Strongest matte floor grounding and quietest air (short grazing aperture spill with no long volumetric cones). Trade-off: the short grazing spill disconnects visually from sunlit doorway spheres deeper inside the room, and back-wall window slits sit detached from the sunlit spheres.
- **`"drafting"`:** Crisp measurement-plate precision on Paper and Graphite Vivid, clearly reading floor perspective. Trade-off: the Cartesian floor grid adds geometric lines behind lower spheres and wires, carrying a slightly heavier visual opinion than a plain matte floor.
- **`"open-horizon"`:** Zero wall fill maximizes open-air lightness around the graph. Trade-off: hollow rectangular aperture frames float in empty air with no wall behind them, reading slightly more stylized than `"terrarium"`, and without back walls the 3D corner orientation is carried solely by the floor plate and short corner ticks.

### 2. World Map Shape Primitives (`cube`, `tile`, `drum`) Across Orbit Angles

![World Map Shape Primitives — cube, tile, drum](03-world-primitives-shapes.jpg)

- `cube` (square cuboid), `tile` (wider, lower-profile library slab), and `drum` (48-segment smooth cylinder) each render cleanly via `THREE.BackSide` at both the resting `35°` azimuth and `+125°` orbit with zero wall popping or clipping.
- Inside `"drum"`, database SQL objects on the lower floor activate as doorways (`hasExternalDoorway(..., { roomShape: "drum" })`) and gain curved-wall aperture illumination while staying basal and unlit in `"cube"` and `"tile"`.

### 3. `Live-Documentation` Scan Root (Leiden Communities) & `explorer/src/client` (307 Unwrapped Files)

![Live-Documentation Scan Root & explorer/src/client](04-live-docs-root-and-client.jpg)

- On Scan root Flow (Graphite Vivid and Paper), the 8 Leiden communities cast a soft, unified shadow cloud onto the floor below, immediately communicating elevation and grounding without competing with labels or frosted-marble skins.
- On unwrapped `explorer/src/client` (0 external doorways), zero apertures and zero light shafts render (`drawCalls = 2`, floor + shadows only).

### 4. Dense-Cluster Wire Z-Fighting Orbit Audit & Hover Occlusion

![Dense-Cluster Wire Z-Fighting 4-Step Orbit Audit & Hover Occlusion](05-dense-wires-zfighting-and-hover.jpg)

- Across 4 consecutive `2°` orbit increments on the 307-file dense wire cluster, wire overlap stays completely steady with zero z-fighting flicker; solid spheres cleanly occlude wires behind them, and hovering `client/types.ts` isolates bright wires cleanly over dimmed background spheres.

### 5. Combined Post-Integration Verification (Canonical Doors + Plant Polarity + Auto World Shape)

![Combined 3D Activation-Energy Verification](06-combined-doors-and-world-shapes.jpg)

After integrating Builder A's canonical entry doors and per-component plant polarity with Builder B's architectural chamber, World Map shape lookup (`worldShapeOfDirectory`, including unified-descendant fallback so parent directories like `Database` inherit `"drum"` from `Database/SqlServer` + `Database/Oracle`), live `Flow Polarity` and `Chamber` Tuning controls, and open-top skylight cleanup (omitting detached floating oval quads when a collimated `terrarium` ray exits the open ceiling):
- **Tile 1 (`Live-Documentation` Scan root 3D Flow):** `coreTypes.ts · 500` sits at the basal floor casting soft shadows while canonical CLI and Explorer entries rise to the upper canopy illuminated by parallel sun shafts.
- **Tile 2 (`Live-Documentation` full 1,890 unwrapped files, exact Turn 7 URL):** Vertical satellite skewers and upside-down orientation from Turn 7 are eliminated; grounded floor, shadows, CLI canopy shafts, and zero wire z-fighting hold across the full repository.
- **Tile 4 (`Estate` `Database`):** Automatically resolves `"drum"` cylinder geometry from the World Map board and lights the 3 SQL objects as the drum's exterior openings.
- **Tile 5 (`Estate` `Contracts`):** Automatically resolves `"tile"` slab geometry with clean open-top lighting and zero floating skylight quads.
- **Tile 6 (`Estate` Scan root, Paper):** All 6 Leiden communities read cleanly on the Paper terrarium floor, with live `Flow Polarity` (`off ↔ hyphae`) and `Chamber` (`drafting ↔ terrarium`) switching verified with zero page refresh (`aria-busy="true"` reheat on polarity change, zero console/page errors).

### Honest Remaining Rough Edges
- **Sparse small-node shadow stippling (`estate`):** On small unwrapped graphs like `estate` (36 small spheres high above the floor), individual shadow discs still read slightly speckled on the floor compared to the velvety merged shadow clouds under `Live-Documentation`'s larger Leiden shells (`04-live-docs-root-and-client.jpg`). Future shadow binning for high-elevation small nodes could smooth this further.
- **Dark-mode floor perimeter brightness on dense scenes:** In `05-dense-wires-zfighting-and-hover.jpg`, the floor border hairline reads crisply against Graphite Vivid's dark floor; it is slightly stronger than the faintest dimmed background wires when zoomed into dense clusters.
- **Residual upward shoots in full 1,890-file unwrapped view:** In `06-combined-doors-and-world-shapes.jpg` Tile 2, although satellite skewers are gone, a few lightly linked canopy files inside the giant unwrapped core still stretch vertical links above the core's upper silhouette.
- **Pass 1–2 calibration history:** Initial Pass 1–2 renders omitted `#include <colorspace_fragment>` in the custom `ShaderMaterial`s, leaving Graphite Vivid's floor and walls linearized near pitch-black (`rgb(5,5,6)`) and muting Paper's sunlight into darker terracotta; adding `#include <colorspace_fragment>` and recalibrating dark/Paper tonal steps in Pass 3 resolved both cleanly.
