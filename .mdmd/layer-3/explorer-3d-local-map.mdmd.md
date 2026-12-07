# Explorer 3D Local Map

_Current as of 2026-12-07. Canonical specification for the 3D Local Map: direct Three.js renderer, conservative physics with Barnes-Hut gravity, Structure Hand and frosted-marble veiled membranes, Flow Leiden communities, hollow unsupported spheres, progressive reveal, backing marks, and WebGL fallback. Part of the split Explorer architecture alongside [Explorer Shell](explorer-shell.mdmd.md) and [2D Local Map](explorer-2d-local-map.mdmd.md). Visual tokens and interaction rules live in [Visual Foundations](../layer-2/design-system/visual-foundations.mdmd.md) and [Interaction and Accessibility](../layer-2/design-system/interaction-and-accessibility.mdmd.md)._

## 1. Renderer and Visual Encoding

The 3D Local Map renders directly with Three.js (`forceGraphRenderer.ts`, `forceGraphBatches.ts`, `containedSphere.ts`), replacing the earlier `3d-force-graph` wrapper (removed October 2026) and keeping every rendering primitive self-contained with zero runtime style injection:

- **Instanced spheres & shaders (`forceGraphBatches.ts`, `containedSphere.ts`, `forceGraphAppearance.ts`, `forceGraphLighting.ts`):**
  - **File spheres:** sized by the median-normalized L3 envelope (`forceGraphNodeScale.ts`, `DEFAULT_NODE_SCALE_CURVE = "envelope"`, blending exposed symbol count and `fileBytes` with a soft `tanh` ceiling so both high-surface code and multi-MB unsupported binaries read at true weight; legacy scans without `fileBytes` degrade cleanly to `(1 + symbols)^symbolScale`) and coloured by file kind (`kind.*`: implementation, test, asset, document; directories and documents take one uniform base size). Optional `Marbles` mode (Tuning → Colour → `Marbles`, off by default) blends offering/using role veins into the sphere glass (`marbleAmount`).
  - **Spatial perspective lighting (`forceGraphLighting.ts`, 2026-12-07):** shared identically by free spheres and analytic per-sample shell spheres with zero extra draw calls — an architectural 3-light rig (`AmbientLight`, `HemisphereLight`, angled overhead `DirectionalLight`), warm energy-conserving Fresnel stage bounce on light palettes (`Paper`, paired with calm `#ede9e0` ground, legible 3D ink wires, `0.76` context labels, and native `color-scheme`), apical `+Y` sunlit/moonlit catchlights on external World Map doorway spheres synchronized with `html[data-world-sky]`, and up to 6 settled O(N) cluster-centroid bounce lights on dark palettes (strictly clamped under hover/selection dimming).
  - **Hollow unsupported spheres (2026-12-05):** files with `archetype: "unsupported"` render via `HOLLOW_SPHERE_FRAGMENT` as unlit neutral (`kind.other`) hollow outlines — both as free spheres and as cells inside directory shells — so they cannot be confused with solid `other` spheres or floating backing rings.
  - **Backing marks (settled 2026-12-06; `forceGraphBackingMarks.ts`):** 3D twins of the 2D card marks — `Documented` files wear a `hasDocs.mark` Fresnel rim on the sphere silhouette, and `Test-backed` files wear an outer camera-facing `hasTests.mark` ring with wash and soft glow. Marks scale proportionally (`<= 1/6` radius below 12 px, fading linearly between 5 and 6.5 px radius) so marks never outweigh the sphere's kind colour.
- **Resting wires (`forceGraphData.ts`, `fileConnections.ts`, `forceGraphView.ts`):** one aggregated straight line per connected file pair (width `1 + 0.375 * log2(count)`, max `3×`). Resting wires stay neutral (`scene.wire`); role/path emphasis lights wires only under hover, focus, or active path (2× width, `0.9` opacity).
- **Screen-space labels (`forceGraphLabels.ts`):** HTML buttons positioned over projected 3D coordinates, staying at reading size (`Name At = 12 px` sphere threshold default), prioritizing subject, pins, path hops, lone zero-hop neighbours, and hovered spheres without overlapping.
- **Screen-space picking (`forceGraphBatches.ts`: `pickedAt`, `forceGraphView.ts`):** nearest visible sphere wins over enclosing translucent wrappers (`>= 14 px` / 28 px diameter hit radius), so anything visibly seen through a skin can be clicked directly.

## 2. Layouts: Structure and Flow

Both layouts share the `Structure` / `Flow` toolbar buttons and icons with 2D and the World Map, with **Structure** as the default on fresh visits:

### Structure (default)
- Arranges the declared directory hierarchy as a tree of `kind.directory` hubs joined by containment lines.
- **Structure Hand (`FieldLift` in `forceGraphPhysics.ts`, 2026-12-02):** members of a directory hub receive a conservative height-lift force along the parent→hub axis (measured over rest length so stiffness stays bounded), fanning children forward into a readable hand/plate facing away from the parent instead of collapsing behind the hub.
- **Reference visibility (`Structure Lines`, default `Hover + Path`):** suppresses file-to-file reference clutter at rest while illuminating references for hovered files and active paths (`On Demand` and `None` remain in Tuning).

### Flow (connectivity & emergent Leiden communities)
- Shapes space by documented references (`Coupling 1.6`, `Link Gap 110`, `Spring Strength 0.3`).
- **Apical/basal polarity & outward doorway pull (`forceGraphPolarity.ts`, `FieldPolarity`, Tuning → Forces → `Flow Polarity`, 2026-12-07):** conservative vertical layer potential (`+Y` apical external doorways & consumers, `-Y` basal shared foundations & SQL objects, neutral tests/docs/Kuiper isolates) paired with bounded `C^∞` outward `X-Z` doorway pull. Default `hyphae` opens vertical headroom for organic branching forms (`gentle`, `outward`, and `off` stay selectable in Tuning for owner comparison); 3D Structure remains completely unaffected.
- **Archipelago start & Scan-root Leiden communities (`packages/engine/src/live-docs/communities.ts`, `forceGraphScope.ts`, 2026-12-06):** with nothing pinned, disconnected components appear as an archipelago of seeds (most-connected file per component). When a large main connected component (`>= 12` files) is viewed at Scan root in Flow, deterministic multi-level **Leiden modularity optimization** partitions it purely from weighted reference topology (zero directory bias, modularity floor `Q >= 0.15`, targeting 5–8 top-level macro communities, named by internal-centrality hub, popping recursively into ~6–10 sub-communities with zero 1-cell embryos). The CLI exposes the exact same computation via `npm run live-docs:inspect -- --communities`.

## 3. Progressive Discovery (`0 Hops`) and Frosted-Marble Veiled Membranes (`DRAWN_FILES = 4096`)

- **0-hop default (`forceGraphScope.ts`, `forceGraphWrappers.ts`, `forceGraphShells.ts`):** fresh 3D visits open with **Group Wrappers = `Skin`** and **`Hops shown = 0`** (selected directly from the 3D toolbar; the duplicate Tuning control retired 2026-12-06). At 0 hops, what you asked about stands open while immediate neighbours appear as directory bubbles (or lone spheres) with one line each; clicking a bubble pops it open (`?s=` field `k`, `live-docs:link --pop`). When wrappers are `Off` or when viewing a single file in Structure, the effective minimum clamps transparently to `1` hop while keeping the stored `0` preference.
- **Scene-wide fair budget (`DRAWN_FILES = 4096`, 2026-12-06):** `allocatePictureUnits` (`forceGraphShells.ts`) allocates up to **4,096** drawn files inside directory skins/shells across the scene outside-in, prioritizing the start's main body and nearest scopes while veiling farthest bodies first (largest first among ties).
- **Frosted-marble veiled membranes (`Membrane Frost`, default `0.65`, 2026-12-06):** veiled bodies render with a procedural frosted-glass kind-mosaic texture rather than opaque flat balls, conveying both the hidden file count in their label and the proportional file-kind breakdown inside.
- **Progressive reveal (`forceGraphReveal.ts`, `Reveal Frames = 60`):** newcomers enter smoothly over frames (holding 2D→3D identities continuous through `perspectiveTransition.ts`). While building (past 300 ms), `forceGraphBuilding.ts` displays a top sweep line and drops stray clicks on moving spheres (suspended during the optional `Scan Growth` replay trial, `scanGrowth.ts`).

## 4. Conservative Physics, Barnes-Hut Approximation, and Pacing

All 3D motion runs through one pure, headless-reproducible engine (`forceGraphPhysics.ts`, `forceGraphLayout.ts`, `forceGraphOctree.ts`), shared by the browser and `npm run layout:lab spatial`:

- **Conservative energy field:** every force — springs, repulsion, component-separated origin gravity (`Gravity = 0.015`, `Group Separation = 0.2`), exact overlap clearance (`Clearance = 8`), `FieldLift`, and anchor `Tether` (`0.02`) — is the exact gradient of a scalar energy function, integrated with damped velocity Verlet and automatic stiff-step subdivision. No cooling clock: motion stops strictly when spheres come to rest (`Settle Hold = 0.02` added tether once quiet).
- **Barnes-Hut octree (`Approximation = 0.3`, `forceGraphOctree.ts`):** approximates distant repulsion through an octree while keeping overlap detection exact; setting `0` restores exact $O(n^2)$ summation as the verification oracle. Field evaluation steps incrementally so single ticks never freeze the main thread.
- **Adaptive arrival pacing & visible-shift drawing (`forceGraphLayout.ts`, `forceGraphShown.ts`):**
  - After a user action, physics takes up to half of each frame (capped at `500 ms`, targeting `>= 15 fps`) until spheres approach rest (`ARRIVED_PACE`), then drops back to `10 ms/frame` — yielding immediately during camera orbits or drags.
  - While a user drags a sphere, connected files release their anchor tether and swing live (`HAND_TICKS = 8`), settling smoothly from where released.
  - Frames redraw only when at least one projected sphere shifts by `>= 0.25 px` (`VISIBLE_SHIFT_PX`), plus one final draw at rest, saving software-WebGL frames during long tails.

## 5. Camera, 2D↔3D Transitions, and WebGL Resilience

- **Camera (`forceGraphCamera.ts`, `forceGraphResolution.ts`):** orbit follows inverted hand convention (drag right rotates left; drag down raises camera); zooming approaches the sphere under the pointer; Search/Centre approaches the subject while preserving viewing direction; `Fit current scope` frames the active scope without altering pins. `While Moving` can optionally reduce pixel ratio during slow camera drags.
- **Explicit 2D↔3D transition (`perspectiveTransition.ts`, `perspectiveBodies.ts`, `perspectiveGeometry.ts`):** switching between 2D and 3D folds cards into named tokens flying to their 3D coordinates (and unfolds back on return), preserving selection, pins, path, and history step.
- **WebGL refused & context-lost fallback (`webgl-support.ts`, `forceGraphView.ts`):**
  - Checked lazily only when 3D is requested or after 2D idle so 2D visits pay zero WebGL startup cost.
  - If a browser refuses WebGL, 3D links and saved 3D choices open the same subject in 2D, keeping the `3D` button and `3D Layout` Tuning heading visible with `aria-disabled="true"` and explaining `"3D needs WebGL, which this browser does not offer"` (`tests/e2e/webgl-refused.spec.ts`).
  - If `webglcontextlost` fires mid-session, the canvas hides (`data-context-lost`) and waits `2 s` (`LOST_GRACE_MS`) for driver recovery; if unrecovered, the Explorer moves seamlessly to 2D on the same subject and automatically restores 3D if `webglcontextrestored` arrives before the user manually switches views (`tests/e2e/force-graph-context-lost.spec.ts`).

## 6. Known Open Items

_Migrated from retired `Work/explorer-holds-a-large-map.md` and `Work/stranger-follows-a-request.md` (2026-12-07)._

- **`veilShape` unit test coverage:** add a unit test holding the history-veil sample's `veilShape` helper against `forceGraphShells.ts`'s packing and re-measure its sample build cost.
- **Weak-machine interactive walk:** complete full pin/press/search/orbit timing walks on realistic multi-thousand-file solutions under throttled CPU + software WebGL.
- **Active owner review (landed 2026-12-07):** live eye check of `Flow Polarity` presets (`Hyphae` vs. `Gentle` vs. `Outward` vs. `Off`), Paper 3D stage bounce & doorway sun/moon catchlights, and `envelope` node sizing on real repositories.
